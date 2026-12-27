use super::*;

/// Erases the library and returns the app to first run. A safety copy is saved first, and
/// nothing changes if that fails. Machine-local settings stay, except that setup runs again.
#[tauri::command]
pub async fn reset_all_data(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Snapshot, String> {
    let _running = autobackup::running();
    let dir = assets_dir(&app)?;
    let mut library = state.lock().map_err(lock_error)?;

    let gathered = gather(&library)?;
    save_safety_copy(&app, &library, crate::vault::Kind::BeforeReset)?;

    // Everything that belongs to this computer stays. Only setup runs again.
    let mut kept = app_settings(&library);
    kept.insert("setupDone".to_string(), Value::Bool(false));

    // Interface state (saved layouts, collapsed docks, tool, tree rows) lives under `ui.`.
    // An empty value is read by the interface as "nothing saved".
    let mut stored: Vec<(String, String)> = library
        .settings_with_prefix("ui.")
        .map_err(err)?
        .into_iter()
        .map(|(key, _)| (key, String::new()))
        .collect();
    stored.push((LOCAL_KEY.to_string(), Value::Object(kept).to_string()));
    // The portable preferences go with the library
    stored.push((PORTABLE_KEY.to_string(), String::new()));

    let snapshot = library
        .restore_all(
            vec![Object::new(
                crate::domain::model::ROOT_ID,
                ObjectKind::Space,
                "Home",
            )],
            Vec::new(),
            Vec::new(),
            Vec::new(),
            Vec::new(),
            stored,
        )
        .map_err(err)?;

    // The replacement keeps image records, and nothing uses them now. Drop them, then delete
    // their files and previews, so auto-backup never looks for an image that is gone.
    let swept = library.sweep_assets().map_err(err)?;
    for asset in gathered.data.assets.iter().chain(swept.iter()) {
        crate::files::assets::remove(asset, &dir);
    }
    let leftover = library.assets().map_err(err)?.len();
    if leftover > 0 {
        return Err(format!(
            "the library was reset, but {leftover} image records could not be cleared; restart ProFlo and reset again"
        ));
    }
    Ok(snapshot)
}

/// Imported files that nothing uses: no object, cover or thumbnail, and nothing in the Trash.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UnusedContent {
    pub files: u64,
    pub bytes: u64,
}

#[tauri::command]
pub fn unused_content(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<UnusedContent, String> {
    let dir = assets_dir(&app)?;
    let (snapshot, assets) = {
        let library = state.lock().map_err(lock_error)?;
        (
            library.snapshot().map_err(err)?,
            library.assets().map_err(err)?,
        )
    };
    let mut used = std::collections::HashSet::new();
    for object in snapshot.objects {
        if let ObjectKind::Image { asset_id } | ObjectKind::Document { asset_id } = &object.kind {
            used.insert(asset_id.clone());
        }
        if let Some(cover) = object.cover {
            used.insert(cover);
        }
        used.extend(object.thumb_items);
    }
    let mut unused = UnusedContent { files: 0, bytes: 0 };
    for asset in assets.iter().filter(|asset| !used.contains(&asset.id)) {
        unused.files += 1;
        unused.bytes += fs::metadata(dir.join(&asset.file))
            .map(|meta| meta.len())
            .unwrap_or(0);
    }
    Ok(unused)
}

/// Deletes every imported file and every image object that uses one, with their placements.
/// Projects, spaces, text, drawings and tags stay. A safety copy is saved first, and nothing
/// changes if that fails.
#[tauri::command]
pub async fn delete_all_content(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Snapshot, String> {
    let _running = autobackup::running();
    let dir = assets_dir(&app)?;
    let mut library = state.lock().map_err(lock_error)?;

    let gathered = gather(&library)?;
    save_safety_copy(&app, &library, crate::vault::Kind::BeforeReset)?;

    let snapshot = library.snapshot().map_err(err)?;
    let images: std::collections::HashSet<Id> = snapshot
        .objects
        .iter()
        .filter(|object| {
            matches!(
                object.kind,
                ObjectKind::Image { .. } | ObjectKind::Document { .. }
            )
        })
        .map(|object| object.id)
        .collect();
    let objects: Vec<Object> = snapshot
        .objects
        .into_iter()
        .filter(|object| !images.contains(&object.id))
        .map(|mut object| {
            object.cover = None;
            object.thumb_items = Default::default();
            object
        })
        .collect();
    let placements = snapshot
        .placements
        .into_iter()
        .filter(|placement| !images.contains(&placement.object))
        .collect();
    let restored = library
        .restore_all(
            objects,
            placements,
            snapshot.tags,
            snapshot.tag_links,
            Vec::new(),
            Vec::new(),
        )
        .map_err(err)?;

    // The replacement keeps image records, and nothing uses them now. Drop them, then delete
    // their files and previews.
    let swept = library.sweep_assets().map_err(err)?;
    for asset in gathered.data.assets.iter().chain(swept.iter()) {
        crate::files::assets::remove(asset, &dir);
    }
    let leftover = library.assets().map_err(err)?.len();
    if leftover > 0 {
        return Err(format!(
            "the content was deleted, but {leftover} image records could not be cleared; restart ProFlo and try again"
        ));
    }
    let _ = library.compact();
    Ok(restored)
}

// ---- The backup manager: what its dialog lists and does ---------------------------------

/// A safety copy of the current library, written into the Vault before anything is replaced.
/// The caller holds the library lock. Nothing is changed if this fails.
pub(crate) fn save_safety_copy(
    app: &AppHandle,
    library: &Lib,
    kind: crate::vault::Kind,
) -> Result<(), String> {
    crate::vault::run::safety_copy(app, library, kind)
        .map(|_| ())
        .map_err(|error| {
            format!("could not save a safety copy first, so nothing was changed: {error}")
        })
}
