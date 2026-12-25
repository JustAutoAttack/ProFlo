use crate::domain::edits::{Applied, EditError, Library, Snapshot};
use crate::domain::model::{Id, NewNode, PlacementMove, PlacementRect, Rect};
use crate::storage::SqliteStorage;
use std::sync::Mutex;
use tauri::{AppHandle, State};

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

/// Deletes content that nothing uses, with ProFlo's own files for it. Only for when the
/// person asks: content that is not placed yet stays in the Content panel.
pub(crate) fn reclaim(
    library: &mut Library<SqliteStorage>,
    dir: &std::path::Path,
) -> Result<(), EditError> {
    for asset in library.sweep_assets()? {
        crate::files::assets::remove(&asset, dir);
    }
    library.compact()
}

/// After a restore: drops the content the restored library does not list.
pub(crate) fn keep_only(
    library: &mut Library<SqliteStorage>,
    dir: &std::path::Path,
    listed: &std::collections::HashSet<String>,
) -> Result<(), EditError> {
    for asset in library.drop_assets_except(listed)? {
        crate::files::assets::remove(&asset, dir);
    }
    library.compact()
}

/// Runs a permanent delete, then frees its space in the database. Imported content stays.
fn permanently(
    _app: &AppHandle,
    state: &SharedLibrary,
    action: impl FnOnce(&mut Library<SqliteStorage>) -> Result<Applied, EditError>,
) -> Result<Applied, String> {
    run(state, |library| {
        let applied = action(library)?;
        let _ = library.compact();
        Ok(applied)
    })
}
