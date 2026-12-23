use super::*;

#[tauri::command]
pub fn undo(state: State<'_, SharedLibrary>) -> Result<Option<Applied>, String> {
    run(&state, |library| library.undo())
}

#[tauri::command]
pub fn redo(state: State<'_, SharedLibrary>) -> Result<Option<Applied>, String> {
    run(&state, |library| library.redo())
}

/// Fills the library with the sample tree the first time it is called on a new library,
/// then returns the whole library either way. Later calls only return the library.
#[tauri::command]
pub fn seed_sample(
    state: State<'_, SharedLibrary>,
    nodes: Vec<NewNode>,
) -> Result<Snapshot, String> {
    run(&state, |library| {
        library.seed(&nodes)?;
        library.snapshot()
    })
}
