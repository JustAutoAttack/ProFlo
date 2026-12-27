use crate::app::diagnostics::{self, Unclean};
use crate::app::lifecycle;
use std::fmt::Display;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_opener::OpenerExt;

const MAX_MESSAGE: usize = 4000;

fn err<E: Display>(error: E) -> String {
    error.to_string()
}

/// An error from the interface, written to the log.
#[tauri::command]
pub fn log_ui_error(message: String) {
    let short: String = message.chars().take(MAX_MESSAGE).collect();
    diagnostics::log("ERROR", &format!("ui: {short}"));
}

/// True once if the last run did not exit cleanly.
#[tauri::command]
pub fn take_unclean_exit(state: State<'_, Unclean>) -> bool {
    match state.0.lock() {
        Ok(mut flag) => std::mem::replace(&mut *flag, false),
        Err(_) => false,
    }
}

#[tauri::command]
pub fn take_tray_notice(app: AppHandle) -> bool {
    lifecycle::take_tray_notice(&app)
}

#[tauri::command]
pub fn open_logs_folder(app: AppHandle) -> Result<(), String> {
    let dir = diagnostics::logs_dir(&app.path().app_data_dir().map_err(err)?);
    std::fs::create_dir_all(&dir).map_err(err)?;
    app.opener()
        .open_path(dir.to_string_lossy().into_owned(), None::<&str>)
        .map_err(err)
}

#[tauri::command]
pub fn diagnostics_summary(app: AppHandle) -> Result<String, String> {
    let dir = diagnostics::logs_dir(&app.path().app_data_dir().map_err(err)?);
    let flags = [
        ("closeToTray", lifecycle::close_to_tray(&app)),
        ("runOnStartup", lifecycle::flag(&app, "runOnStartup", false)),
        ("autoBackup", lifecycle::flag(&app, "autoBackup", true)),
        (
            "checkForUpdates",
            lifecycle::flag(&app, "checkForUpdates", true),
        ),
        (
            "updateNotifications",
            lifecycle::flag(&app, "updateNotifications", true),
        ),
    ];
    Ok(diagnostics::summary(
        env!("CARGO_PKG_VERSION"),
        &flags,
        &diagnostics::recent_errors(&dir, 20),
    ))
}

#[tauri::command]
pub fn set_run_on_startup(app: AppHandle, enabled: bool) -> Result<(), String> {
    let launcher = app.autolaunch();
    if enabled {
        launcher.enable().map_err(err)
    } else {
        launcher.disable().map_err(err)
    }
}

/// Called just before an update is installed. The Windows installer can end the process
/// without a normal exit, so the clean-exit marker is cleared here. Otherwise the next launch
/// would report a crash that did not happen.
#[tauri::command]
pub fn prepare_update_restart(app: AppHandle) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(err)?;
    diagnostics::log("INFO", "restarting to apply an update");
    diagnostics::mark_clean_exit(&dir);
    Ok(())
}
