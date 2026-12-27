use super::*;

/// One object and its new title, as sent by the batch rename dialog.
#[derive(serde::Deserialize)]
pub struct ObjectTitle {
    pub object: Id,
    pub title: String,
}

#[tauri::command]
pub fn create_image(
    state: State<'_, SharedLibrary>,
    parent: Id,
    title: String,
    asset_id: String,
    rect: Rect,
) -> Result<Applied, String> {
    run(&state, |library| {
        library.create_image(parent, &title, &asset_id, rect)
    })
}

#[tauri::command]
pub fn replace_image(
    state: State<'_, SharedLibrary>,
    object: Id,
    asset_id: String,
) -> Result<Applied, String> {
    run(&state, |library| library.replace_image(object, &asset_id))
}

#[tauri::command]
pub fn rename_object(
    state: State<'_, SharedLibrary>,
    object: Id,
    title: String,
) -> Result<Applied, String> {
    run(&state, |library| library.rename(object, &title))
}

/// Renames several objects as a single edit, so one undo reverts all of them.
#[tauri::command]
pub fn rename_objects(
    state: State<'_, SharedLibrary>,
    items: Vec<ObjectTitle>,
) -> Result<Applied, String> {
    let renames: Vec<(Id, String)> = items
        .into_iter()
        .map(|item| (item.object, item.title))
        .collect();
    run(&state, |library| library.rename_many(&renames))
}

/// Sets a space's canvas color as a hex code, or clears it with null.
#[tauri::command]
pub fn set_object_background(
    state: State<'_, SharedLibrary>,
    object: Id,
    color: Option<String>,
) -> Result<Applied, String> {
    run(&state, |library| {
        library.set_background(object, color.as_deref())
    })
}

/// Sets a space's border color as a hex code, or clears it with null.
#[tauri::command]
pub fn set_object_border(
    state: State<'_, SharedLibrary>,
    object: Id,
    color: Option<String>,
) -> Result<Applied, String> {
    run(&state, |library| {
        library.set_border(object, color.as_deref())
    })
}

/// Sets a space's grid line color as a hex code, or clears it with null.
#[tauri::command]
pub fn set_object_grid(
    state: State<'_, SharedLibrary>,
    object: Id,
    color: Option<String>,
) -> Result<Applied, String> {
    run(&state, |library| library.set_grid(object, color.as_deref()))
}

#[tauri::command]
pub fn set_object_data(
    state: State<'_, SharedLibrary>,
    object: Id,
    data: String,
) -> Result<Applied, String> {
    run(&state, |library| library.set_data(object, data))
}

/// Sets how a space's thumbnail is made: "auto", "images" or "preserve".
#[tauri::command]
pub fn set_thumbnail(
    state: State<'_, SharedLibrary>,
    object: Id,
    mode: String,
    items: Vec<String>,
) -> Result<Applied, String> {
    run(&state, |library| {
        library.set_thumbnail(object, crate::domain::model::ThumbSetting { mode, items })
    })
}

/// Leaves a space's contents out of the tree, or puts them back.
#[tauri::command]
pub fn set_hide_in_tree(
    state: State<'_, SharedLibrary>,
    object: Id,
    hide: bool,
) -> Result<Applied, String> {
    run(&state, |library| library.set_hide_in_tree(object, hide))
}
