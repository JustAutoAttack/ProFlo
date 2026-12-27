use super::*;
use crate::domain::edits::Library;
use crate::domain::model::Rect;
use crate::domain::model::legacy_id;
use crate::storage::SqliteStorage;
use std::io::Cursor;

fn rect() -> Rect {
    Rect {
        x: 0.0,
        y: 0.0,
        width: 10.0,
        height: 10.0,
    }
}

fn sample() -> ProjectData {
    let mut project = Object::new(legacy_id(5), ObjectKind::Space, "Campaign");
    project.project = true;
    ProjectData {
        project: legacy_id(5),
        objects: vec![
            project,
            Object::new(legacy_id(6), ObjectKind::Space, "Board"),
        ],
        placements: vec![Placement {
            id: legacy_id(7),
            space: legacy_id(5),
            object: legacy_id(6),
            rect: rect(),
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
        }],
        assets: Vec::new(),
        tags: Vec::new(),
        tag_links: Vec::new(),
        outside: 2,
    }
}

#[test]
fn a_project_survives_a_round_trip() {
    let data = sample();
    let bytes = write_archive(
        Cursor::new(Vec::new()),
        &data,
        "0.1.0",
        9,
        Path::new("."),
        true,
    )
    .unwrap()
    .into_inner();
    let read = read_archive(Cursor::new(bytes)).unwrap();
    assert_eq!(read.data, data);
    assert_eq!(read.manifest.format, FORMAT);
    assert_eq!(read.manifest.counts.items, 1);
    assert_eq!(read.manifest.counts.outside, 2);
    validate(&read.data).unwrap();
}

#[test]
fn a_backup_is_refused_as_a_project() {
    let bytes = crate::files::backup::write_archive(
        Cursor::new(Vec::new()),
        &crate::files::backup::LibraryData {
            objects: Vec::new(),
            placements: Vec::new(),
            tags: Vec::new(),
            tag_links: Vec::new(),
            assets: Vec::new(),
        },
        &crate::files::backup::PortableSettings::default(),
        "0.1.0",
        0,
        Path::new("."),
        true,
    )
    .unwrap()
    .into_inner();
    let error = read_archive(Cursor::new(bytes)).unwrap_err();
    assert!(error.0.contains("not a ProFlo project"), "{error}");
}

#[test]
fn data_that_breaks_the_rules_is_refused() {
    let mut no_project = sample();
    no_project.project = legacy_id(99);
    assert!(validate(&no_project).is_err());

    let mut not_a_project = sample();
    not_a_project.objects[0].project = false;
    assert!(validate(&not_a_project).is_err());

    let mut missing_image = sample();
    missing_image.objects[1] = Object::new(
        legacy_id(6),
        ObjectKind::Image {
            asset_id: "nope".into(),
        },
        "pic",
    );
    assert!(validate(&missing_image).is_err());

    let mut bad_rect = sample();
    bad_rect.placements[0].rect.width = -1.0;
    assert!(validate(&bad_rect).is_err());

    let mut takes_the_root = sample();
    takes_the_root.objects[1].id = ROOT_ID;
    takes_the_root.placements[0].object = ROOT_ID;
    assert!(validate(&takes_the_root).is_err());
}

#[test]
fn a_free_name_is_numbered() {
    let mut taken = HashSet::new();
    assert_eq!(free_name("Campaign", &taken), "Campaign");
    taken.insert("campaign".to_string());
    assert_eq!(free_name("Campaign", &taken), "Campaign (2)");
    taken.insert("campaign (2)".to_string());
    assert_eq!(free_name("Campaign", &taken), "Campaign (3)");
}

fn project_named(library: &Library<SqliteStorage>, title: &str) -> Id {
    library
        .snapshot()
        .unwrap()
        .objects
        .iter()
        .find(|object| object.project && object.title == title)
        .unwrap()
        .id
}

#[test]
fn an_import_is_a_new_independent_project_and_one_undo_removes_it() {
    let mut library = Library::new(SqliteStorage::in_memory().unwrap()).unwrap();
    library.create_project("Campaign").unwrap();
    let project = project_named(&library, "Campaign");
    library.create_space(project, "Board", rect()).unwrap();
    let before = library.snapshot().unwrap();

    let data = library.export_project(project).unwrap();
    assert_eq!(data.objects.len(), 2);
    assert_eq!(data.placements.len(), 1);
    validate(&data).unwrap();

    library.import_project(data.clone()).unwrap();
    library.import_project(data).unwrap();
    let after = library.snapshot().unwrap();
    let mut titles: Vec<String> = after
        .objects
        .iter()
        .filter(|object| object.project)
        .map(|object| object.title.clone())
        .collect();
    titles.sort();
    assert_eq!(titles, vec!["Campaign", "Campaign (2)", "Campaign (3)"]);
    // Home stays once; each import adds the project and its space
    assert_eq!(after.objects.len(), before.objects.len() + 2 * 2);
    assert_eq!(after.placements.len(), 3);

    // The copies share nothing with the original
    let copy = project_named(&library, "Campaign (2)");
    assert_ne!(copy, project);
    for placement in after.placements.iter().filter(|p| p.space == copy) {
        assert_ne!(placement.object, before.placements[0].object);
    }

    library.undo().unwrap();
    library.undo().unwrap();
    let undone = library.snapshot().unwrap();
    assert_eq!(undone.objects.len(), before.objects.len());
    assert_eq!(undone.placements.len(), before.placements.len());
}

#[test]
fn a_project_with_an_image_and_a_cover_carries_both_into_a_clean_library() {
    use crate::domain::model::{NewKind, NewNode};

    // An image file in the source library's folder
    let from = tempfile::tempdir().unwrap();
    let pixels: &[u8] = b"not really a picture, but it has a hash";
    let id = crate::files::archive::sha256_hex(pixels);
    let file = format!("{id}.png");
    std::fs::write(from.path().join(&file), pixels).unwrap();
    let asset = Asset {
        id: id.clone(),
        name: "pic".into(),
        file: file.clone(),
        width: 4,
        height: 4,
        source_path: String::new(),
        live: false,
    };

    let mut library = Library::new(SqliteStorage::in_memory().unwrap()).unwrap();
    library.create_project("Campaign").unwrap();
    let project = project_named(&library, "Campaign");
    library.add_asset(&asset).unwrap();
    let nodes = vec![NewNode {
        title: "pic".into(),
        kind: NewKind::Image {
            asset_id: id.clone(),
        },
        rect: rect(),
    }];
    library
        .create_tree(project, "Import images", &nodes)
        .unwrap();
    library.set_cover(project, Some(id.clone())).unwrap();

    // Out through the file
    let data = library.export_project(project).unwrap();
    assert_eq!(data.assets.len(), 1, "the image must be listed");
    let bytes = write_archive(
        Cursor::new(Vec::new()),
        &data,
        "0.1.0",
        9,
        from.path(),
        true,
    )
    .unwrap()
    .into_inner();

    // Into a library that has never seen the image
    let read = read_archive(Cursor::new(bytes.clone())).unwrap();
    validate(&read.data).unwrap();
    check_assets(Cursor::new(bytes.clone()), &read.data.assets, true).unwrap();
    let to = tempfile::tempdir().unwrap();
    extract_assets(Cursor::new(bytes), &read.data.assets, to.path()).unwrap();
    assert_eq!(std::fs::read(to.path().join(&file)).unwrap(), pixels);

    let mut other = Library::new(SqliteStorage::in_memory().unwrap()).unwrap();
    for asset in &read.data.assets {
        other.add_asset(asset).unwrap();
    }
    other.import_project(read.data).unwrap();

    let known: Vec<String> = other
        .assets()
        .unwrap()
        .into_iter()
        .map(|asset| asset.id)
        .collect();
    assert_eq!(known, vec![id.clone()]);
    let copy = project_named(&other, "Campaign");
    let snapshot = other.snapshot().unwrap();
    let copied = snapshot
        .objects
        .iter()
        .find(|object| object.id == copy)
        .unwrap();
    assert_eq!(copied.cover.as_deref(), Some(id.as_str()));
    assert!(
        snapshot.objects.iter().any(
            |object| matches!(&object.kind, ObjectKind::Image { asset_id } if *asset_id == id)
        )
    );
}
