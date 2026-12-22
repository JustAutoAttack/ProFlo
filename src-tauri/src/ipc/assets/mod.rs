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
pub mod covers;
pub mod download;
pub mod folders;
pub mod import;
pub mod staging;
#[cfg(test)]
mod tests;

pub(crate) use import::{ImportResult, Point, import_images, place};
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
}

fn assets_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("assets"))
}

fn info(dir: &Path, asset: Asset) -> AssetInfo {
    AssetInfo {
        path: dir.join(&asset.file).to_string_lossy().into_owned(),
        has_alpha: !asset.file.ends_with(".jpg"),
        source_path: asset.source_path,
        id: asset.id,
        name: asset.name,
        width: asset.width,
        height: asset.height,
    }
}

use clipboard_rs::common::RustImage;

use clipboard_rs::{Clipboard, ClipboardContext, ContentFormat};
