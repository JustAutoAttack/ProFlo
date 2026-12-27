use super::*;

#[tauri::command]
pub fn create_project(state: State<'_, SharedLibrary>, title: String) -> Result<Applied, String> {
    run(&state, |library| library.create_project(&title))
}

#[tauri::command]
pub fn convert_to_project(
    state: State<'_, SharedLibrary>,
    placement: Id,
) -> Result<Applied, String> {
    run(&state, |library| library.convert_to_project(placement))
}

#[tauri::command]
pub fn delete_project(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    project: Id,
) -> Result<Applied, String> {
    permanently(&app, &state, |library| library.delete_project(project))
}
