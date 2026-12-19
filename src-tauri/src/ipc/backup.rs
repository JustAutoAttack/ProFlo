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
#[allow(dead_code)]
pub(crate) const BACKUP_REVISION_KEY: &str = "backup.rev";
use super::settings::{LOCAL_KEY, PORTABLE_KEY};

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

pub(crate) fn assets_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app_dir(app)?.join("assets"))
}

pub(crate) fn default_folder(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app_dir(app)?.join("backups"))
}

/// The saved app preferences, or nothing if there are none or they cannot be read.
pub(crate) fn app_settings(library: &Lib) -> Map<String, Value> {
    library
        .setting(LOCAL_KEY)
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
        tags: snapshot.tags,
        tag_links: snapshot.tag_links,
        assets: library.assets().map_err(err)?,
    };
    let app = library.setting(PORTABLE_KEY).map_err(err)?;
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
fn record(state: &SharedLibrary, _revision: u64) {
    if let Ok(mut library) = state.lock() {
        let _ = library.put_setting(LAST_BACKUP_KEY, &now().to_string());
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

/// A new snapshot in the Vault, then pruning (see `vault::run`). The caller holds
/// `autobackup::running()`.
pub(crate) fn backup_into_folder(app: &AppHandle) -> Result<PathBuf, String> {
    crate::vault::run::backup(app, crate::vault::Kind::Auto)
}

/// The kind of save the interface asked for. Anything unknown is a manual save.
fn manual_kind(name: Option<&str>) -> crate::vault::Kind {
    match name {
        Some("preUpdate") => crate::vault::Kind::PreUpdate,
        _ => crate::vault::Kind::Manual,
    }
}

/// Saves into the backup folder now, with no questions. `kind` is `"preUpdate"` for the save
/// made before an update, and nothing for a manual one. Returns the file's path.
#[tauri::command]
pub async fn backup_now(app: AppHandle, kind: Option<String>) -> Result<String, String> {
    let kind = manual_kind(kind.as_deref());
    tauri::async_runtime::spawn_blocking(move || {
        let _running = autobackup::running();
        let path = crate::vault::run::backup(&app, kind)?;
        let _ = app.emit("backup-done", ());
        Ok::<String, String>(path.display().to_string())
    })
    .await
    .map_err(err)?
}

/// What the header meter and the backup manager show: what the Vault holds against its
/// limits, and whether its folder is there. Reads only.
#[tauri::command]
pub async fn backup_status(app: AppHandle) -> Result<crate::vault::status::Status, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (plan, folder) = {
            let state = app.state::<SharedLibrary>();
            let library = state.lock().map_err(lock_error)?;
            let read = (
                autobackup::plan_from(&app_settings(&library)),
                backup_folder(&app, &library)?,
            );
            read
        };
        let default = default_folder(&app).ok();
        let mut status = crate::vault::status::read(&folder, default.as_deref(), &plan);
        if let Ok(library) = app_dir(&app) {
            status.same_drive = crate::vault::status::same_drive(&folder, &library);
        }
        Ok::<_, String>(status)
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
}

/// Reads a backup and checks everything but the images: manifest, checksums, and that the
/// library inside is sound.
fn read_checked(path: &Path) -> Result<backup::Backup, String> {
    let file = File::open(path).map_err(|error| format!("could not open the file: {error}"))?;
    let found = backup::read_archive(file).map_err(err)?;
    validate_library(&found.data.objects, &found.data.placements).map_err(err)?;
    backup::validate_tags(&found.data)?;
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
        if is_snapshot_file(&path) {
            return inspect_snapshot(&path);
        }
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
            has_settings: !found.settings.app.is_null(),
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
    if is_snapshot_file(Path::new(&path)) {
        return restore_snapshot(app, state, PathBuf::from(path)).await;
    }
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

    save_safety_copy(&app, &library, crate::vault::Kind::BeforeRestore)?;

    let backup::Backup { data, settings, .. } = found;
    // Files first: if this fails, the library is still untouched
    backup::extract_assets(open_file(&path)?, &data.assets, &dir).map_err(err)?;

    // The portable preferences are replaced. This computer's own are never touched.
    let mut stored = backup::restorable_ui(&settings);
    stored.push((
        PORTABLE_KEY.to_string(),
        backup::portable_blob(&settings.app),
    ));

    let LibraryData {
        objects,
        placements,
        tags,
        tag_links,
        assets,
    } = data;
    let snapshot = library
        .restore_all(objects, placements, tags, tag_links, assets, stored)
        .map_err(err)?;
    // The replacement only adds image records, so forget and delete the ones that the
    // restored library does not use. The safety copy above still holds them.
    let _ = super::library::reclaim(&mut library, &dir);
    Ok(snapshot)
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
    save_safety_copy(&app, &library, crate::vault::Kind::BeforeReset)?;

    // Everything that belongs to this computer stays. Only setup runs again.
    let mut kept = app_settings(&library);
    kept.insert("setupDone".to_string(), Value::Bool(false));

    // Interface state (saved layouts, collapsed docks, tool, tree rows) lives under `ui.`.
    // An empty value is read by the interface as "nothing saved".
    let mut stored: Vec<(String, String)> = library
        .settings_with_prefix("ui.")
        .map_err(err)?
        .into_iter()
        .map(|(key, _)| (key, String::new()))
        .collect();
    stored.push((LOCAL_KEY.to_string(), Value::Object(kept).to_string()));
    // The portable preferences go with the library
    stored.push((PORTABLE_KEY.to_string(), String::new()));

    let snapshot = library
        .restore_all(
            vec![Object::new(1, ObjectKind::Space, "Home")],
            Vec::new(),
            Vec::new(),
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

/// Imported files that nothing uses: no object, cover or thumbnail, and nothing in the Trash.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UnusedContent {
    pub files: u64,
    pub bytes: u64,
}

#[tauri::command]
pub fn unused_content(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<UnusedContent, String> {
    let dir = assets_dir(&app)?;
    let (snapshot, assets) = {
        let library = state.lock().map_err(lock_error)?;
        (
            library.snapshot().map_err(err)?,
            library.assets().map_err(err)?,
        )
    };
    let mut used = std::collections::HashSet::new();
    for object in snapshot.objects {
        if let ObjectKind::Image { asset_id } = &object.kind {
            used.insert(asset_id.clone());
        }
        if let Some(cover) = object.cover {
            used.insert(cover);
        }
        used.extend(object.thumb_items);
    }
    let mut unused = UnusedContent { files: 0, bytes: 0 };
    for asset in assets.iter().filter(|asset| !used.contains(&asset.id)) {
        unused.files += 1;
        unused.bytes += fs::metadata(dir.join(&asset.file))
            .map(|meta| meta.len())
            .unwrap_or(0);
    }
    Ok(unused)
}

/// Deletes every imported file and every image object that uses one, with their placements.
/// Projects, spaces, text, drawings and tags stay. A safety copy is saved first, and nothing
/// changes if that fails.
#[tauri::command]
pub async fn delete_all_content(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Snapshot, String> {
    let _running = autobackup::running();
    let dir = assets_dir(&app)?;
    let mut library = state.lock().map_err(lock_error)?;

    let gathered = gather(&library)?;
    save_safety_copy(&app, &library, crate::vault::Kind::BeforeReset)?;

    let snapshot = library.snapshot().map_err(err)?;
    let images: std::collections::HashSet<Id> = snapshot
        .objects
        .iter()
        .filter(|object| matches!(object.kind, ObjectKind::Image { .. }))
        .map(|object| object.id)
        .collect();
    let objects: Vec<Object> = snapshot
        .objects
        .into_iter()
        .filter(|object| !images.contains(&object.id))
        .map(|mut object| {
            object.cover = None;
            object.thumb_items = Default::default();
            object
        })
        .collect();
    let placements = snapshot
        .placements
        .into_iter()
        .filter(|placement| !images.contains(&placement.object))
        .collect();
    let restored = library
        .restore_all(
            objects,
            placements,
            snapshot.tags,
            snapshot.tag_links,
            Vec::new(),
            Vec::new(),
        )
        .map_err(err)?;

    // The replacement keeps image records, and nothing uses them now. Drop them, then delete
    // their files and previews.
    let swept = library.sweep_assets().map_err(err)?;
    for asset in gathered.data.assets.iter().chain(swept.iter()) {
        crate::assets::remove(asset, &dir);
    }
    let leftover = library.assets().map_err(err)?.len();
    if leftover > 0 {
        return Err(format!(
            "the content was deleted, but {leftover} image records could not be cleared; restart ProFlo and try again"
        ));
    }
    let _ = library.compact();
    Ok(restored)
}

// ---- The backup manager: what its dialog lists and does ---------------------------------

/// A safety copy of the current library, written into the Vault before anything is replaced.
/// The caller holds the library lock. Nothing is changed if this fails.
fn save_safety_copy(app: &AppHandle, library: &Lib, kind: crate::vault::Kind) -> Result<(), String> {
    crate::vault::run::safety_copy(app, library, kind)
        .map(|_| ())
        .map_err(|error| {
            format!("could not save a safety copy first, so nothing was changed: {error}")
        })
}

/// One backup in the Vault, as the manager lists it.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupRow {
    pub name: String,
    /// Full path, so the interface can hand it to `inspect_backup` and `restore_backup`.
    pub path: String,
    pub kind: &'static str,
    pub created_at: u64,
    pub bytes: u64,
    pub pinned: bool,
    /// False when the file does not open. Such a file is never deleted.
    pub readable: bool,
    pub projects: u64,
    pub items: u64,
    pub images: u64,
}

fn kind_label(kind: crate::vault::Kind) -> &'static str {
    use crate::vault::Kind;
    match kind {
        Kind::Auto => "auto",
        Kind::Manual => "manual",
        Kind::PreUpdate => "preUpdate",
        Kind::BeforeRestore => "beforeRestore",
        Kind::BeforeReset => "beforeReset",
    }
}

fn vault_folder(app: &AppHandle) -> Result<PathBuf, String> {
    let state = app.state::<SharedLibrary>();
    let library = state.lock().map_err(lock_error)?;
    let folder = backup_folder(app, &library)?;
    Ok(folder)
}

/// The Vault if it is there. Creates nothing.
fn existing_vault(app: &AppHandle) -> Result<Option<crate::vault::store::Vault>, String> {
    let folder = vault_folder(app)?;
    Ok(crate::vault::store::Vault::existing(&folder))
}

fn require_vault(app: &AppHandle) -> Result<crate::vault::store::Vault, String> {
    let folder = vault_folder(app)?;
    crate::vault::store::Vault::existing(&folder).ok_or_else(|| {
        format!(
            "The backup folder {} is not available. Reconnect the drive, or choose another folder.",
            folder.display()
        )
    })
}

/// Only plain names of our own snapshots, never a path.
fn snapshot_name(name: &str) -> Result<(), String> {
    if crate::vault::Kind::from_name(name).is_none() || name.contains(['/', '\\', ':']) {
        return Err(format!("{name} is not a ProFlo backup"));
    }
    Ok(())
}

fn is_snapshot_file(path: &Path) -> bool {
    path.extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case(crate::vault::SNAPSHOT_EXT))
}

/// The pool beside a snapshot: `<root>/snapshots/<file>` has its pool at `<root>/pool`.
/// Refuses a snapshot that is not inside a ProFlo Saves folder with its marker.
fn pool_beside(path: &Path) -> Result<PathBuf, String> {
    let root = path
        .parent()
        .filter(|dir| {
            dir.file_name()
                .is_some_and(|name| name == crate::vault::SNAPSHOTS)
        })
        .and_then(Path::parent)
        .filter(|root| root.join(crate::vault::MARKER).is_file())
        .ok_or_else(|| {
            "this snapshot is not inside a ProFlo saves folder, so its images cannot be found"
                .to_string()
        })?;
    Ok(root.join(crate::vault::POOL))
}

/// What a snapshot holds, shown before it is restored. Every image must be in the pool.
fn inspect_snapshot(path: &Path) -> Result<Preview, String> {
    let pool = pool_beside(path)?;
    let found = crate::vault::snapshot::verify(path, &pool, false)?;
    let library = &found.data.library;
    Ok(Preview {
        created_at: found.manifest.created_at,
        app_version: found.manifest.app_version.clone(),
        format_version: found.manifest.format_version,
        projects: library.objects.iter().filter(|o| o.project).count() as u64,
        items: library.placements.len() as u64,
        images: library.assets.len() as u64,
        bytes: fs::metadata(path).map(|meta| meta.len()).unwrap_or(0),
        has_settings: !found.data.settings.is_empty(),
    })
}

/// Copies one image from the pool into the library's image folder, unless it is there.
fn restore_image(pool: &Path, dir: &Path, asset: &crate::model::Asset) -> Result<(), String> {
    let target = dir.join(&asset.file);
    if target.is_file() {
        return Ok(());
    }
    let from = crate::vault::pool::path_for(pool, asset)?;
    fs::create_dir_all(dir).map_err(|error| format!("could not use the image folder: {error}"))?;
    let mut name: OsString = target.as_os_str().to_owned();
    name.push(".part");
    let partial = PathBuf::from(name);
    let copied = fs::copy(&from, &partial).and_then(|_| fs::rename(&partial, &target));
    if let Err(error) = copied {
        let _ = fs::remove_file(&partial);
        return Err(format!("could not restore image {}: {error}", asset.name));
    }
    Ok(())
}

/// Restores a snapshot from the Vault. The snapshot and every image it needs are checked
/// first (images are hashed), then a safety copy of the current library is saved, then the
/// images are copied out of the pool, then everything is replaced in one transaction.
async fn restore_snapshot(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    path: PathBuf,
) -> Result<Snapshot, String> {
    let (found, pool) = {
        let path = path.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let pool = pool_beside(&path)?;
            let found = crate::vault::snapshot::verify(&path, &pool, true)?;
            Ok::<_, String>((found, pool))
        })
        .await
        .map_err(err)??
    };

    let _running = autobackup::running();
    let dir = assets_dir(&app)?;
    let mut library = state.lock().map_err(lock_error)?;

    save_safety_copy(&app, &library, crate::vault::Kind::BeforeRestore)?;

    let crate::vault::snapshot::SnapshotData {
        library: data,
        settings,
    } = found.data;
    // Files first: if this fails, the library is still untouched
    for asset in &data.assets {
        restore_image(&pool, &dir, asset)?;
    }
    // The portable preferences replace the current ones, exactly as for a restore from a
    // .pflob. This computer's own are never touched.
    let mut stored = Vec::new();
    if serde_json::from_str::<Value>(&settings).is_ok_and(|value| value.is_object()) {
        stored.push((PORTABLE_KEY.to_string(), settings));
    }
    let LibraryData {
        objects,
        placements,
        tags,
        tag_links,
        assets,
    } = data;
    let snapshot = library
        .restore_all(objects, placements, tags, tag_links, assets, stored)
        .map_err(err)?;
    let _ = super::library::reclaim(&mut library, &dir);
    Ok(snapshot)
}

/// Every backup in the Vault, newest first. A drive that is not connected lists nothing:
/// `backup_status` is what says why.
#[tauri::command]
pub async fn list_backups(app: AppHandle) -> Result<Vec<BackupRow>, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<Vec<BackupRow>, String> {
        let Some(vault) = existing_vault(&app)? else {
            return Ok(Vec::new());
        };
        let scan = vault.scan();
        let mut rows: Vec<BackupRow> = scan
            .entries
            .iter()
            .map(|entry| {
                let path = vault.snapshot_path(&entry.name);
                let counts = if entry.readable {
                    crate::vault::snapshot::open(&path).ok().map(|file| {
                        (
                            file.manifest.counts.projects,
                            file.manifest.counts.items,
                            file.manifest.counts.images,
                        )
                    })
                } else {
                    None
                };
                let (projects, items, images) = counts.unwrap_or((0, 0, 0));
                BackupRow {
                    name: entry.name.clone(),
                    path: path.display().to_string(),
                    kind: kind_label(entry.kind),
                    created_at: entry.created_at,
                    bytes: entry.bytes,
                    pinned: entry.pinned,
                    readable: entry.readable,
                    projects,
                    items,
                    images,
                }
            })
            .collect();
        rows.reverse();
        Ok(rows)
    })
    .await
    .map_err(err)?
}

/// Pins or unpins a backup. Pruning skips pinned ones.
#[tauri::command]
pub async fn pin_backup(app: AppHandle, name: String, pinned: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let vault = require_vault(&app)?;
        vault.set_pinned(&name, pinned)
    })
    .await
    .map_err(err)?
}

/// Deletes one backup (after confirming it opens), then the pool images that no readable
/// backup uses any more. Pool cleanup is skipped while any backup is unreadable.
#[tauri::command]
pub async fn delete_backup(app: AppHandle, name: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let _running = autobackup::running();
        let vault = require_vault(&app)?;
        vault.delete_snapshot(&name)?;
        let scan = vault.scan();
        vault.cleanup_with(&scan, &std::collections::HashSet::new());
        Ok(())
    })
    .await
    .map_err(err)?
}

/// Opens a backup and checks that every image it needs is in the pool and undamaged.
/// Changes nothing. Rejects with what is wrong.
#[tauri::command]
pub async fn verify_backup(app: AppHandle, name: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        snapshot_name(&name)?;
        let vault = require_vault(&app)?;
        crate::vault::snapshot::verify(&vault.snapshot_path(&name), &vault.pool_dir(), true)
            .map(|_| ())
    })
    .await
    .map_err(err)?
}

/// Shows one backup in the system file manager, or with no name, opens the Vault's folder.
#[tauri::command]
pub async fn reveal_backup(app: AppHandle, name: Option<String>) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let vault = require_vault(&app)?;
    match name {
        Some(name) => {
            snapshot_name(&name)?;
            app.opener()
                .reveal_item_in_dir(vault.snapshot_path(&name))
                .map_err(err)
        }
        None => app
            .opener()
            .open_path(vault.root().display().to_string(), None::<&str>)
            .map_err(err),
    }
}

#[cfg(test)]
mod manager_tests {
    use super::*;

    #[test]
    fn a_snapshot_finds_its_pool_only_inside_a_vault() {
        let dir = tempfile::tempdir().unwrap();
        let vault = crate::vault::store::Vault::open(dir.path()).unwrap();
        let inside = vault.snapshot_path("ProFlo-1.pflsnap");
        assert_eq!(pool_beside(&inside).unwrap(), vault.pool_dir());
        assert!(pool_beside(&dir.path().join("ProFlo-1.pflsnap")).is_err());
        assert!(is_snapshot_file(&inside));
        assert!(!is_snapshot_file(Path::new("a.pflob")));
    }

    #[test]
    fn the_update_flow_asks_for_a_before_update_save() {
        use crate::vault::Kind;
        assert_eq!(manual_kind(Some("preUpdate")), Kind::PreUpdate);
        assert_eq!(manual_kind(Some("manual")), Kind::Manual);
        assert_eq!(manual_kind(Some("anything else")), Kind::Manual);
        assert_eq!(manual_kind(None), Kind::Manual);
        // Both start pinned, so neither is removed to make room
        assert!(manual_kind(Some("preUpdate")).pinned_by_default());
        assert!(manual_kind(None).pinned_by_default());
    }

    #[test]
    fn only_plain_snapshot_names_pass() {
        assert!(snapshot_name("ProFlo-20261218T143005Z.pflsnap").is_ok());
        assert!(snapshot_name("../ProFlo-1.pflsnap").is_err());
        assert!(snapshot_name("notes.txt").is_err());
    }
}
