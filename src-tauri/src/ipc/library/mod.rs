use crate::domain::edits::{Applied, EditError, Library, Snapshot};
use crate::domain::model::{Id, NewNode, PlacementMove, PlacementRect, Rect};
use crate::storage::SqliteStorage;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

pub mod history;
pub mod objects;
pub mod placements;
pub mod projects;
pub mod spaces;
pub mod tags;
pub mod trash;


pub type SharedLibrary = Mutex<Library<SqliteStorage>>;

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
        crate::files::assets::remove(&asset, dir);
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
