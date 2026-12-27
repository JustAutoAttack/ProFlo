//! The bridge to the interface. The report that is sent is the one that was last previewed.

use super::{AREAS, Area, Diagnostics, Draft, MAX_ERRORS, Report, build};
use crate::app::diagnostics;
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State, WebviewWindow};
use tauri_plugin_opener::OpenerExt;

/// The last previewed report of each window.
#[derive(Default)]
pub struct Previewed(Mutex<HashMap<String, Report>>);

/// The checkboxes the dialog offers.
#[tauri::command]
pub fn list_feedback_areas() -> &'static [Area] {
    AREAS
}

/// Builds the report and remembers it for `send_feedback`.
#[tauri::command]
pub fn preview_feedback(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, Previewed>,
    draft: Draft,
) -> Result<Report, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    let details = Diagnostics {
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        recent_errors: diagnostics::recent_errors(&diagnostics::logs_dir(&dir), MAX_ERRORS),
    };
    let date = chrono::Local::now().format("%Y-%m-%d").to_string();
    let mut previewed = state.0.lock().map_err(|error| error.to_string())?;
    // A draft that no longer builds must not leave an older report ready to send
    previewed.remove(window.label());
    let report = build(&draft, &details, &date)?;
    previewed.insert(window.label().to_string(), report.clone());
    Ok(report)
}

/// Opens the previewed report in the person's email app. They still press send there.
#[tauri::command]
pub fn send_feedback(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, Previewed>,
) -> Result<(), String> {
    let url = state
        .0
        .lock()
        .map_err(|error| error.to_string())?
        .get(window.label())
        .map(|report| report.url.clone())
        .ok_or("Preview the report first.")?;
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|_| "Couldn’t open an email app. Use Copy report instead.".to_string())
}
