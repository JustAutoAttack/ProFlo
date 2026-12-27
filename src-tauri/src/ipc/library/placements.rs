use super::*;

#[tauri::command]
pub fn delete_placement(state: State<'_, SharedLibrary>, placement: Id) -> Result<Applied, String> {
    run(&state, |library| library.delete_placement(placement))
}

#[tauri::command]
pub fn move_placements(
    state: State<'_, SharedLibrary>,
    moves: Vec<PlacementMove>,
) -> Result<Applied, String> {
    run(&state, |library| library.move_placements(&moves))
}

#[tauri::command]
pub fn reorder_placements(
    state: State<'_, SharedLibrary>,
    moves: Vec<PlacementMove>,
    above: Option<Id>,
) -> Result<Applied, String> {
    run(&state, |library| library.reorder_placements(&moves, above))
}

#[tauri::command]
pub fn group_placements(
    state: State<'_, SharedLibrary>,
    placements: Vec<Id>,
) -> Result<Applied, String> {
    run(&state, |library| library.group(&placements))
}

#[tauri::command]
pub fn ungroup_placements(
    state: State<'_, SharedLibrary>,
    placements: Vec<Id>,
) -> Result<Applied, String> {
    run(&state, |library| library.ungroup(&placements))
}

#[tauri::command]
pub fn set_placement_rect(
    state: State<'_, SharedLibrary>,
    placement: Id,
    rect: Rect,
) -> Result<Applied, String> {
    run(&state, |library| library.set_rect(placement, rect))
}

#[tauri::command]
pub fn set_placement_rects(
    state: State<'_, SharedLibrary>,
    changes: Vec<PlacementRect>,
) -> Result<Applied, String> {
    run(&state, |library| library.set_rects(&changes))
}

#[tauri::command]
pub fn restack_placements(
    state: State<'_, SharedLibrary>,
    placements: Vec<Id>,
    to_front: bool,
) -> Result<Applied, String> {
    run(&state, |library| library.restack(&placements, to_front))
}

#[tauri::command]
pub fn delete_placements(
    state: tauri::State<'_, SharedLibrary>,
    placements: Vec<crate::domain::model::Id>,
) -> Result<crate::domain::edits::Applied, String> {
    run(&state, |library| library.delete_placements(&placements))
}

#[derive(serde::Deserialize)]
pub struct Settled {
    placement: Id,
    rect: Rect,
    rotation: f64,
}

#[tauri::command]
pub fn settle_placements(
    state: State<'_, SharedLibrary>,
    changes: Vec<Settled>,
) -> Result<Applied, String> {
    let changes: Vec<_> = changes
        .iter()
        .map(|c| (c.placement, c.rect, c.rotation))
        .collect();
    run(&state, |library| library.settle(&changes))
}

#[tauri::command]
pub fn set_placement_rotation(
    state: tauri::State<'_, SharedLibrary>,
    placement: crate::domain::model::Id,
    degrees: f64,
) -> Result<crate::domain::edits::Applied, String> {
    run(&state, |library| library.set_rotation(placement, degrees))
}

#[tauri::command]
pub fn set_placement_crop(
    state: tauri::State<'_, SharedLibrary>,
    placement: crate::domain::model::Id,
    crop: Option<crate::domain::model::Crop>,
) -> Result<crate::domain::edits::Applied, String> {
    run(&state, |library| library.set_crop(placement, crop))
}

#[tauri::command]
pub fn copy_placements(
    state: State<'_, SharedLibrary>,
    copies: Vec<PlacementMove>,
) -> Result<Applied, String> {
    run(&state, |library| library.copy_placements(&copies))
}

#[tauri::command]
pub fn link_placements(
    state: State<'_, SharedLibrary>,
    links: Vec<PlacementMove>,
) -> Result<Applied, String> {
    run(&state, |library| library.link_placements(&links))
}

#[tauri::command]
pub fn stack_placements(
    state: State<'_, SharedLibrary>,
    changes: Vec<PlacementRect>,
) -> Result<Applied, String> {
    run(&state, |library| library.pile_up(&changes))
}

#[tauri::command]
pub fn make_original(
    state: State<'_, SharedLibrary>,
    placements: Vec<Id>,
) -> Result<Applied, String> {
    run(&state, |library| library.make_original(&placements))
}
