use super::*;

fn asset_of(bytes: &[u8]) -> Asset {
    let id = sha256_hex(bytes);
    let file = format!("{id}.png");
    Asset {
        id,
        name: "pic".into(),
        file,
        width: 1,
        height: 1,
        source_path: String::new(),
        live: false,
    }
}

/// A library folder holding the image, and a pool path that does not exist yet.
fn setup(bytes: &[u8]) -> (tempfile::TempDir, PathBuf, PathBuf, Asset) {
    let dir = tempfile::tempdir().unwrap();
    let library = dir.path().join("assets");
    fs::create_dir_all(&library).unwrap();
    let asset = asset_of(bytes);
    fs::write(library.join(&asset.file), bytes).unwrap();
    let pool = dir.path().join("pool");
    (dir, library, pool, asset)
}

#[test]
fn an_image_is_copied_into_the_pool_once() {
    let (_dir, library, pool, asset) = setup(b"pixels");
    assert_eq!(missing(&pool, std::slice::from_ref(&asset)).len(), 1);
    assert_eq!(add(&pool, &library, &asset).unwrap(), 6);
    let at = pool.join(&asset.id[..2]).join(&asset.file);
    assert_eq!(fs::read(&at).unwrap(), b"pixels");
    assert_eq!(add(&pool, &library, &asset).unwrap(), 0);
    assert!(missing(&pool, std::slice::from_ref(&asset)).is_empty());
    let leftovers = fs::read_dir(at.parent().unwrap()).unwrap().count();
    assert_eq!(leftovers, 1, "no .part file is left behind");
}

#[test]
fn a_damaged_library_file_is_not_copied_into_the_pool() {
    let (_dir, library, pool, asset) = setup(b"pixels");
    fs::write(library.join(&asset.file), b"pixelz").unwrap();
    let error = add(&pool, &library, &asset).unwrap_err();
    assert!(error.contains("damaged"), "{error}");
    assert!(scan(&pool).is_empty());
}

#[test]
fn a_hostile_name_cannot_point_outside_the_pool() {
    let (_dir, library, pool, mut asset) = setup(b"pixels");
    asset.file = "../../evil.png".into();
    assert!(path_for(&pool, &asset).is_err());
    assert!(add(&pool, &library, &asset).is_err());
}

#[test]
fn add_missing_reports_progress_and_skips_what_is_there() {
    let (_dir, library, pool, first) = setup(b"one");
    let second = asset_of(b"two");
    fs::write(library.join(&second.file), b"two").unwrap();
    add(&pool, &library, &first).unwrap();

    let mut seen = Vec::new();
    let added = add_missing(
        &pool,
        &library,
        &[first.clone(), second.clone()],
        &mut |done, total| seen.push((done, total)),
    )
    .unwrap();
    assert_eq!(added, 3);
    assert_eq!(seen, vec![(1, 1)]);
}

#[test]
fn check_finds_a_missing_or_changed_image() {
    let (_dir, library, pool, asset) = setup(b"pixels");
    let list = std::slice::from_ref(&asset);
    assert!(
        check(&pool, list, false)
            .unwrap_err()
            .contains("missing image")
    );

    add(&pool, &library, &asset).unwrap();
    check(&pool, list, true).unwrap();

    fs::write(path_for(&pool, &asset).unwrap(), b"pixelz").unwrap();
    check(&pool, list, false).unwrap();
    assert!(check(&pool, list, true).unwrap_err().contains("damaged"));
}

#[test]
fn only_recognized_files_are_listed_and_only_unreferenced_ones_can_go() {
    let (_dir, library, pool, a) = setup(b"aaa");
    let b = asset_of(b"bbbb");
    fs::write(library.join(&b.file), b"bbbb").unwrap();
    add(&pool, &library, &a).unwrap();
    add(&pool, &library, &b).unwrap();

    // Things that are not ours
    fs::write(pool.join(&a.id[..2]).join("readme.txt"), b"hi").unwrap();
    fs::create_dir_all(pool.join("zz")).unwrap();
    fs::write(pool.join("zz").join(&b.file), b"x").unwrap();

    let files = scan(&pool);
    assert_eq!(files.len(), 2);
    let sized = sizes(&files);
    assert_eq!(sized[&a.id], 3);
    assert_eq!(sized[&b.id], 4);

    let referenced: HashSet<String> = [a.id.clone()].into_iter().collect();
    let doomed = plan_cleanup(&files, &referenced, false);
    assert_eq!(doomed.len(), 1);
    assert_eq!(doomed[0].id, b.id);
    // One unreadable snapshot and nothing is removed
    assert!(plan_cleanup(&files, &referenced, true).is_empty());

    assert_eq!(remove(&doomed), 4);
    let left = scan(&pool);
    assert_eq!(left.len(), 1);
    assert_eq!(left[0].id, a.id);
    assert!(pool.join("zz").join(&b.file).exists());
    assert!(pool.join(&a.id[..2]).join("readme.txt").exists());
}

#[test]
fn half_copied_files_are_cleared_and_real_ones_are_not() {
    let (_dir, library, pool, asset) = setup(b"pixels");
    add(&pool, &library, &asset).unwrap();
    let shard = pool.join(&asset.id[..2]);
    let partial = shard.join(format!("{}.part", asset.file));
    fs::write(&partial, b"x").unwrap();
    clear_partials(&pool);
    assert!(!partial.exists());
    assert!(shard.join(&asset.file).exists());
}
