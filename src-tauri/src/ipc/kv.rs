use super::library::{SharedLibrary, run};
use tauri::State;

/// Interface state that should survive a restart (dock layout, brush, tree rows). Stored beside
/// the app settings: not part of the library, so not undoable. Full backups carry it.
const MAX_BYTES: usize = 1024 * 1024;

/// Only keys the interface owns: `ui.` then lowercase letters, digits, dot, dash or underscore.
fn valid(key: &str) -> bool {
    key.starts_with("ui.")
        && key.len() <= 64
        && key
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'.' | b'-' | b'_'))
}

#[tauri::command]
pub fn load_kv(state: State<'_, SharedLibrary>, key: String) -> Result<Option<String>, String> {
    if !valid(&key) {
        return Err("invalid key".to_string());
    }
    run(&state, |library| library.setting(&key))
}

#[tauri::command]
pub fn save_kv(
    state: State<'_, SharedLibrary>,
    key: String,
    value: String,
) -> Result<(), String> {
    if !valid(&key) {
        return Err("invalid key".to_string());
    }
    if value.len() > MAX_BYTES {
        return Err("the saved value is too large".to_string());
    }
    run(&state, |library| library.put_setting(&key, &value))
}
