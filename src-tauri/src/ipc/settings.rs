use super::library::{SharedLibrary, run};
use serde::Serialize;
use tauri::State;

/// App preferences live beside the library in the settings table, in two parts. They are not
/// part of the library, so they are not undoable.
///
/// `settings.portable` travels in backups. Rust never reads it: it only copies it into and
/// out of backups. `settings.local` belongs to this computer and is the only one Rust reads.
pub(crate) const PORTABLE_KEY: &str = "settings.portable";
pub(crate) const LOCAL_KEY: &str = "settings.local";
/// The single row older builds used. Only read, once, so the interface can copy it into the
/// two parts above.
const LEGACY_KEY: &str = "settings";

/// Both halves as saved, or nothing for a half never saved.
#[derive(Debug, Serialize)]
pub struct SavedSettings {
    portable: Option<String>,
    local: Option<String>,
    legacy: Option<String>,
}

#[tauri::command]
pub fn load_settings(state: State<'_, SharedLibrary>) -> Result<SavedSettings, String> {
    let mut portable = run(&state, |library| library.setting(PORTABLE_KEY))?;
    let mut local = run(&state, |library| library.setting(LOCAL_KEY))?;
    let legacy = run(&state, |library| library.setting(LEGACY_KEY))?;
    // One time: an old build kept everything in one row. When neither new half exists yet,
    // copy that row into both. Each half is rewritten with only its own keys on the next save.
    // The old row is left where it is.
    if portable.is_none() && local.is_none() {
        if let Some(old) = &legacy {
            run(&state, |library| library.put_setting(PORTABLE_KEY, old))?;
            run(&state, |library| library.put_setting(LOCAL_KEY, old))?;
            portable = Some(old.clone());
            local = Some(old.clone());
        }
    }
    Ok(SavedSettings {
        portable,
        local,
        legacy,
    })
}

#[tauri::command]
pub fn save_settings(
    state: State<'_, SharedLibrary>,
    portable: String,
    local: String,
) -> Result<(), String> {
    run(&state, |library| library.put_setting(PORTABLE_KEY, &portable))?;
    run(&state, |library| library.put_setting(LOCAL_KEY, &local))
}
