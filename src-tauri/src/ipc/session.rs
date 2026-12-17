use crate::ipc::library::SharedLibrary;
use tauri::{State, Window};

/// Where the interface keeps what it needs to pick up where it left off. Rust stores it as
/// opaque text: the interface owns the format. Each extra window keeps its own.
const KEY: &str = "session";
/// A guard against a runaway write. The real thing is well under a kilobyte.
const MAX_BYTES: usize = 64 * 1024;

fn unavailable<T>(_: T) -> String {
    "the library is unavailable".to_string()
}

fn key_for(window: &Window) -> String {
    let label = window.label();
    if label == "main" {
        KEY.to_string()
    } else {
        format!("{KEY}.{label}")
    }
}

#[tauri::command]
pub fn load_session(
    window: Window,
    state: State<'_, SharedLibrary>,
) -> Result<Option<String>, String> {
    let library = state.lock().map_err(unavailable)?;
    library
        .setting(&key_for(&window))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn save_session(
    window: Window,
    state: State<'_, SharedLibrary>,
    session: String,
) -> Result<(), String> {
    if session.len() > MAX_BYTES {
        return Err("the saved session is too large".to_string());
    }
    let mut library = state.lock().map_err(unavailable)?;
    library
        .put_setting(&key_for(&window), &session)
        .map_err(|error| error.to_string())
}
