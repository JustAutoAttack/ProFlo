use super::*;

#[tauri::command]
pub fn restore_from_trash(
    state: State<'_, SharedLibrary>,
    placements: Vec<Id>,
    space: Id,
) -> Result<Applied, String> {
    run(&state, |library| {
        library.restore_from_trash(&placements, space)
    })
}

#[tauri::command]
pub fn delete_forever(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    placements: Vec<Id>,
) -> Result<Applied, String> {
    permanently(&app, &state, |library| library.delete_forever(&placements))
}

#[tauri::command]
pub fn empty_trash(app: AppHandle, state: State<'_, SharedLibrary>) -> Result<Applied, String> {
    permanently(&app, &state, |library| library.empty_trash())
}
