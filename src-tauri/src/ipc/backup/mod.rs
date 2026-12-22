use crate::app::autobackup;
use crate::files::backup::{self, LibraryData, PortableSettings};
use crate::domain::edits::{Applied, Library, Snapshot, validate_library};
use crate::ipc::dashboard::LAST_BACKUP_KEY;
use crate::ipc::library::SharedLibrary;
use crate::domain::model::{Id, Object, ObjectKind};
use crate::files::project::{self, ProjectData};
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

pub mod library_file;
pub mod manager;
pub mod pending;
pub mod project_file;
pub mod reset;
pub mod write;
#[cfg(test)]
mod manager_tests;

pub(crate) use write::{Gathered, gather, backup_to, backup_into_folder, backup_status};
#[cfg(test)]
use write::{manual_kind};
pub(crate) use library_file::{Preview, open_file, inspect_backup, restore_backup};
pub(crate) use pending::{PendingOpen, offer_file};
pub(crate) use reset::{save_safety_copy};
pub(crate) use manager::{is_snapshot_file, inspect_snapshot, restore_snapshot};
#[cfg(test)]
use manager::{snapshot_name, pool_beside};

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
