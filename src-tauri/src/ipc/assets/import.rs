use super::*;

#[derive(Serialize)]
pub struct ImportResult {
    pub(crate) applied: Option<Applied>,
    pub(crate) assets: Vec<AssetInfo>,
    pub(crate) failed: Vec<String>,
}

/// Sent after each file, so the interface can show a progress bar.
#[derive(Serialize, Clone)]
pub struct Progress {
    pub(crate) done: usize,
    pub(crate) total: usize,
}

#[derive(Deserialize)]
pub struct Point {
    pub(crate) x: f64,
    pub(crate) y: f64,
}

#[tauri::command]
pub fn list_assets(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Vec<AssetInfo>, String> {
    let dir = assets_dir(&app)?;
    let assets = run(&state, |library| library.assets())?;
    Ok(assets.into_iter().map(|a| info(&dir, a)).collect())
}

/// Async so the blocking dialog stays off the main thread.
#[tauri::command]
pub async fn pick_images(app: AppHandle) -> Result<Vec<String>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "gif"])
        .blocking_pick_files();
    Ok(picked
        .unwrap_or_default()
        .into_iter()
        .filter_map(|file| file.into_path().ok())
        .map(|path| path.to_string_lossy().into_owned())
        .collect())
}

/// Copies the files in, then places them in a block centered on `at`, as one undo step.
/// `size` is the longest side of each image in the space's units.
#[tauri::command]
pub async fn import_images(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    parent: Id,
    paths: Vec<String>,
    at: Point,
    size: f64,
    progress: Channel<Progress>,
) -> Result<ImportResult, String> {
    let dir = assets_dir(&app)?;
    let total = paths.len();
    // Copying files is slow, so it runs off the async threads, a few files at once
    let (imported, failed) = {
        let dir = dir.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let workers = std::thread::available_parallelism()
                .map_or(1, |n| n.get())
                .min(4);
            let next = AtomicUsize::new(0);
            let done = Mutex::new(0usize);
            // One slot per path, so the images keep the order they were picked in
            let slots: Vec<Mutex<Option<Result<Asset, String>>>> =
                paths.iter().map(|_| Mutex::new(None)).collect();
            std::thread::scope(|scope| {
                for _ in 0..workers {
                    scope.spawn(|| {
                        loop {
                            let i = next.fetch_add(1, Ordering::Relaxed);
                            let Some(path) = paths.get(i) else { break };
                            let from = Path::new(path);
                            let mut result = crate::files::assets::import(from, &dir);
                            if is_staged(from) {
                                // A dropped file has no folder to point back to
                                if let Ok(asset) = result.as_mut() {
                                    asset.source_path = "dropped file".to_string();
                                }
                                remove_staged(from);
                            }
                            *slots[i].lock().unwrap() = Some(result);
                            let mut count = done.lock().unwrap();
                            *count += 1;
                            let _ = progress.send(Progress { done: *count, total });
                        }
                    });
                }
            });
            let mut imported = Vec::new();
            let mut failed = Vec::new();
            for slot in slots {
                match slot.into_inner().unwrap() {
                    Some(Ok(asset)) => imported.push(asset),
                    Some(Err(message)) => failed.push(message),
                    None => {}
                }
            }
            (imported, failed)
        })
        .await
        .map_err(|error| error.to_string())?
    };

    place(&state, &dir, parent, imported, failed, &at, size)
}

/// Places imported assets in a block centered on `at`, as one undo step.
pub(crate) fn place(
    state: &State<'_, SharedLibrary>,
    dir: &Path,
    parent: Id,
    imported: Vec<Asset>,
    failed: Vec<String>,
    at: &Point,
    size: f64,
) -> Result<ImportResult, String> {
    let columns = (imported.len() as f64).sqrt().ceil().max(1.0);
    let rows = (imported.len() as f64 / columns).ceil();
    let cell = size * 1.05;
    let nodes: Vec<NewNode> = imported
        .iter()
        .enumerate()
        .map(|(i, asset)| {
            let scale = size / f64::from(asset.width.max(asset.height));
            let width = f64::from(asset.width) * scale;
            let height = f64::from(asset.height) * scale;
            let column = i as f64 % columns;
            let row = (i as f64 / columns).floor();
            NewNode {
                title: asset.name.clone(),
                kind: NewKind::Image {
                    asset_id: asset.id.clone(),
                },
                rect: Rect {
                    x: at.x + (column - (columns - 1.0) / 2.0) * cell - width / 2.0,
                    y: at.y + (row - (rows - 1.0) / 2.0) * cell - height / 2.0,
                    width,
                    height,
                },
            }
        })
        .collect();

    let applied = if nodes.is_empty() {
        None
    } else {
        Some(run(state, |library| {
            for asset in &imported {
                library.add_asset(asset)?;
            }
            library.create_tree(parent, "Import images", &nodes)
        })?)
    };
    let assets = imported.into_iter().map(|a| info(dir, a)).collect();
    Ok(ImportResult {
        applied,
        assets,
        failed,
    })
}

/// Copies picked images into the library without placing them.
#[tauri::command]
pub async fn add_library_images(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<ImportResult, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "gif"])
        .blocking_pick_files()
        .unwrap_or_default();
    let dir = assets_dir(&app)?;
    let mut assets = Vec::new();
    let mut failed = Vec::new();
    for path in picked.into_iter().filter_map(|file| file.into_path().ok()) {
        match crate::files::assets::import(&path, &dir) {
            Ok(asset) => {
                run(&state, |library| {
                    library.add_asset(&asset)?;
                    Ok(())
                })?;
                assets.push(info(&dir, asset));
            }
            Err(message) => failed.push(message),
        }
    }
    Ok(ImportResult {
        applied: None,
        assets,
        failed,
    })
}
