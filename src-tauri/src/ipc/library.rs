use crate::edits::{Applied, EditError, Library, Snapshot};
use crate::model::{Id, NewNode, PlacementMove, PlacementRect, Rect};
use crate::storage::SqliteStorage;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

pub type SharedLibrary = Mutex<Library<SqliteStorage>>;

/// One object and its new title, as sent by the batch rename dialog.
#[derive(serde::Deserialize)]
pub struct ObjectTitle {
    pub object: Id,
    pub title: String,
}

pub(super) fn run<T>(
    library: &SharedLibrary,
    action: impl FnOnce(&mut Library<SqliteStorage>) -> Result<T, EditError>,
) -> Result<T, String> {
    let mut library = library
        .lock()
        .map_err(|_| "the library is unavailable".to_string())?;
    action(&mut library).map_err(|error| error.to_string())
}

/// Frees the files and database space that nothing uses any more.
pub(crate) fn reclaim(
    library: &mut Library<SqliteStorage>,
    dir: &std::path::Path,
) -> Result<(), EditError> {
    for asset in library.sweep_assets()? {
        crate::assets::remove(&asset, dir);
    }
    library.compact()
}

/// Runs a permanent delete, then frees its space. A failed cleanup is retried at next launch.
fn permanently(
    app: &AppHandle,
    state: &SharedLibrary,
    action: impl FnOnce(&mut Library<SqliteStorage>) -> Result<Applied, EditError>,
) -> Result<Applied, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join("assets");
    run(state, |library| {
        let applied = action(library)?;
        let _ = reclaim(library, &dir);
        Ok(applied)
    })
}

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
pub fn delete_placement(state: State<'_, SharedLibrary>, placement: Id) -> Result<Applied, String> {
    run(&state, |library| library.delete_placement(placement))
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
pub fn move_placements(
    state: State<'_, SharedLibrary>,
    moves: Vec<PlacementMove>,
) -> Result<Applied, String> {
    run(&state, |library| library.move_placements(&moves))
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
pub fn convert_to_space(state: State<'_, SharedLibrary>, placement: Id) -> Result<Applied, String> {
    run(&state, |library| library.convert_to_space(placement))
}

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

#[tauri::command]
pub fn delete_placements(
    state: tauri::State<'_, SharedLibrary>,
    placements: Vec<crate::model::Id>,
) -> Result<crate::edits::Applied, String> {
    run(&state, |library| library.delete_placements(&placements))
}

#[tauri::command]
pub fn dissolve_space(
    state: tauri::State<'_, SharedLibrary>,
    placement: crate::model::Id,
) -> Result<crate::edits::Applied, String> {
    run(&state, |library| library.dissolve_space(placement))
}

#[tauri::command]
pub fn set_placement_rotation(
    state: tauri::State<'_, SharedLibrary>,
    placement: crate::model::Id,
    degrees: f64,
) -> Result<crate::edits::Applied, String> {
    run(&state, |library| library.set_rotation(placement, degrees))
}

#[tauri::command]
pub fn set_placement_crop(
    state: tauri::State<'_, SharedLibrary>,
    placement: crate::model::Id,
    crop: Option<crate::model::Crop>,
) -> Result<crate::edits::Applied, String> {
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
        "text" => crate::model::ObjectKind::Text,
        "drawing" => crate::model::ObjectKind::Drawing,
        other => return Err(format!("unknown kind {other}")),
    };
    run(&state, |library| {
        library.create_content(parent, kind, &title, data, rect)
    })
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
        library.set_thumbnail(object, crate::model::ThumbSetting { mode, items })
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

#[tauri::command]
pub fn stack_placements(
    state: State<'_, SharedLibrary>,
    changes: Vec<PlacementRect>,
) -> Result<Applied, String> {
    run(&state, |library| library.pile_up(&changes))
}

#[tauri::command]
pub fn create_project(state: State<'_, SharedLibrary>, title: String) -> Result<Applied, String> {
    run(&state, |library| library.create_project(&title))
}

#[tauri::command]
pub fn delete_project(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    project: Id,
) -> Result<Applied, String> {
    permanently(&app, &state, |library| library.delete_project(project))
}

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
