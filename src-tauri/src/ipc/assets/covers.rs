use super::*;

#[tauri::command]
pub fn set_cover(
    state: State<'_, SharedLibrary>,
    object: Id,
    asset_id: String,
) -> Result<Applied, String> {
    run(&state, |library| library.set_cover(object, Some(asset_id)))
}

#[tauri::command]
pub fn clear_cover(state: State<'_, SharedLibrary>, object: Id) -> Result<Applied, String> {
    run(&state, |library| library.set_cover(object, None))
}

/// Makes (or finds) a smaller copy of an image and returns its path.
#[tauri::command]
pub async fn image_variant(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    asset_id: String,
    width: u32,
) -> Result<String, String> {
    let dir = assets_dir(&app)?;
    let asset = run(&state, |library| library.assets())?
        .into_iter()
        .find(|asset| asset.id == asset_id)
        .ok_or_else(|| "that image is not in the library".to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        crate::files::assets::variant(&asset, &dir, width)
            .map(|path| path.to_string_lossy().into_owned())
    })
    .await
    .map_err(|error| error.to_string())?
}
