use super::library::{SharedLibrary, run};
use tauri::State;

/// App preferences live beside the library in the settings table. They are not part of the
/// library, so they are not undoable and not backed up.
const KEY: &str = "settings";

#[tauri::command]
pub fn load_settings(state: State<'_, SharedLibrary>) -> Result<Option<String>, String> {
    run(&state, |library| library.setting(KEY))
}

#[tauri::command]
pub fn save_settings(state: State<'_, SharedLibrary>, json: String) -> Result<(), String> {
    run(&state, |library| library.put_setting(KEY, &json))
}
