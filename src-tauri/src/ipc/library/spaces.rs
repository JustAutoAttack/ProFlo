use super::*;

#[tauri::command]
pub fn load_snapshot(state: State<'_, SharedLibrary>) -> Result<Snapshot, String> {
    run(&state, |library| library.snapshot())
}

#[tauri::command]
pub fn create_space(
    state: State<'_, SharedLibrary>,
    parent: Id,
    title: String,
    rect: Rect,
) -> Result<Applied, String> {
    run(&state, |library| library.create_space(parent, &title, rect))
}

#[tauri::command]
pub fn move_to_new_space(
    state: State<'_, SharedLibrary>,
    placements: Vec<Id>,
    title: String,
) -> Result<Applied, String> {
    run(&state, |library| {
        library.move_to_new_space(&placements, &title)
    })
}

#[tauri::command]
pub fn convert_to_space(state: State<'_, SharedLibrary>, placement: Id) -> Result<Applied, String> {
    run(&state, |library| library.convert_to_space(placement))
}

#[tauri::command]
pub fn dissolve_space(
    state: tauri::State<'_, SharedLibrary>,
    placement: crate::domain::model::Id,
) -> Result<crate::domain::edits::Applied, String> {
    run(&state, |library| library.dissolve_space(placement))
}

#[tauri::command]
pub fn create_content(
    state: State<'_, SharedLibrary>,
    parent: Id,
    kind: String,
    title: String,
    data: String,
    rect: Rect,
) -> Result<Applied, String> {
    let kind = match kind.as_str() {
        "text" => crate::domain::model::ObjectKind::Text,
        "drawing" => crate::domain::model::ObjectKind::Drawing,
        "shape" => crate::domain::model::ObjectKind::Shape,
        "comment" => crate::domain::model::ObjectKind::Comment,
        other => return Err(format!("unknown kind {other}")),
    };
    run(&state, |library| {
        library.create_content(parent, kind, &title, data, rect)
    })
}
