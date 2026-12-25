use super::library::{SharedLibrary, run};
use crate::domain::edits::Applied;
use crate::domain::model::{Asset, Id, NewKind, NewNode, Rect};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};
use image::ImageFormat;
use std::io::Cursor;
use tauri_plugin_dialog::DialogExt;

pub mod clipboard;
pub mod content;
pub mod covers;
pub mod download;
pub mod folders;
pub mod import;
pub mod staging;
#[cfg(test)]
mod tests;

pub(crate) use import::{ImportResult, Point, place};
pub(crate) use staging::{stage_file, is_staged, remove_staged, clear_staged};
#[cfg(test)]
use staging::{safe_file_name};
pub(crate) use download::{percent_decode};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetInfo {
    id: String,
    name: String,
    path: String,
    width: u32,
    height: u32,
    has_alpha: bool,
    source_path: String,
    live: bool,
    /// A live file that is not where it was.
    missing: bool,
    /// Changes when a live file does, so the interface reloads it.
    stamp: String,
}

fn assets_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("assets"))
}

fn info(app: &AppHandle, dir: &Path, asset: Asset) -> AssetInfo {
    let location = asset.location(dir);
    let stamp = asset
        .live
        .then(|| crate::files::assets::stamp(&location))
        .flatten();
    if asset.live {
        // The web view may only read the files it has been told about
        let _ = app.asset_protocol_scope().allow_file(&location);
    }
    AssetInfo {
        path: location.to_string_lossy().into_owned(),
        has_alpha: !asset.file.ends_with(".jpg"),
        missing: asset.live && stamp.is_none(),
        stamp: stamp.unwrap_or_default(),
        live: asset.live,
        source_path: asset.source_path,
        id: asset.id,
        name: asset.name,
        width: asset.width,
        height: asset.height,
    }
}

use clipboard_rs::common::RustImage;

use clipboard_rs::{Clipboard, ClipboardContext, ContentFormat};
