use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

/// Where the database and images are kept.
#[tauri::command]
pub fn data_folder(app: AppHandle) -> Result<String, String> {
    app.path()
        .app_data_dir()
        .map(|dir| dir.to_string_lossy().into_owned())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn open_data_folder(app: AppHandle) -> Result<(), String> {
    let dir = data_folder(app.clone())?;
    app.opener()
        .open_path(dir, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Whether the operating system's clock is set to 24 hours. None when it cannot tell,
/// and the webview's own locale is used instead.
#[tauri::command]
pub fn system_hour24() -> Option<bool> {
    read_hour24()
}

#[cfg(target_os = "windows")]
fn read_hour24() -> Option<bool> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let out = std::process::Command::new("reg")
        .args([
            "query",
            r"HKCU\Control Panel\International",
            "/v",
            "sShortTime",
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()?;
    let text = String::from_utf8_lossy(&out.stdout);
    // "HH:mm" is 24-hour; "h:mm tt" is 12-hour
    let value = text.split("REG_SZ").nth(1)?;
    Some(value.contains('H'))
}

#[cfg(target_os = "macos")]
fn read_hour24() -> Option<bool> {
    let out = std::process::Command::new("defaults")
        .args(["read", "-g", "AppleICUForce24HourTime"])
        .output()
        .ok()?;
    // Not set: the region decides, so leave it to the webview
    if !out.status.success() {
        return None;
    }
    Some(String::from_utf8_lossy(&out.stdout).trim() == "1")
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn read_hour24() -> Option<bool> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn returns_a_version() {
        assert!(!app_version().is_empty());
    }
}
