use super::*;

#[tauri::command]
pub fn create_tag(state: State<'_, SharedLibrary>, name: String) -> Result<Applied, String> {
    run(&state, |library| library.create_tag(&name))
}

#[tauri::command]
pub fn rename_tag(
    state: State<'_, SharedLibrary>,
    tag: Id,
    name: String,
) -> Result<Applied, String> {
    run(&state, |library| library.rename_tag(tag, &name))
}

#[tauri::command]
pub fn delete_tag(state: State<'_, SharedLibrary>, tag: Id) -> Result<Applied, String> {
    run(&state, |library| library.delete_tag(tag))
}

/// Puts the tag with this name on the objects, creating it if there is none yet.
#[tauri::command]
pub fn add_tag(
    state: State<'_, SharedLibrary>,
    name: String,
    objects: Vec<Id>,
) -> Result<Applied, String> {
    run(&state, |library| library.tag_objects(&name, &objects))
}

#[tauri::command]
pub fn remove_tag(
    state: State<'_, SharedLibrary>,
    tag: Id,
    objects: Vec<Id>,
) -> Result<Applied, String> {
    run(&state, |library| library.untag_objects(tag, &objects))
}
