//! Close to tray, the tray menu, quitting, and bringing the window forward.

use crate::app::autobackup;
use crate::app::updates::TrayUpdates;
use crate::ipc::backup::app_settings;
use crate::ipc::library::SharedLibrary;
use serde_json::Value;
use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

const TRAY_NOTICE_KEY: &str = "tray.notice";

/// Every open window's label, the main window first.
pub fn window_labels(app: &AppHandle) -> Vec<String> {
    let mut labels: Vec<String> = app.webview_windows().keys().cloned().collect();
    labels.sort_by(|a, b| (a != "main").cmp(&(b != "main")).then(a.cmp(b)));
    labels
}

pub fn emit_windows_except(app: &AppHandle, gone: Option<&str>) {
    let labels: Vec<String> = window_labels(app)
        .into_iter()
        .filter(|label| Some(label.as_str()) != gone)
        .collect();
    let _ = app.emit("windows-changed", labels);
}

/// The main window, or if it was closed, the first window that is left.
fn primary(app: &AppHandle) -> Option<tauri::WebviewWindow> {
    app.get_webview_window("main").or_else(|| {
        window_labels(app)
            .first()
            .and_then(|label| app.get_webview_window(label))
    })
}

pub fn open_window(app: &AppHandle) -> Result<String, String> {
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let label = format!("window-{stamp}");
    let mut builder =
        tauri::WebviewWindowBuilder::new(app, &label, tauri::WebviewUrl::App("index.html".into()))
            .title("ProFlo")
            .inner_size(1280.0, 800.0)
            .min_inner_size(800.0, 600.0)
            .disable_drag_drop_handler();
    #[cfg(target_os = "macos")]
    {
        builder = builder
            .decorations(true)
            .title_bar_style(tauri::TitleBarStyle::Overlay)
            .hidden_title(true);
    }
    #[cfg(not(target_os = "macos"))]
    {
        builder = builder.decorations(false);
    }
    builder.build().map_err(|error| error.to_string())?;
    emit_windows_except(app, None);
    Ok(label)
}

#[tauri::command]
pub async fn new_window(app: AppHandle) -> Result<String, String> {
    open_window(&app)
}

#[tauri::command]
pub fn list_windows(app: AppHandle) -> Vec<String> {
    window_labels(&app)
}

/// Brings a window forward and moves the pointer to its middle.
#[tauri::command]
pub fn focus_window(app: AppHandle, label: String) {
    if let Some(window) = app.get_webview_window(&label) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
        if let Ok(size) = window.inner_size() {
            let _ = window.set_cursor_position(tauri::PhysicalPosition::new(
                size.width as f64 / 2.0,
                size.height as f64 / 2.0,
            ));
        }
    }
}

/// A saved on/off preference, or `default` if it was never set.
pub fn flag(app: &AppHandle, key: &str, default: bool) -> bool {
    let state = app.state::<SharedLibrary>();
    let Ok(library) = state.lock() else {
        return default;
    };

    app_settings(&library)
        .get(key)
        .and_then(Value::as_bool)
        .unwrap_or(default)
}

pub fn close_to_tray(app: &AppHandle) -> bool {
    // Off on Linux: some desktops show no tray icon to bring the window back
    flag(app, "closeToTray", !cfg!(target_os = "linux"))
}

pub fn show_main(app: &AppHandle) {
    if let Some(window) = primary(app) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn hide_main(app: &AppHandle) {
    if let Some(window) = primary(app) {
        let _ = window.hide();
    }
}

/// Quits for real. A backup that is running is waited for, and one that is due is made first.
pub fn quit(app: AppHandle) {
    std::thread::spawn(move || {
        autobackup::backup_before_quit(&app);
        app.exit(0);
    });
}

fn note_first_hide(app: &AppHandle) {
    let state = app.state::<SharedLibrary>();
    if let Ok(mut library) = state.lock()
        && library.setting(TRAY_NOTICE_KEY).ok().flatten().is_none()
    {
        let _ = library.put_setting(TRAY_NOTICE_KEY, "pending");
    };
}

/// True once, the first time the window comes back after being hidden to the tray.
pub fn take_tray_notice(app: &AppHandle) -> bool {
    let state = app.state::<SharedLibrary>();
    let Ok(mut library) = state.lock() else {
        return false;
    };
    let pending = library.setting(TRAY_NOTICE_KEY).ok().flatten().as_deref() == Some("pending");
    if pending {
        let _ = library.put_setting(TRAY_NOTICE_KEY, "shown");
    }
    pending
}

/// Window close: hide to the tray if that is on, otherwise back up first if one is due.
pub fn on_close(window: &tauri::Window, api: &tauri::CloseRequestApi) {
    let app = window.app_handle().clone();
    let others: Vec<String> = window_labels(&app)
        .into_iter()
        .filter(|label| label != window.label())
        .collect();
    if !others.is_empty() {
        if window.label() == "main" && flag(&app, "closeWindowsTogether", false) {
            for label in &others {
                if let Some(other) = app.get_webview_window(label) {
                    let _ = other.destroy();
                }
            }
        } else {
            // Other windows remain: this one just closes
            return;
        }
    }
    if close_to_tray(&app) {
        api.prevent_close();
        let _ = window.hide();
        note_first_hide(&app);
        return;
    }
    if autobackup::due_now(&app) {
        api.prevent_close();
        std::thread::spawn(move || {
            autobackup::backup_before_quit(&app);
            app.exit(0);
        });
    }
}

fn back_up_from_tray(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        let _running = autobackup::running();
        match crate::vault::run::backup(&app, crate::vault::Kind::Manual) {
            Ok(_) => {
                let _ = app.emit("backup-done", ());
            }
            Err(message) => {
                let _ = app.emit("backup-error", format!("Auto-save failed: {message}"));
            }
        }
    });
}

pub fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItemBuilder::with_id("open", "Open ProFlo").build(app)?;
    let new_win = MenuItemBuilder::with_id("new_window", "New window").build(app)?;
    let backup = MenuItemBuilder::with_id("backup", "Save now").build(app)?;
    let updates = MenuItemBuilder::with_id("updates", "Check for updates").build(app)?;
    let quit_item = MenuItemBuilder::with_id("quit", "Quit ProFlo").build(app)?;
    let menu = MenuBuilder::new(app)
        .items(&[&open, &new_win, &backup, &updates, &quit_item])
        .build()?;
    app.manage(TrayUpdates(updates));

    let mut builder = TrayIconBuilder::with_id("main")
        .tooltip("ProFlo")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_main(app),
            "new_window" => {
                let app = app.clone();
                std::thread::spawn(move || {
                    let _ = open_window(&app);
                });
            }
            "backup" => back_up_from_tray(app),
            "updates" => {
                show_main(app);
                let _ = app.emit("tray-check-updates", ());
            }
            "quit" => quit(app.clone()),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}
