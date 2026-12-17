use crate::autobackup;
use crate::backup::{self, LibraryData, PortableSettings};
use crate::edits::{Applied, Library, Snapshot, validate_library};
use crate::ipc::dashboard::LAST_BACKUP_KEY;
use crate::ipc::library::SharedLibrary;
use crate::model::{Id, Object, ObjectKind};
use crate::project::{self, ProjectData};
use crate::storage::SqliteStorage;
use serde::Serialize;
use serde_json::{Map, Value};
use std::ffi::OsString;
use std::fmt::Display;
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

type Lib = Library<SqliteStorage>;

/// The library revision the last backup was made from, to tell whether anything changed since.
pub(crate) const BACKUP_REVISION_KEY: &str = "backup.rev";
/// Where the app preferences live (see `ipc::settings`).
const SETTINGS_KEY: &str = "settings";

pub(crate) fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or(0)
}

fn lock_error<T>(_: T) -> String {
    "the library is unavailable".to_string()
}

fn err<E: Display>(error: E) -> String {
    error.to_string()
}

fn app_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(err)
}

fn assets_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app_dir(app)?.join("assets"))
}

fn default_folder(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app_dir(app)?.join("backups"))
}

/// The saved app preferences, or nothing if there are none or they cannot be read.
pub(crate) fn app_settings(library: &Lib) -> Map<String, Value> {
    library
        .setting(SETTINGS_KEY)
        .ok()
        .flatten()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .and_then(|value| match value {
            Value::Object(map) => Some(map),
            _ => None,
        })
        .unwrap_or_default()
}

/// Where backups go: the folder chosen in Settings, or `<app data>/backups`.
pub(crate) fn backup_folder(app: &AppHandle, library: &Lib) -> Result<PathBuf, String> {
    let chosen = app_settings(library)
        .get("backupFolder")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|text| !text.is_empty())
        .map(PathBuf::from);
    match chosen {
        Some(path) => Ok(path),
        None => default_folder(app),
    }
}

pub(crate) fn current_folder(app: &AppHandle) -> Option<PathBuf> {
    let state = app.state::<SharedLibrary>();
    let library = state.lock().ok()?;
    let folder = backup_folder(app, &library).ok();
    folder
}

/// Everything a backup holds, read in one go while the library is locked, so it is consistent
/// even if an edit arrives while the file is being written.
pub(crate) struct Gathered {
    pub data: LibraryData,
    pub settings: PortableSettings,
    pub revision: u64,
}

pub(crate) fn gather(library: &Lib) -> Result<Gathered, String> {
    let snapshot = library.snapshot().map_err(err)?;
    let data = LibraryData {
        objects: snapshot.objects,
        placements: snapshot.placements,
        assets: library.assets().map_err(err)?,
    };
    let app = library.setting(SETTINGS_KEY).map_err(err)?;
    let ui = library.settings_with_prefix("ui.").map_err(err)?;
    Ok(Gathered {
        data,
        settings: backup::portable_settings(app.as_deref(), ui),
        revision: library.revision().map_err(err)?,
    })
}

/// Writes the archive beside its final name, flushes it to disk, then renames it into place,
/// so a crash never leaves a half-written backup under the real name.
pub(crate) fn write_backup(
    path: &Path,
    gathered: &Gathered,
    assets: &Path,
    require_all: bool,
) -> Result<(), String> {
    let mut temp_name: OsString = path.as_os_str().to_owned();
    temp_name.push(".tmp");
    let temp = PathBuf::from(temp_name);

    let result = (|| -> Result<(), String> {
        let file = File::create(&temp)
            .map_err(|error| format!("could not create the backup file: {error}"))?;
        let file = backup::write_archive(
            file,
            &gathered.data,
            &gathered.settings,
            env!("CARGO_PKG_VERSION"),
            now(),
            assets,
            require_all,
        )
        .map_err(err)?;
        file.sync_all()
            .map_err(|error| format!("could not write the backup file: {error}"))?;
        fs::rename(&temp, path).map_err(|error| format!("could not save the backup file: {error}"))
    })();

    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    result
}

/// Remembered for the Dashboard and for the "only if something changed" rule. Failing to note
/// it must not fail the backup itself.
fn record(state: &SharedLibrary, revision: u64) {
    if let Ok(mut library) = state.lock() {
        let _ = library.put_setting(LAST_BACKUP_KEY, &now().to_string());
        let _ = library.put_setting(BACKUP_REVISION_KEY, &revision.to_string());
    }
}

/// Backs the whole library up to `path`, making its folder if needed.
pub(crate) fn backup_to(app: &AppHandle, state: &SharedLibrary, path: &Path) -> Result<(), String> {
    let gathered = {
        let library = state.lock().map_err(lock_error)?;
        gather(&library)?
    };
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("the folder {} cannot be used: {error}", parent.display()))?;
    }
    write_backup(path, &gathered, &assets_dir(app)?, true)?;
    record(state, gathered.revision);
    Ok(())
}

/// A new `ProFlo-<date>.pflob` in the backup folder, then the oldest beyond the number to keep
/// are deleted. The caller holds `autobackup::running()`.
pub(crate) fn backup_into_folder(app: &AppHandle) -> Result<PathBuf, String> {
    let state = app.state::<SharedLibrary>();
    let (folder, keep) = {
        let library = state.lock().map_err(lock_error)?;
        let folder = backup_folder(app, &library)?;
        let keep = autobackup::plan_from(&app_settings(&library)).keep;
        (folder, keep)
    };
    let path = folder.join(autobackup::file_name());
    backup_to(app, &state, &path)?;
    autobackup::prune(&folder, keep);
    Ok(path)
}

/// Backs up into the backup folder now, with no questions. Returns the file's path.
#[tauri::command]
pub async fn backup_now(app: AppHandle) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _running = autobackup::running();
        backup_into_folder(&app).map(|path| path.display().to_string())
    })
    .await
    .map_err(err)?
}

/// Asks where to save, then writes a copy of the whole library there. Returns the path,
/// or None if the person cancelled.
#[tauri::command]
pub async fn export_library(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Option<String>, String> {
    let Some(chosen) = app
        .dialog()
        .file()
        .set_file_name(autobackup::file_name())
        .add_filter("ProFlo backup", &["pflob"])
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let mut path = chosen.into_path().map_err(err)?;
    // Always a .pflob, whatever the person typed
    if path
        .extension()
        .is_none_or(|extension| !extension.eq_ignore_ascii_case("pflob"))
    {
        path.set_extension("pflob");
    }
    let _running = autobackup::running();
    backup_to(&app, &state, &path)?;
    Ok(Some(path.display().to_string()))
}

#[tauri::command]
pub async fn pick_backup_file(app: AppHandle) -> Result<Option<String>, String> {
    let Some(chosen) = app
        .dialog()
        .file()
        .add_filter("ProFlo backup", &["pflob"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(err)?;
    Ok(Some(path.display().to_string()))
}

#[tauri::command]
pub async fn choose_backup_folder(app: AppHandle) -> Result<Option<String>, String> {
    Ok(app
        .dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|folder| folder.into_path().ok())
        .map(|path| path.display().to_string()))
}

#[tauri::command]
pub fn default_backup_folder(app: AppHandle) -> Result<String, String> {
    Ok(default_folder(&app)?.display().to_string())
}

/// What a backup file holds, shown before anything is restored.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preview {
    pub created_at: u64,
    pub app_version: String,
    pub format_version: u32,
    pub projects: u64,
    pub items: u64,
    pub images: u64,
    pub bytes: u64,
    pub has_settings: bool,
    /// A plain zip from an early build.
    pub older: bool,
}

/// Reads a backup and checks everything but the images: manifest, checksums, and that the
/// library inside is sound.
fn read_checked(path: &Path) -> Result<backup::Backup, String> {
    let file = File::open(path).map_err(|error| format!("could not open the file: {error}"))?;
    let found = backup::read_archive(file).map_err(err)?;
    validate_library(&found.data.objects, &found.data.placements).map_err(err)?;
    Ok(found)
}

fn open_file(path: &Path) -> Result<File, String> {
    File::open(path).map_err(|error| format!("could not open the file: {error}"))
}

/// Checks a backup and says what is in it. Changes nothing.
#[tauri::command]
pub async fn inspect_backup(path: String) -> Result<Preview, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = PathBuf::from(path);
        let found = read_checked(&path)?;
        // Every image must be in the file. They are read in full when restoring.
        backup::check_assets(open_file(&path)?, &found.data.assets, false).map_err(err)?;
        Ok(Preview {
            created_at: found.manifest.created_at,
            app_version: found.manifest.app_version.clone(),
            format_version: found.manifest.format_version,
            projects: found.data.objects.iter().filter(|o| o.project).count() as u64,
            items: found.data.placements.len() as u64,
            images: found.data.assets.len() as u64,
            bytes: fs::metadata(&path).map(|meta| meta.len()).unwrap_or(0),
            has_settings: found.settings.is_some(),
            older: found.manifest.format_version < backup::FORMAT_VERSION,
        })
    })
    .await
    .map_err(err)?
}

/// Restores a backup. The whole file is checked first, images included, then a safety copy of
/// the current library is saved, then everything is replaced in one transaction. Nothing
/// changes unless every step before the replacement succeeded. Machine-local settings are kept.
#[tauri::command]
pub async fn restore_backup(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    path: String,
) -> Result<Snapshot, String> {
    let path = PathBuf::from(path);
    let found = {
        let path = path.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let found = read_checked(&path)?;
            backup::check_assets(open_file(&path)?, &found.data.assets, true).map_err(err)?;
            Ok::<_, String>(found)
        })
        .await
        .map_err(err)??
    };

    let _running = autobackup::running();
    let dir = assets_dir(&app)?;
    let mut library = state.lock().map_err(lock_error)?;

    // The safety copy is a .pflob in the backup folder, like any other backup
    let gathered = gather(&library)?;
    let folder = backup_folder(&app, &library)?;
    fs::create_dir_all(&folder)
        .map_err(|error| format!("the folder {} cannot be used: {error}", folder.display()))?;
    let safety = folder.join(format!(
        "before-restore-{}.pflob",
        chrono::Local::now().format("%Y-%m-%d-%H%M%S")
    ));
    write_backup(&safety, &gathered, &dir, false).map_err(|error| {
        format!("could not save a safety copy first, so nothing was changed: {error}")
    })?;

    let backup::Backup { data, settings, .. } = found;
    // Files first: if this fails, the library is still untouched
    backup::extract_assets(open_file(&path)?, &data.assets, &dir).map_err(err)?;

    let mut stored = Vec::new();
    if let Some(settings) = &settings {
        stored.extend(backup::restorable_ui(settings));
        let current = library.setting(SETTINGS_KEY).map_err(err)?;
        stored.push((
            SETTINGS_KEY.to_string(),
            backup::merged_settings(current.as_deref(), &settings.app),
        ));
    }

    let LibraryData {
        objects,
        placements,
        assets,
    } = data;
    library
        .restore_all(objects, placements, assets, stored)
        .map_err(err)
}

/// What a project export would hold, shown before any file is written.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportSummary {
    pub items: u64,
    pub images: u64,
    /// Items that also live outside the project and come along as copies.
    pub outside: u64,
}

#[tauri::command]
pub fn project_export_summary(
    state: State<'_, SharedLibrary>,
    project: Id,
) -> Result<ExportSummary, String> {
    let library = state.lock().map_err(lock_error)?;
    let data = library.export_project(project).map_err(err)?;
    Ok(ExportSummary {
        items: data.placements.len() as u64,
        images: data.assets.len() as u64,
        outside: data.outside,
    })
}

/// Written beside its final name, flushed, then renamed, like a backup.
fn write_project(path: &Path, data: &ProjectData, assets: &Path) -> Result<(), String> {
    let mut temp_name: OsString = path.as_os_str().to_owned();
    temp_name.push(".tmp");
    let temp = PathBuf::from(temp_name);

    let result = (|| -> Result<(), String> {
        let file = File::create(&temp)
            .map_err(|error| format!("could not create the project file: {error}"))?;
        let file = project::write_archive(
            file,
            data,
            env!("CARGO_PKG_VERSION"),
            now(),
            assets,
            true,
        )
        .map_err(err)?;
        file.sync_all()
            .map_err(|error| format!("could not write the project file: {error}"))?;
        fs::rename(&temp, path)
            .map_err(|error| format!("could not save the project file: {error}"))
    })();

    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    result
}

/// Asks where to save, then writes the project and everything reachable from it there.
/// Returns the path, or None if the person cancelled.
#[tauri::command]
pub async fn export_project(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    project: Id,
) -> Result<Option<String>, String> {
    let (data, title) = {
        let library = state.lock().map_err(lock_error)?;
        let data = library.export_project(project).map_err(err)?;
        let title = data
            .objects
            .iter()
            .find(|object| object.id == project)
            .map(|object| object.title.clone())
            .unwrap_or_default();
        (data, title)
    };
    let stem: String = title
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || matches!(c, ' ' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let stem = if stem.trim().is_empty() {
        "Project".to_string()
    } else {
        stem.trim().to_string()
    };
    let Some(chosen) = app
        .dialog()
        .file()
        .set_file_name(format!("{stem}.pflop"))
        .add_filter("ProFlo project", &["pflop"])
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(err)?;
    write_project(&path, &data, &assets_dir(&app)?)?;
    Ok(Some(path.display().to_string()))
}

#[tauri::command]
pub async fn pick_project_file(app: AppHandle) -> Result<Option<String>, String> {
    let Some(chosen) = app
        .dialog()
        .file()
        .add_filter("ProFlo project", &["pflop"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(err)?;
    Ok(Some(path.display().to_string()))
}

/// What a project file holds, shown before anything is imported.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPreview {
    pub title: String,
    pub created_at: u64,
    pub app_version: String,
    pub format_version: u32,
    pub items: u64,
    pub images: u64,
    pub outside: u64,
    pub bytes: u64,
}

/// Reads a project file and checks everything but the images: manifest, checksums, and that
/// what is inside is sound.
fn read_project_checked(path: &Path) -> Result<project::Project, String> {
    let found = project::read_archive(open_file(path)?).map_err(err)?;
    project::validate(&found.data).map_err(err)?;
    Ok(found)
}

/// Checks a project file and says what is in it. Changes nothing.
#[tauri::command]
pub async fn inspect_project(path: String) -> Result<ProjectPreview, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = PathBuf::from(path);
        let found = read_project_checked(&path)?;
        // Every image must be in the file. They are read in full when importing.
        project::check_assets(open_file(&path)?, &found.data.assets, false).map_err(err)?;
        let title = found
            .data
            .objects
            .iter()
            .find(|object| object.id == found.data.project)
            .map(|object| object.title.clone())
            .unwrap_or_default();
        Ok(ProjectPreview {
            title,
            created_at: found.manifest.created_at,
            app_version: found.manifest.app_version.clone(),
            format_version: found.manifest.format_version,
            items: found.data.placements.len() as u64,
            images: found.data.assets.len() as u64,
            outside: found.manifest.counts.outside,
            bytes: fs::metadata(&path).map(|meta| meta.len()).unwrap_or(0),
        })
    })
    .await
    .map_err(err)?
}

/// Imports a project file as a new project. The whole file is checked first, images included.
/// Nothing in the library changes unless every check passed, and the import is one undo step.
#[tauri::command]
pub async fn import_project(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    path: String,
) -> Result<Applied, String> {
    let path = PathBuf::from(path);
    let found = {
        let path = path.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let found = read_project_checked(&path)?;
            project::check_assets(open_file(&path)?, &found.data.assets, true).map_err(err)?;
            Ok::<_, String>(found)
        })
        .await
        .map_err(err)??
    };

    let dir = assets_dir(&app)?;
    // Files first: if this fails, the library is still untouched
    project::extract_assets(open_file(&path)?, &found.data.assets, &dir).map_err(err)?;

    let mut library = state.lock().map_err(lock_error)?;
    for asset in &found.data.assets {
        library.add_asset(asset).map_err(err)?;
    }
    library.import_project(found.data).map_err(err)
}

/// A backup file the app was asked to open, waiting for the interface to ask for it.
pub struct PendingOpen(pub Mutex<Option<String>>);

#[tauri::command]
pub fn take_pending_open(state: State<'_, PendingOpen>) -> Option<String> {
    state.0.lock().ok().and_then(|mut pending| pending.take())
}

/// Called when the system opens a `.pflob` with ProFlo. It only offers the file: the interface
/// shows the Restore dialog, and nothing is restored without a confirmation.
pub(crate) fn offer_file(app: &AppHandle, path: &Path) {
    let known = path.extension().is_some_and(|extension| {
        extension.eq_ignore_ascii_case("pflob") || extension.eq_ignore_ascii_case("pflop")
    });
    if !known {
        return;
    }
    if let Ok(mut pending) = app.state::<PendingOpen>().0.lock() {
        *pending = Some(path.display().to_string());
    }
    let _ = app.emit("open-file", ());
}

/// Erases the library and returns the app to first run. A safety copy is saved first, and
/// nothing changes if that fails. Machine-local settings stay, except that setup runs again.
#[tauri::command]
pub async fn reset_all_data(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Snapshot, String> {
    let _running = autobackup::running();
    let dir = assets_dir(&app)?;
    let mut library = state.lock().map_err(lock_error)?;

    let gathered = gather(&library)?;
    let folder = backup_folder(&app, &library)?;
    fs::create_dir_all(&folder)
        .map_err(|error| format!("the folder {} cannot be used: {error}", folder.display()))?;
    let safety = folder.join(format!(
        "before-reset-{}.pflob",
        chrono::Local::now().format("%Y-%m-%d-%H%M%S")
    ));
    write_backup(&safety, &gathered, &dir, false).map_err(|error| {
        format!("could not save a safety copy first, so nothing was changed: {error}")
    })?;

    let current = app_settings(&library);
    let mut kept = Map::new();
    for key in ["backupFolder", "closeToTray", "runOnStartup", "checkForUpdates"] {
        if let Some(value) = current.get(key) {
            kept.insert(key.to_string(), value.clone());
        }
    }
    kept.insert("setupDone".to_string(), Value::Bool(false));

    // Interface state (saved layouts, collapsed docks, tool, tree rows) lives under `ui.`.
    // An empty value is read by the interface as "nothing saved".
    let mut stored: Vec<(String, String)> = library
        .settings_with_prefix("ui.")
        .map_err(err)?
        .into_iter()
        .map(|(key, _)| (key, String::new()))
        .collect();
    stored.push((SETTINGS_KEY.to_string(), Value::Object(kept).to_string()));

    let snapshot = library
        .restore_all(
            vec![Object::new(1, ObjectKind::Space, "Home")],
            Vec::new(),
            Vec::new(),
            stored,
        )
        .map_err(err)?;

    // The replacement keeps image records, and nothing uses them now. Drop them, then delete
    // their files and previews, so auto-backup never looks for an image that is gone.
    let swept = library.sweep_assets().map_err(err)?;
    for asset in gathered.data.assets.iter().chain(swept.iter()) {
        crate::assets::remove(asset, &dir);
    }
    let leftover = library.assets().map_err(err)?.len();
    if leftover > 0 {
        return Err(format!(
            "the library was reset, but {leftover} image records could not be cleared; restart ProFlo and reset again"
        ));
    }
    Ok(snapshot)
}
