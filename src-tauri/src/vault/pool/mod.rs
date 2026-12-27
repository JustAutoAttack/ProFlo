//! The shared image pool: `pool/<first2hex>/<sha256>.<ext>`. An image is copied in once, the
//! first time a snapshot references it. A pool file is deleted only when no readable snapshot
//! references it, and never while any snapshot is unreadable.
//!
//! Callers must have checked the folder's marker first: nothing here creates the folder's
//! parents on purpose, but `add` does create the pool and its shards, so a missing mount
//! point would otherwise be written to the internal disk.

use crate::domain::model::Asset;
use crate::files::archive::{is_safe, sha256_hex};
use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};

const EXTENSIONS: [&str; 10] = [
    "png", "jpg", "webp", "gif", "txt", "md", "markdown", "csv", "log", "json",
];

/// A recognized file in the pool.
#[derive(Debug, Clone, PartialEq)]
pub struct PoolFile {
    pub id: String,
    pub path: PathBuf,
    pub bytes: u64,
}

/// Where an image lives in the pool. Refuses anything that is not exactly a hash and a known
/// type, so a hostile snapshot cannot point outside the pool.
pub fn path_for(pool: &Path, asset: &Asset) -> Result<PathBuf, String> {
    if !is_safe(asset) {
        return Err(format!("bad image entry: {}", asset.name));
    }
    Ok(pool.join(&asset.id[..2]).join(&asset.file))
}

/// The images that are not in the pool yet.
pub fn missing<'a>(pool: &Path, assets: &'a [Asset]) -> Vec<&'a Asset> {
    assets
        .iter()
        .filter(|asset| !asset.live)
        .filter(|asset| {
            path_for(pool, asset)
                .map(|path| !path.is_file())
                .unwrap_or(true)
        })
        .collect()
}

/// Copies one image into the pool if it is not there. The library's copy is hashed first, so
/// a damaged library file is never preserved as if it were good. Written as `.part`, flushed,
/// then renamed. Returns the bytes added: 0 if it was already there.
pub fn add(pool: &Path, assets_dir: &Path, asset: &Asset) -> Result<u64, String> {
    let target = path_for(pool, asset)?;
    if target.is_file() {
        return Ok(0);
    }
    let bytes = fs::read(assets_dir.join(&asset.file))
        .map_err(|error| format!("could not read image {}: {error}", asset.name))?;
    if sha256_hex(&bytes) != asset.id {
        return Err(format!("image {} is damaged in the library", asset.name));
    }
    let shard = target
        .parent()
        .ok_or_else(|| "bad pool path".to_string())?
        .to_path_buf();
    fs::create_dir_all(&shard)
        .map_err(|error| format!("could not use the backup pool: {error}"))?;
    let partial = shard.join(format!("{}.part", asset.file));
    let written = (|| -> std::io::Result<()> {
        let mut file = File::create(&partial)?;
        file.write_all(&bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&partial, &target)
    })();
    if let Err(error) = written {
        let _ = fs::remove_file(&partial);
        return Err(format!(
            "could not copy image {} to the pool: {error}",
            asset.name
        ));
    }
    Ok(bytes.len() as u64)
}

/// Adds every image that is not in the pool yet. `progress(done, total)` is called after each
/// one. Returns the bytes added.
pub fn add_missing(
    pool: &Path,
    assets_dir: &Path,
    assets: &[Asset],
    progress: &mut dyn FnMut(usize, usize),
) -> Result<u64, String> {
    let todo = missing(pool, assets);
    let total = todo.len();
    let mut added = 0;
    for (index, asset) in todo.into_iter().enumerate() {
        added += add(pool, assets_dir, asset)?;
        progress(index + 1, total);
    }
    Ok(added)
}

/// Checks that every image is in the pool. With `hash`, each file is read and compared with
/// the hash in its name, which catches a changed or cut-off file. Changes nothing.
pub fn check(pool: &Path, assets: &[Asset], hash: bool) -> Result<(), String> {
    for asset in assets.iter().filter(|asset| !asset.live) {
        let path = path_for(pool, asset)?;
        if !path.is_file() {
            return Err(format!("the pool is missing image {}", asset.name));
        }
        if hash {
            let bytes = fs::read(&path)
                .map_err(|_| format!("image {} in the pool is damaged", asset.name))?;
            if sha256_hex(&bytes) != asset.id {
                return Err(format!("image {} in the pool is damaged", asset.name));
            }
        }
    }
    Ok(())
}

/// The id a pool file name stands for: exactly 64 lower-case hex digits and a known type.
pub fn parse_name(name: &str) -> Option<String> {
    let (stem, extension) = name.split_once('.')?;
    let hash = stem.len() == 64
        && stem
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b));
    (hash && EXTENSIONS.contains(&extension)).then(|| stem.to_string())
}

/// Every recognized file in the pool, ordered by id. Anything else is ignored, and so is
/// never touched.
pub fn scan(pool: &Path) -> Vec<PoolFile> {
    let mut found = Vec::new();
    let Ok(shards) = fs::read_dir(pool) else {
        return found;
    };
    for shard in shards.flatten() {
        let shard_name = shard.file_name().to_string_lossy().into_owned();
        let is_shard = shard_name.len() == 2 && shard_name.bytes().all(|b| b.is_ascii_hexdigit());
        if !is_shard || !shard.path().is_dir() {
            continue;
        }
        let Ok(files) = fs::read_dir(shard.path()) else {
            continue;
        };
        for file in files.flatten() {
            let name = file.file_name().to_string_lossy().into_owned();
            let Some(id) = parse_name(&name) else {
                continue;
            };
            if !id.starts_with(&shard_name) {
                continue;
            }
            let Ok(meta) = file.metadata() else {
                continue;
            };
            if meta.is_file() {
                found.push(PoolFile {
                    id,
                    path: file.path(),
                    bytes: meta.len(),
                });
            }
        }
    }
    found.sort_by(|a, b| a.id.cmp(&b.id));
    found
}

/// Pool file sizes by id, the shape `prune` wants.
pub fn sizes(files: &[PoolFile]) -> HashMap<String, u64> {
    files
        .iter()
        .map(|file| (file.id.clone(), file.bytes))
        .collect()
}

/// A copy that was killed half-written leaves only a `.part` file. Clears those out.
pub fn clear_partials(pool: &Path) {
    let Ok(shards) = fs::read_dir(pool) else {
        return;
    };
    for shard in shards.flatten() {
        if !shard.path().is_dir() {
            continue;
        }
        let Ok(files) = fs::read_dir(shard.path()) else {
            continue;
        };
        for file in files.flatten() {
            if file.file_name().to_string_lossy().ends_with(".part") {
                let _ = fs::remove_file(file.path());
            }
        }
    }
}

/// The pool files that can go: not referenced by any readable snapshot. If any snapshot is
/// unreadable we cannot know what it needs, so nothing goes.
pub fn plan_cleanup<'a>(
    files: &'a [PoolFile],
    referenced: &HashSet<String>,
    any_unreadable: bool,
) -> Vec<&'a PoolFile> {
    if any_unreadable {
        return Vec::new();
    }
    files
        .iter()
        .filter(|file| !referenced.contains(&file.id))
        .collect()
}

/// Deletes the given pool files, and any shard folder left empty. Returns the bytes freed.
pub fn remove(files: &[&PoolFile]) -> u64 {
    let mut freed = 0;
    for file in files {
        if fs::remove_file(&file.path).is_ok() {
            freed += file.bytes;
            if let Some(shard) = file.path.parent() {
                let _ = fs::remove_dir(shard);
            }
        }
    }
    freed
}

#[cfg(test)]
mod tests;
