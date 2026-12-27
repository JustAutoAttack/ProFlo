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

/// Every imported item. Live files are looked at again, so an edited one reports its new size.
#[tauri::command]
pub async fn list_assets(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Vec<AssetInfo>, String> {
    let dir = assets_dir(&app)?;
    let assets = run(&state, |library| library.assets())?;
    let (assets, changed) = tauri::async_runtime::spawn_blocking(move || {
        let mut assets = assets;
        let mut changed = Vec::new();
        for asset in assets.iter_mut().filter(|asset| asset.live) {
            let path = Path::new(&asset.source_path);
            if let Some((width, height)) = crate::files::assets::dimensions(path)
                && (width, height) != (asset.width, asset.height)
            {
                asset.width = width;
                asset.height = height;
                changed.push(asset.clone());
            }
        }
        (assets, changed)
    })
    .await
    .map_err(|error| error.to_string())?;
    if !changed.is_empty() {
        run(&state, |library| {
            for asset in &changed {
                library.add_asset(asset)?;
            }
            Ok(())
        })?;
    }
    Ok(assets.into_iter().map(|a| info(&app, &dir, a)).collect())
}

/// A file from disk becomes live content. A dropped or pasted picture only exists as a
/// temporary file, so it has to be copied.
pub(crate) fn bring_in(from: &Path, dir: &Path) -> Result<Asset, String> {
    let dropped = is_staged(from);
    if !dropped && !from.starts_with(std::env::temp_dir()) {
        return crate::files::assets::link(from);
    }
    let result = crate::files::assets::import(from, dir).map(|mut asset| {
        asset.source_path = if dropped {
            "dropped file".to_string()
        } else {
            "pasted image".to_string()
        };
        asset
    });
    remove_staged(from);
    result
}

/// Async so the blocking dialog stays off the main thread.
#[tauri::command]
pub async fn pick_images(app: AppHandle) -> Result<Vec<String>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter(
            "Images and documents",
            &[
                "png", "jpg", "jpeg", "webp", "gif", "txt", "md", "markdown", "csv", "log", "json",
            ],
        )
        .blocking_pick_files();
    Ok(picked
        .unwrap_or_default()
        .into_iter()
        .filter_map(|file| file.into_path().ok())
        .map(|path| path.to_string_lossy().into_owned())
        .collect())
}

/// Imports the files, then places them in a block centered on `at`, as one undo step.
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
    // Reading files is slow, so it runs off the async threads, a few files at once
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
                            let result = bring_in(Path::new(path), &dir);
                            *slots[i].lock().unwrap() = Some(result);
                            let mut count = done.lock().unwrap();
                            *count += 1;
                            let _ = progress.send(Progress {
                                done: *count,
                                total,
                            });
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

    place(
        &app,
        &state,
        &dir,
        parent,
        imported,
        failed,
        &at,
        size,
        "Import images",
    )
}

/// Places imported assets in a block centered on `at`, as one undo step.
pub(crate) fn place(
    app: &AppHandle,
    state: &State<'_, SharedLibrary>,
    dir: &Path,
    parent: Id,
    imported: Vec<Asset>,
    failed: Vec<String>,
    at: &Point,
    size: f64,
    label: &str,
) -> Result<ImportResult, String> {
    // Importing the same file again gives back the record already held for it
    let imported = run(state, |library| {
        imported
            .into_iter()
            .map(|asset| library.adopt(asset))
            .collect::<Result<Vec<_>, _>>()
    })?;
    // Name the action after what is really coming in
    let documents = imported.iter().filter(|asset| asset.is_document()).count();
    let label = if documents == 0 {
        label.to_string()
    } else if documents == imported.len() {
        label.replace("images", "documents")
    } else {
        label.replace("images", "files")
    };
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
                kind: NewKind::for_asset(asset),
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
            library.create_tree(parent, &label, &nodes)
        })?)
    };
    let assets = imported.into_iter().map(|a| info(app, dir, a)).collect();
    Ok(ImportResult {
        applied,
        assets,
        failed,
    })
}

/// The words of a document in the library, for drawing it.
#[tauri::command]
pub async fn read_document(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    asset_id: String,
) -> Result<String, String> {
    use std::io::Read;
    let dir = assets_dir(&app)?;
    let asset = run(&state, |library| library.assets())?
        .into_iter()
        .find(|asset| asset.id == asset_id)
        .ok_or("that document is not in the library")?;
    let file = std::fs::File::open(asset.location(&dir)).map_err(|e| e.to_string())?;
    // A live file may have grown since it was imported
    let mut bytes = Vec::new();
    file.take(crate::files::assets::MAX_TEXT_BYTES)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// Adds picked images to the library without placing them.
#[tauri::command]
pub async fn add_library_images(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<ImportResult, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter(
            "Images and documents",
            &[
                "png", "jpg", "jpeg", "webp", "gif", "txt", "md", "markdown", "csv", "log", "json",
            ],
        )
        .blocking_pick_files()
        .unwrap_or_default();
    let dir = assets_dir(&app)?;
    let mut assets = Vec::new();
    let mut failed = Vec::new();
    for path in picked.into_iter().filter_map(|file| file.into_path().ok()) {
        match bring_in(&path, &dir) {
            Ok(found) => {
                let asset = run(&state, |library| library.adopt(found))?;
                assets.push(info(&app, &dir, asset));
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
