use super::*;
use crate::domain::edits::Library;
use crate::domain::model::{ROOT_ID, legacy_id};
use crate::storage::highest_order;

fn rect() -> Rect {
    Rect {
        x: 0.0,
        y: 0.0,
        width: 10.0,
        height: 10.0,
    }
}

fn open(path: &Path) -> Library<SqliteStorage> {
    Library::new(SqliteStorage::open(path).unwrap()).unwrap()
}

fn highest(library: &Library<SqliteStorage>) -> i64 {
    highest_order(&library.snapshot().unwrap().placements)
}

fn version_of(storage: &SqliteStorage) -> i64 {
    storage
        .conn
        .query_row("PRAGMA user_version", [], |row| row.get(0))
        .unwrap()
}

#[test]
fn a_fresh_database_is_at_the_latest_schema() {
    let storage = SqliteStorage::in_memory().unwrap();
    assert_eq!(version_of(&storage), MIGRATIONS.len() as i64);
}

#[test]
fn reopening_an_up_to_date_database_changes_nothing() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    drop(SqliteStorage::open(&path).unwrap());
    let storage = SqliteStorage::open(&path).unwrap();
    assert_eq!(version_of(&storage), MIGRATIONS.len() as i64);
    // Nothing to upgrade, so nothing is copied aside
    assert!(!dir.path().join("library.db.v1.bak").exists());
}

#[test]
fn a_library_from_a_newer_version_is_refused() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    drop(SqliteStorage::open(&path).unwrap());
    Connection::open(&path)
        .unwrap()
        .execute_batch("PRAGMA user_version = 99")
        .unwrap();
    let error = SqliteStorage::open(&path).err().unwrap();
    assert!(error.0.contains("newer version"), "{error}");
}

#[test]
fn an_older_library_is_upgraded_and_kept_aside() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    let steps = [
        "CREATE TABLE t (a INTEGER); INSERT INTO t VALUES (1);",
        "ALTER TABLE t ADD COLUMN b INTEGER NOT NULL DEFAULT 7;",
    ];
    {
        // A library as the first release left it
        let mut conn = Connection::open(&path).unwrap();
        migrate(&mut conn, &steps[..1]).unwrap();
    }
    {
        let mut conn = Connection::open(&path).unwrap();
        backup_before_migrating(&conn, &path, steps.len()).unwrap();
        migrate(&mut conn, &steps).unwrap();
        let b: i64 = conn
            .query_row("SELECT b FROM t", [], |row| row.get(0))
            .unwrap();
        assert_eq!(b, 7);
        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap();
        assert_eq!(version, 2);
    }
    // The copy is the library as it was: it has the row, and not the new column
    let old = Connection::open(dir.path().join("library.db.v1.bak")).unwrap();
    let a: i64 = old
        .query_row("SELECT a FROM t", [], |row| row.get(0))
        .unwrap();
    assert_eq!(a, 1);
    assert!(old.prepare("SELECT b FROM t").is_err());
}

#[test]
fn saved_work_survives_a_restart() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    let moved = Rect {
        x: 50.0,
        y: 20.0,
        width: 30.0,
        height: 15.0,
    };
    {
        let mut library = open(&path);
        library.create_space(ROOT_ID, "Campaign", rect()).unwrap();
        let placement = library.snapshot().unwrap().placements[0].id;
        library.set_rect(placement, moved).unwrap();
    }
    let library = open(&path);
    let snapshot = library.snapshot().unwrap();
    assert_eq!(snapshot.objects.len(), 2);
    assert!(snapshot.objects.iter().any(|o| o.title == "Campaign"));
    assert_eq!(snapshot.placements.len(), 1);
    assert_eq!(snapshot.placements[0].rect, moved);
    // History is per session
    assert!(!snapshot.can_undo && !snapshot.can_redo);
}

#[test]
fn a_library_without_grid_colors_is_upgraded() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    {
        let mut conn = Connection::open(&path).unwrap();
        migrate(&mut conn, &MIGRATIONS[..1]).unwrap();
    }
    let mut library = open(&path);
    library.set_grid(ROOT_ID, Some("#abcdef")).unwrap();
    assert!(dir.path().join("library.db.v1.bak").exists());
}

#[test]
fn colors_survive_a_restart() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    {
        let mut library = open(&path);
        library.set_background(ROOT_ID, Some("#102030")).unwrap();
        library.set_border(ROOT_ID, Some("#fedcba")).unwrap();
        library.set_grid(ROOT_ID, Some("#abcdef")).unwrap();
    }
    let snapshot = open(&path).snapshot().unwrap();
    let home = snapshot.objects.iter().find(|o| o.id == ROOT_ID).unwrap();
    assert_eq!(home.background.as_deref(), Some("#102030"));
    assert_eq!(home.border.as_deref(), Some("#fedcba"));
    assert_eq!(home.grid.as_deref(), Some("#abcdef"));
}

#[test]
fn rotation_and_crop_survive_a_restart() {
    use crate::domain::model::Crop;
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    let crop = Crop {
        x: 0.1,
        y: 0.2,
        width: 0.5,
        height: 0.6,
    };
    let image = {
        let mut library = open(&path);
        library.create_image(ROOT_ID, "photo", "a", rect()).unwrap();
        let image = library.snapshot().unwrap().placements[0].id;
        library.set_rotation(image, 90.0).unwrap();
        library.set_crop(image, Some(crop)).unwrap();
        image
    };
    let snapshot = open(&path).snapshot().unwrap();
    let saved = snapshot.placements.iter().find(|p| p.id == image).unwrap();
    assert_eq!(saved.rotation, 90.0);
    assert_eq!(saved.crop, Some(crop));
}

#[test]
fn tags_survive_a_restart() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    {
        let mut library = open(&path);
        library.create_space(ROOT_ID, "A", rect()).unwrap();
        let space = library
            .snapshot()
            .unwrap()
            .objects
            .iter()
            .find(|o| o.title == "A")
            .unwrap()
            .id;
        library.tag_objects("Moodboard", &[space]).unwrap();
    }
    let snapshot = open(&path).snapshot().unwrap();
    assert_eq!(snapshot.tags.len(), 1);
    assert_eq!(snapshot.tags[0].name, "Moodboard");
    assert_eq!(snapshot.tag_links.len(), 1);
}

#[test]
fn settings_survive_a_restart() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    {
        let mut library = open(&path);
        assert_eq!(library.setting("session").unwrap(), None);
        library.put_setting("session", "{\"a\":1}").unwrap();
        library.put_setting("session", "{\"a\":2}").unwrap();
    }
    let library = open(&path);
    assert_eq!(
        library.setting("session").unwrap().as_deref(),
        Some("{\"a\":2}")
    );
}

#[test]
fn undone_work_stays_undone_after_a_restart() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    {
        let mut library = open(&path);
        library.create_space(ROOT_ID, "Gone", rect()).unwrap();
        library.undo().unwrap();
    }
    let snapshot = open(&path).snapshot().unwrap();
    assert_eq!(snapshot.objects.len(), 1);
    assert!(snapshot.placements.is_empty());
}

#[test]
fn ids_are_never_reused_across_restarts() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    let used = {
        let mut library = open(&path);
        library.create_space(ROOT_ID, "First", rect()).unwrap();
        let used = highest(&library);
        library.undo().unwrap();
        used
    };
    let mut library = open(&path);
    library.create_space(ROOT_ID, "Second", rect()).unwrap();
    assert!(highest(&library) > used);
}

#[test]
fn an_unfinished_action_is_not_saved() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    {
        let mut storage = SqliteStorage::open(&path).unwrap();
        storage.begin().unwrap();
        storage
            .put_object(Object::new(legacy_id(50), ObjectKind::Space, "Ghost"))
            .unwrap();
        // Dropped without a commit, as in a forced quit
    }
    let storage = SqliteStorage::open(&path).unwrap();
    assert!(storage.object(legacy_id(50)).unwrap().is_none());
}

#[test]
fn the_trash_survives_a_restart() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.db");
    let (object, placement) = {
        let mut library = open(&path);
        library.create_space(ROOT_ID, "Gone", rect()).unwrap();
        let placement = library.snapshot().unwrap().placements[0].clone();
        library.delete_placement(placement.id).unwrap();
        (placement.object, placement.id)
    };
    let snapshot = open(&path).snapshot().unwrap();
    let trash = snapshot
        .objects
        .iter()
        .find(|o| o.trash)
        .expect("a trash space");
    let held = snapshot
        .placements
        .iter()
        .find(|p| p.id == placement)
        .unwrap();
    assert_eq!(held.space, trash.id);
    assert_eq!(held.object, object);
    assert!(!snapshot.placements.iter().any(|p| p.space == ROOT_ID));
}

#[test]
fn a_failed_restore_leaves_the_library_alone() {
    let mut storage = SqliteStorage::in_memory().unwrap();
    storage
        .put_object(Object::new(legacy_id(1), ObjectKind::Space, "Home"))
        .unwrap();
    // A placement pointing at an object that does not exist breaks the foreign key
    let bad = Placement {
        id: legacy_id(5),
        space: legacy_id(1),
        object: legacy_id(404),
        rect: rect(),
        group: None,
        order: 0,
        rotation: 0.0,
        crop: None,
        link_mode: None,
        pile: None,
    };
    let home = Object::new(legacy_id(1), ObjectKind::Space, "Replaced");
    assert!(storage.replace_all(vec![home], vec![bad]).is_err());
    assert_eq!(storage.object(legacy_id(1)).unwrap().unwrap().title, "Home");
}

#[test]
fn a_restore_keeps_the_tags() {
    let mut storage = SqliteStorage::in_memory().unwrap();
    let home = Object::new(legacy_id(1), ObjectKind::Space, "Home");
    let board = Object::new(legacy_id(2), ObjectKind::Space, "Board");
    let tag = Tag {
        id: legacy_id(3),
        name: "Moodboard".into(),
        parent: None,
        project: None,
    };
    storage
        .replace_all_with(
            vec![home, board],
            Vec::new(),
            vec![tag.clone()],
            vec![TagLink {
                tag: legacy_id(3),
                object: legacy_id(2),
            }],
            Vec::new(),
            Vec::new(),
        )
        .unwrap();
    assert_eq!(storage.all_tags().unwrap(), vec![tag]);
    assert_eq!(
        storage.all_tag_links().unwrap(),
        vec![TagLink {
            tag: legacy_id(3),
            object: legacy_id(2)
        }]
    );
    // New ids stay above the tag's
    assert!(storage.next_id().unwrap() > legacy_id(3));
}

#[test]
fn integer_ids_become_uuids() {
    let mut conn = Connection::open_in_memory().unwrap();
    migrate(&mut conn, &MIGRATIONS[..6]).unwrap();
    conn.execute_batch(
        "INSERT INTO objects (id, kind, title) VALUES (1, 'space', 'Home'), (2, 'space', 'A');
         INSERT INTO placements (id, space_id, object_id, x, y, width, height, group_id, z)
             VALUES (3, 1, 2, 0, 0, 10, 10, 4, 3);
         INSERT INTO tags (id, name) VALUES (5, 'Moodboard');
         INSERT INTO tag_assignments (tag_id, object_id) VALUES (5, 2);
         UPDATE meta SET value = 6 WHERE key = 'next_id';",
    )
    .unwrap();
    migrate(&mut conn, MIGRATIONS).unwrap();
    let mut storage = SqliteStorage { conn };

    let placement = storage.placement(legacy_id(3)).unwrap().unwrap();
    assert_eq!(placement.space, ROOT_ID);
    assert_eq!(placement.object, legacy_id(2));
    assert_eq!(placement.group, Some(legacy_id(4)));
    assert_eq!(placement.order, 3);
    assert_eq!(
        storage.all_tag_links().unwrap(),
        vec![TagLink {
            tag: legacy_id(5),
            object: legacy_id(2)
        }]
    );
    assert_eq!(storage.next_order().unwrap(), 6);
}
