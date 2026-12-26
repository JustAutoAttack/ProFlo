use super::*;
use crate::storage::{MemoryStorage, SqliteStorage};
use crate::domain::model::legacy_id;

fn rect(x: f64, y: f64, w: f64, h: f64) -> Rect {
    Rect {
        x,
        y,
        width: w,
        height: h,
    }
}

fn space_node(title: &str, children: Vec<NewNode>) -> NewNode {
    NewNode {
        title: title.into(),
        kind: NewKind::Space { children },
        rect: rect(0.0, 0.0, 100.0, 100.0),
    }
}

fn image_node(title: &str) -> NewNode {
    NewNode {
        title: title.into(),
        kind: NewKind::Image {
            asset_id: format!("{title}.jpg"),
        },
        rect: rect(0.0, 0.0, 10.0, 10.0),
    }
}

/// Space A holds image p and space B, which holds image q.
fn sample_tree() -> Vec<NewNode> {
    vec![space_node(
        "A",
        vec![image_node("p"), space_node("B", vec![image_node("q")])],
    )]
}

/// The object and placement ids a create action made.
fn created(applied: &Applied) -> (Id, Id) {
    match applied.edits.as_slice() {
        [Edit::AddObject { object }, Edit::AddPlacement { placement }] => {
            (object.id, placement.id)
        }
        other => panic!("unexpected edits: {other:?}"),
    }
}

/// The same tests, run once per storage backend. Both must behave identically.
macro_rules! library_tests {
    ($name:ident, $storage:ty, $make:expr) => {
        mod $name {
            use super::*;

            fn library() -> Library<$storage> {
                Library::new($make).unwrap()
            }

            #[test]
            fn starts_with_a_root_space_and_no_history() {
                let lib = library();
                let root = lib.storage().object(ROOT_ID).unwrap().unwrap();
                assert_eq!(root.kind, ObjectKind::Space);
                assert!(!lib.can_undo());
                assert!(!lib.can_redo());
            }

            #[test]
            fn create_undo_redo_restores_the_same_ids() {
                let mut lib = library();
                let applied = lib
                    .create_space(ROOT_ID, "Campaign", rect(0.0, 0.0, 100.0, 80.0))
                    .unwrap();
                let (object, placement) = created(&applied);
                assert!(applied.can_undo && !applied.can_redo);
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);

                let undone = lib.undo().unwrap().unwrap();
                assert!(matches!(
                    undone.edits.as_slice(),
                    [Edit::RemovePlacement { ..
}, Edit::RemoveObject { .. }]
                ));
                assert!(lib.storage().object(object).unwrap().is_none());
                assert!(lib.storage().placement(placement).unwrap().is_none());
                assert!(!undone.can_undo && undone.can_redo);

                lib.redo().unwrap().unwrap();
                let back = lib.storage().object(object).unwrap().unwrap();
                assert_eq!(back.title, "Campaign");
                assert!(lib.storage().placement(placement).unwrap().is_some());
            }

            #[test]
            fn undo_and_redo_with_nothing_to_do_return_none() {
                let mut lib = library();
                assert_eq!(lib.undo().unwrap(), None);
                assert_eq!(lib.redo().unwrap(), None);
            }

            #[test]
            fn text_is_created_edited_retitled_and_undone() {
                let mut lib = library();
                let applied = lib
                    .create_content(
                        ROOT_ID,
                        ObjectKind::Text,
                        "Text",
                        r#"{"text":""}"#.into(),
                        rect(0.0, 0.0, 50.0, 20.0),
                    )
                    .unwrap();
                let (object, _) = created(&applied);
                lib.set_data(object, r#"{"text":"Hello\nworld"}"#.into())
                    .unwrap();
                let stored = lib.storage().object(object).unwrap().unwrap();
                assert_eq!(stored.title, "Hello");
                lib.undo().unwrap();
                let back = lib.storage().object(object).unwrap().unwrap();
                assert_eq!(back.title, "Text");
                assert_eq!(back.data.as_deref(), Some(r#"{"text":""}"#));
                assert!(lib.set_data(ROOT_ID, "{}".into()).is_err());
            }

            #[test]
            fn rename_undoes_and_redoes() {
                let mut lib = library();
                let (object, _) = created(
                    &lib.create_space(ROOT_ID, "Old", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.rename(object, "New").unwrap();
                assert_eq!(lib.storage().object(object).unwrap().unwrap().title, "New");
                lib.undo().unwrap();
                assert_eq!(lib.storage().object(object).unwrap().unwrap().title, "Old");
                lib.redo().unwrap();
                assert_eq!(lib.storage().object(object).unwrap().unwrap().title, "New");
            }
            
                            #[test]
            fn renaming_several_objects_undoes_in_one_step() {
                let mut lib = library();
                let (a, _) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let (b, _) = created(
                    &lib.create_space(ROOT_ID, "B", rect(20.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let title = |lib: &Library<$storage>, id| {
                    lib.storage().object(id).unwrap().unwrap().title
                };

                lib.rename_many(&[(a, "X 1".into()), (b, "X 2".into())])
                    .unwrap();
                assert_eq!(title(&lib, a), "X 1");
                assert_eq!(title(&lib, b), "X 2");

                // One undo reverts both
                lib.undo().unwrap();
                assert_eq!(title(&lib, a), "A");
                assert_eq!(title(&lib, b), "B");

                // A missing object means nothing is renamed
                assert!(lib
                    .rename_many(&[(a, "Y".into()), (legacy_id(12345), "Z".into())])
                    .is_err());
                assert_eq!(title(&lib, a), "A");
            }
            
            #[test]
            fn renaming_to_the_same_title_is_not_an_undo_step() {
                let mut lib = library();
                let (object, _) = created(
                    &lib.create_space(ROOT_ID, "Same", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.undo().unwrap();
                lib.redo().unwrap();
                let applied = lib.rename(object, "Same").unwrap();
                assert!(applied.edits.is_empty());
                // The create is still the latest step
                lib.undo().unwrap();
                assert!(lib.storage().object(object).unwrap().is_none());
            }

            #[test]
            fn colors_are_set_cleared_and_undone() {
                let mut lib = library();
                let (space, _) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let read = |lib: &Library<$storage>| {
                    let object = lib.storage().object(space).unwrap().unwrap();
                    (object.background, object.border)
                };

                lib.set_background(space, Some("#ABCDEF")).unwrap();
                lib.set_border(space, Some("fff")).unwrap();
                assert_eq!(
                    read(&lib),
                    (Some("#abcdef".to_string()), Some("#ffffff".to_string()))
                );

                lib.set_background(space, None).unwrap();
                assert_eq!(read(&lib), (None, Some("#ffffff".to_string())));

                lib.undo().unwrap();
                assert_eq!(
                    read(&lib),
                    (Some("#abcdef".to_string()), Some("#ffffff".to_string()))
                );
                lib.undo().unwrap();
                assert_eq!(read(&lib), (Some("#abcdef".to_string()), None));
                lib.redo().unwrap();
                assert_eq!(
                    read(&lib),
                    (Some("#abcdef".to_string()), Some("#ffffff".to_string()))
                );
            }

            #[test]
            fn the_global_space_can_have_colors_too() {
                let mut lib = library();
                lib.set_background(ROOT_ID, Some("#101010")).unwrap();
                let root = lib.storage().object(ROOT_ID).unwrap().unwrap();
                assert_eq!(root.background.as_deref(), Some("#101010"));
            }

            #[test]
            fn setting_the_same_color_is_not_an_undo_step() {
                let mut lib = library();
                let (space, _) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.set_background(space, Some("#123456")).unwrap();
                let again = lib.set_background(space, Some("#123456")).unwrap();
                assert!(again.edits.is_empty());
                let cleared = lib.set_border(space, None).unwrap();
                assert!(cleared.edits.is_empty());
                // The first color change is still the latest step
                lib.undo().unwrap();
                assert_eq!(
                    lib.storage().object(space).unwrap().unwrap().background,
                    None
                );
            }

            #[test]
            fn bad_colors_are_rejected() {
                let mut lib = library();
                let (space, _) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let error = lib.set_background(space, Some("nope")).unwrap_err();
                assert_eq!(error, EditError::InvalidColor("nope".into()));
                assert!(lib.set_border(space, Some("#12")).is_err());
                assert_eq!(
                    lib.storage().object(space).unwrap().unwrap().background,
                    None
                );
            }

            #[test]
            fn images_cannot_have_colors() {
                let mut lib = library();
                let (image, _) = created(
                    &lib.create_image(ROOT_ID, "photo", "a.jpg", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let error = lib.set_background(image, Some("#112233")).unwrap_err();
                assert_eq!(error, EditError::NotASpace(image));
            }

            #[test]
            fn a_grid_color_is_set_and_undone() {
                let mut lib = library();
                let grid = |lib: &Library<$storage>| lib.storage().object(ROOT_ID).unwrap().unwrap().grid;
                lib.set_grid(ROOT_ID, Some("#112233")).unwrap();
                assert_eq!(grid(&lib).as_deref(), Some("#112233"));
                lib.undo().unwrap();
                assert_eq!(grid(&lib), None);
                assert!(lib.set_grid(ROOT_ID, Some("red")).is_err());
            }

            #[test]
            fn a_title_change_keeps_the_colors() {
                let mut lib = library();
                let (space, _) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.set_border(space, Some("#00ff00")).unwrap();
                lib.rename(space, "B").unwrap();
                let object = lib.storage().object(space).unwrap().unwrap();
                assert_eq!(object.title, "B");
                assert_eq!(object.border.as_deref(), Some("#00ff00"));
            }

            #[test]
            fn settings_are_stored_apart_from_history() {
                let mut lib = library();
                assert_eq!(lib.setting("session").unwrap(), None);
                lib.put_setting("session", "one").unwrap();
                lib.put_setting("session", "two").unwrap();
                assert_eq!(lib.setting("session").unwrap().as_deref(), Some("two"));
                assert!(!lib.can_undo());
            }

            #[test]
            fn move_and_resize_undo_and_redo() {
                let mut lib = library();
                let (_, placement) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let moved = rect(50.0, 20.0, 30.0, 15.0);
                lib.set_rect(placement, moved).unwrap();
                assert_eq!(
                    lib.storage().placement(placement).unwrap().unwrap().rect,
                    moved
                );
                lib.undo().unwrap();
                assert_eq!(
                    lib.storage().placement(placement).unwrap().unwrap().rect,
                    rect(0.0, 0.0, 10.0, 10.0)
                );
                lib.redo().unwrap();
                assert_eq!(
                    lib.storage().placement(placement).unwrap().unwrap().rect,
                    moved
                );
            }

            #[test]
            fn a_new_action_clears_redo() {
                let mut lib = library();
                let (object, _) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.rename(object, "B").unwrap();
                lib.undo().unwrap();
                assert!(lib.can_redo());
                lib.rename(object, "C").unwrap();
                assert!(!lib.can_redo());
            }

            #[test]
            fn a_failed_action_changes_nothing() {
                let mut lib = library();
                let ghost = Object::new(legacy_id(99), ObjectKind::Space, "Ghost");
                let result = lib.commit(
                    "Bad",
                    vec![
                        Edit::AddObject { object: ghost },
                        Edit::SetTitle {
                            object: legacy_id(12345),
                            from: "a".into(),
                            to: "b".into(),
                        },
                    ],
                );
                assert_eq!(result.unwrap_err(), EditError::Missing(legacy_id(12345)));
                assert!(lib.storage().object(legacy_id(99)).unwrap().is_none());
                assert!(!lib.can_undo());
            }

            #[test]
            fn only_spaces_can_hold_placements() {
                let mut lib = library();
                let (image, _) = created(
                    &lib.create_image(ROOT_ID, "photo", "a.jpg", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let error = lib
                    .create_space(image, "Inside", rect(0.0, 0.0, 10.0, 10.0))
                    .unwrap_err();
                assert_eq!(error, EditError::NotASpace(image));
            }

            #[test]
            fn invalid_rects_are_rejected() {
                let mut lib = library();
                let error = lib
                    .create_space(ROOT_ID, "Flat", rect(0.0, 0.0, 0.0, 10.0))
                    .unwrap_err();
                assert_eq!(error, EditError::InvalidRect);
                assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());

                let (_, placement) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let error = lib
                    .set_rect(placement, rect(0.0, 0.0, f64::NAN, 10.0))
                    .unwrap_err();
                assert_eq!(error, EditError::InvalidRect);
            }

            #[test]
            fn an_object_in_use_cannot_be_removed() {
                let mut lib = library();
                let (object, _) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let stored = lib.storage().object(object).unwrap().unwrap();
                let error = lib
                    .commit("Remove", vec![Edit::RemoveObject { object: stored }])
                    .unwrap_err();
                assert_eq!(error, EditError::InUse(object));
            }

            #[test]
            fn nested_spaces_keep_their_contents_separate() {
                let mut lib = library();
                let (outer, _) = created(
                    &lib.create_space(ROOT_ID, "Outer", rect(0.0, 0.0, 100.0, 100.0))
                        .unwrap(),
                );
                lib.create_space(outer, "Inner", rect(5.0, 5.0, 20.0, 20.0))
                    .unwrap();
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);
                assert_eq!(lib.storage().placements_in(outer).unwrap().len(), 1);
            }

            #[test]
            fn snapshot_lists_everything() {
                let mut lib = library();
                lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                    .unwrap();
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 2);
                assert_eq!(snapshot.placements.len(), 1);
                assert!(snapshot.can_undo && !snapshot.can_redo);
            }

            #[test]
            fn a_tree_is_created_nested_and_undoes_in_one_step() {
                let mut lib = library();
                let applied = lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                assert_eq!(applied.edits.len(), 8);

                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 5);
                assert_eq!(snapshot.placements.len(), 4);
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);

                let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].object;
                assert_eq!(lib.storage().placements_in(a).unwrap().len(), 2);

                lib.undo().unwrap();
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 1);
                assert_eq!(snapshot.placements.len(), 0);

                lib.redo().unwrap();
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 5);
                assert_eq!(snapshot.placements.len(), 4);
            }

            #[test]
            fn a_bad_node_deep_in_a_tree_creates_nothing() {
                let mut lib = library();
                let mut bad = image_node("bad");
                bad.rect = rect(0.0, 0.0, 0.0, 10.0);
                let tree = vec![space_node("A", vec![image_node("ok"), bad])];
                let error = lib.create_tree(ROOT_ID, "Sample", &tree).unwrap_err();
                assert_eq!(error, EditError::InvalidRect);
                assert_eq!(lib.snapshot().unwrap().objects.len(), 1);
                assert!(!lib.can_undo());
            }

            #[test]
            fn seeding_fills_an_empty_library_without_undo_steps() {
                let mut lib = library();
                assert!(lib.seed(&sample_tree()).unwrap());
                assert!(!lib.can_undo() && !lib.can_redo());
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 5);
                assert_eq!(snapshot.placements.len(), 4);
            }

            #[test]
            fn seeding_does_nothing_when_the_library_has_contents() {
                let mut lib = library();
                assert!(lib.seed(&sample_tree()).unwrap());
                assert!(!lib.seed(&sample_tree()).unwrap());
                assert_eq!(lib.snapshot().unwrap().objects.len(), 5);
            }

            #[test]
            fn seeding_happens_only_once_even_if_the_library_is_emptied() {
                let mut lib = library();
                assert!(lib.seed(&sample_tree()).unwrap());
                let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].id;
                lib.delete_placement(a).unwrap();
                assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());
                assert!(!lib.seed(&sample_tree()).unwrap());
                assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());
            }

            #[test]
            fn deleting_a_space_sends_it_to_the_trash_with_its_contents() {
                let mut lib = library();
                lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].clone();
                lib.delete_placement(a.id).unwrap();
                assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());

                let trash = lib.trash_id().unwrap().unwrap();
                let held = lib.storage().placements_in(trash).unwrap();
                assert_eq!(held.len(), 1);
                assert_eq!(held[0].object, a.object);
                // Its contents stay inside it
                assert_eq!(lib.storage().placements_in(a.object).unwrap().len(), 2);
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 6);
                assert_eq!(snapshot.placements.len(), 4);

                // One undo step, including the Trash space itself
                lib.undo().unwrap();
                assert_eq!(lib.trash_id().unwrap(), None);
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 5);
                assert_eq!(snapshot.placements.len(), 4);
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);
            }

            #[test]
            fn a_deleted_space_keeps_its_colors_through_the_trash_and_a_restore() {
                let mut lib = library();
                let (space, placement) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.set_background(space, Some("#334455")).unwrap();
                lib.delete_placement(placement).unwrap();
                let color = |lib: &Library<$storage>| {
                    lib.storage()
                        .object(space)
                        .unwrap()
                        .unwrap()
                        .background
                        .clone()
                };
                assert_eq!(color(&lib).as_deref(), Some("#334455"));
                lib.restore_from_trash(&[placement], ROOT_ID).unwrap();
                assert_eq!(color(&lib).as_deref(), Some("#334455"));
                assert_eq!(
                    lib.storage().placement(placement).unwrap().unwrap().space,
                    ROOT_ID
                );
            }

            #[test]
            fn deleting_several_placements_undoes_in_one_step() {
                let mut lib = library();
                lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                lib.create_space(ROOT_ID, "Extra", rect(0.0, 0.0, 10.0, 10.0))
                    .unwrap();
                let ids: Vec<Id> = lib
                    .storage()
                    .placements_in(ROOT_ID)
                    .unwrap()
                    .iter()
                    .map(|p| p.id)
                    .collect();
                assert_eq!(ids.len(), 2);
                lib.delete_placements(&ids).unwrap();
                assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());
                let trash = lib.trash_id().unwrap().unwrap();
                assert_eq!(lib.storage().placements_in(trash).unwrap().len(), 2);

                lib.undo().unwrap();
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 6);
                assert_eq!(snapshot.placements.len(), 5);
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 2);
            }

            #[test]
            fn restoring_puts_the_item_beside_what_is_there_and_undoes_in_one_step() {
                let mut lib = library();
                let (_, a) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                        .unwrap(),
                );
                let (_, b) = created(
                    &lib.create_space(ROOT_ID, "B", rect(0.0, 0.0, 50.0, 50.0))
                        .unwrap(),
                );
                lib.delete_placement(a).unwrap();
                let trash = lib.trash_id().unwrap().unwrap();

                lib.restore_from_trash(&[a], ROOT_ID).unwrap();
                let back = lib.storage().placement(a).unwrap().unwrap();
                assert_eq!(back.space, ROOT_ID);
                // Back where it was deleted from
                assert_eq!(back.rect, rect(0.0, 0.0, 100.0, 100.0));
                assert_eq!(back.group, None);

                lib.undo().unwrap();
                assert_eq!(lib.storage().placement(a).unwrap().unwrap().space, trash);

                // Only Trash items can be restored, and nothing can be put into the Trash
                assert!(lib.restore_from_trash(&[b], ROOT_ID).is_err());
                let into_trash = lib.move_placements(&[PlacementMove {
                    placement: b,
                    space: trash,
                    rect: rect(0.0, 0.0, 10.0, 10.0),
                }]);
                assert!(into_trash.is_err());
            }

            #[test]
            fn emptying_the_trash_is_permanent_and_frees_the_images() {
                let mut lib = library();
                lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                for id in ["p.jpg", "q.jpg"] {
                    lib.add_asset(&Asset {
                        id: id.into(),
                        name: id.into(),
                        file: id.into(),
                        width: 1,
                        height: 1,
                        source_path: String::new(),
                        live: false,
                    })
                    .unwrap();
                }
                let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].id;
                lib.delete_placement(a).unwrap();
                // Still in the Trash, and undoable, so nothing is freed
                assert!(lib.sweep_assets().unwrap().is_empty());
                lib.empty_trash().unwrap();
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 2);
                assert_eq!(snapshot.placements.len(), 0);
                assert!(!lib.can_undo() && !lib.can_redo());
                assert_eq!(lib.sweep_assets().unwrap().len(), 2);
                assert!(lib.assets().unwrap().is_empty());
            }

            #[test]
            fn deleting_forever_keeps_what_is_still_reachable_elsewhere() {
                let mut lib = library();
                let (a, a_placement) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                        .unwrap(),
                );
                let (photo, inside) = created(
                    &lib.create_image(a, "p", "p.jpg", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.link_placements(&[PlacementMove {
                    placement: inside,
                    space: ROOT_ID,
                    rect: rect(200.0, 0.0, 10.0, 10.0),
                }])
                .unwrap();

                lib.delete_placement(a_placement).unwrap();
                lib.empty_trash().unwrap();

                assert!(lib.storage().object(a).unwrap().is_none());
                assert!(lib.storage().object(photo).unwrap().is_some());
                assert_eq!(lib.storage().placements_of(photo).unwrap().len(), 1);
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);
            }

            #[test]
            fn linking_adds_another_appearance_and_deleting_one_keeps_the_object() {
                let mut lib = library();
                let (image, first) = created(
                    &lib.create_image(ROOT_ID, "photo", "a", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let (space, _) = created(
                    &lib.create_space(ROOT_ID, "S", rect(20.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.link_placements(&[PlacementMove {
                    placement: first,
                    space,
                    rect: rect(1.0, 1.0, 10.0, 10.0),
                }])
                .unwrap();
                assert_eq!(lib.storage().placements_of(image).unwrap().len(), 2);

                // Deleting one appearance leaves the other, and nothing goes to the Trash
                lib.delete_placement(first).unwrap();
                assert_eq!(lib.storage().placements_of(image).unwrap().len(), 1);
                assert_eq!(lib.trash_id().unwrap(), None);

                lib.undo().unwrap();
                assert_eq!(lib.storage().placements_of(image).unwrap().len(), 2);
                lib.undo().unwrap();
                assert_eq!(lib.storage().placements_of(image).unwrap().len(), 1);
            }

            #[test]
            fn copying_a_space_makes_an_independent_deep_copy_in_one_undo_step() {
                let mut lib = library();
                lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].clone();
                lib.copy_placements(&[PlacementMove {
                    placement: a.id,
                    space: ROOT_ID,
                    rect: rect(300.0, 0.0, 100.0, 100.0),
                }])
                .unwrap();
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 9);
                assert_eq!(snapshot.placements.len(), 8);

                let roots = lib.storage().placements_in(ROOT_ID).unwrap();
                assert_eq!(roots.len(), 2);
                let copy = roots.iter().find(|p| p.id != a.id).unwrap();
                assert_ne!(copy.object, a.object);
                assert_eq!(lib.storage().placements_in(copy.object).unwrap().len(), 2);

                // Nothing is shared with the original
                lib.rename(a.object, "Changed").unwrap();
                assert_eq!(
                    lib.storage().object(copy.object).unwrap().unwrap().title,
                    "A"
                );

                lib.undo().unwrap();
                lib.undo().unwrap();
                let snapshot = lib.snapshot().unwrap();
                assert_eq!(snapshot.objects.len(), 5);
                assert_eq!(snapshot.placements.len(), 4);
            }

            #[test]
            fn a_space_linked_into_itself_copies_and_trashes_cleanly() {
                let mut lib = library();
                let (a, a_placement) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                        .unwrap(),
                );
                lib.link_placements(&[PlacementMove {
                    placement: a_placement,
                    space: a,
                    rect: rect(10.0, 10.0, 20.0, 20.0),
                }])
                .unwrap();

                // The copy's loop points at the copy, not the original
                lib.copy_placements(&[PlacementMove {
                    placement: a_placement,
                    space: ROOT_ID,
                    rect: rect(200.0, 0.0, 100.0, 100.0),
                }])
                .unwrap();
                let copy = lib
                    .storage()
                    .placements_in(ROOT_ID)
                    .unwrap()
                    .into_iter()
                    .find(|p| p.id != a_placement)
                    .unwrap();
                let inner = lib.storage().placements_in(copy.object).unwrap();
                assert_eq!(inner.len(), 1);
                assert_eq!(inner[0].object, copy.object);

                // Its own loop still holds the original, yet it has no route from Home
                lib.delete_placement(a_placement).unwrap();
                let trash = lib.trash_id().unwrap().unwrap();
                assert_eq!(lib.storage().placements_in(trash).unwrap()[0].object, a);

                lib.empty_trash().unwrap();
                assert!(lib.storage().object(a).unwrap().is_none());
                assert!(lib.storage().object(copy.object).unwrap().is_some());
            }

            #[test]
            fn dissolving_a_space_moves_its_contents_out_and_undoes_in_one_step() {
                let mut lib = library();
                let (a, frame) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                        .unwrap(),
                );
                lib.create_space(a, "B", rect(10.0, 10.0, 20.0, 20.0)).unwrap();
                lib.create_space(a, "C", rect(40.0, 10.0, 20.0, 20.0)).unwrap();
                lib.dissolve_space(frame).unwrap();
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 2);
                assert!(lib.storage().object(a).unwrap().is_none());
                lib.undo().unwrap();
                assert_eq!(lib.storage().placements_in(a).unwrap().len(), 2);
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);
            }

            #[test]
            fn rotating_an_image_normalizes_and_undoes() {
                let mut lib = library();
                let (_, image) = created(
                    &lib.create_image(ROOT_ID, "photo", "a", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let turn = |lib: &Library<$storage>| {
                    lib.storage().placement(image).unwrap().unwrap().rotation
                };
                lib.set_rotation(image, 450.0).unwrap();
                assert_eq!(turn(&lib), 90.0);
                lib.set_rotation(image, -90.0).unwrap();
                assert_eq!(turn(&lib), 270.0);
                let same = lib.set_rotation(image, 270.0).unwrap();
                assert!(same.edits.is_empty());
                lib.undo().unwrap();
                assert_eq!(turn(&lib), 90.0);
                lib.redo().unwrap();
                assert_eq!(turn(&lib), 270.0);
            }

            #[test]
            fn cropping_keeps_the_picture_in_place_and_undoes_in_one_step() {
                let mut lib = library();
                let (_, image) = created(
                    &lib.create_image(ROOT_ID, "photo", "a", rect(0.0, 0.0, 100.0, 50.0))
                        .unwrap(),
                );
                let crop = Crop {
                    x: 0.25,
                    y: 0.25,
                    width: 0.5,
                    height: 0.5,
                };
                lib.set_crop(image, Some(crop)).unwrap();
                let cropped = lib.storage().placement(image).unwrap().unwrap();
                assert_eq!(cropped.crop, Some(crop));
                assert_eq!(cropped.rect, rect(25.0, 12.5, 50.0, 25.0));

                // Clearing the crop puts the whole picture back where it was
                lib.set_crop(image, None).unwrap();
                let whole = lib.storage().placement(image).unwrap().unwrap();
                assert_eq!(whole.crop, None);
                assert_eq!(whole.rect, rect(0.0, 0.0, 100.0, 50.0));

                lib.undo().unwrap();
                let back = lib.storage().placement(image).unwrap().unwrap();
                assert_eq!(back.crop, Some(crop));
                assert_eq!(back.rect, rect(25.0, 12.5, 50.0, 25.0));
            }

            #[test]
            fn bad_crops_and_non_images_are_refused() {
                let mut lib = library();
                let (_, image) = created(
                    &lib.create_image(ROOT_ID, "photo", "a", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let (_, space) = created(
                    &lib.create_space(ROOT_ID, "S", rect(20.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let outside = Crop {
                    x: 0.5,
                    y: 0.0,
                    width: 0.8,
                    height: 1.0,
                };
                assert!(lib.set_crop(image, Some(outside)).is_err());
                assert!(lib.set_crop(space, None).is_err());
                assert!(lib.set_rotation(image, f64::NAN).is_err());
            }

            #[test]
            fn unstacking_puts_things_back_around_where_the_pile_went() {
                let mut lib = library();
                let (_, a) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let (_, b) = created(
                    &lib.create_space(ROOT_ID, "B", rect(100.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let at = |placement, x, y| PlacementRect {
                    placement,
                    rect: rect(x, y, 10.0, 10.0),
                };
                lib.pile_up(&[at(a, 0.0, 0.0), at(b, 1.0, 1.0)]).unwrap();
                lib.set_rects(&[at(a, 50.0, 0.0), at(b, 51.0, 1.0)]).unwrap();
                lib.ungroup(&[a]).unwrap();
                let get = |lib: &Library<$storage>, id| {
                    lib.storage().placement(id).unwrap().unwrap()
                };
                assert_eq!(get(&lib, a).rect, rect(50.0, 0.0, 10.0, 10.0));
                assert_eq!(get(&lib, b).rect, rect(150.0, 0.0, 10.0, 10.0));
                assert_eq!(get(&lib, b).group, None);
                assert_eq!(get(&lib, b).pile, None);

                lib.undo().unwrap();
                assert_eq!(get(&lib, b).rect, rect(51.0, 1.0, 10.0, 10.0));
                assert!(get(&lib, b).pile.is_some());
            }

            #[test]
            fn group_and_ungroup_undo_in_one_step() {
                let mut lib = library();
                let (_, a) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let (_, b) = created(
                    &lib.create_space(ROOT_ID, "B", rect(20.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                lib.group(&[a, b]).unwrap();
                let group = lib.storage().placement(a).unwrap().unwrap().group;
                assert!(group.is_some());
                assert_eq!(group, lib.storage().placement(b).unwrap().unwrap().group);

                lib.ungroup(&[a]).unwrap();
                assert_eq!(lib.storage().placement(b).unwrap().unwrap().group, None);

                lib.undo().unwrap();
                assert!(lib.storage().placement(b).unwrap().unwrap().group.is_some());
                lib.undo().unwrap();
                assert_eq!(lib.storage().placement(a).unwrap().unwrap().group, None);
            }

            #[test]
            fn moving_into_a_new_space_wraps_the_selection_and_undoes_in_one_step() {
                let mut lib = library();
                let (_, a) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let (_, b) = created(
                    &lib.create_space(ROOT_ID, "B", rect(20.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let applied = lib.move_to_new_space(&[a, b], "Box").unwrap();
                let space = match applied.edits.first() {
                    Some(Edit::AddObject { object }) => object.id,
                    other => panic!("unexpected edit: {other:?}"),
                };
                assert_eq!(lib.storage().placements_in(space).unwrap().len(), 2);
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);

                lib.undo().unwrap();
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 2);
                assert!(lib.storage().object(space).unwrap().is_none());
            }

            #[test]
            fn moving_into_another_space_undoes_and_refuses_cycles() {
                let mut lib = library();
                let (a, a_placement) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let (b, _) =
                    created(&lib.create_space(a, "B", rect(0.0, 0.0, 5.0, 5.0)).unwrap());
                let (c, c_placement) = created(
                    &lib.create_space(ROOT_ID, "C", rect(20.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );

                lib.move_placements(&[PlacementMove {
                    placement: c_placement,
                    space: a,
                    rect: rect(1.0, 1.0, 10.0, 10.0),
                }])
                .unwrap();
                assert_eq!(lib.storage().placements_in(a).unwrap().len(), 2);
                lib.undo().unwrap();
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 2);
                let _ = c;

                let error = lib
                    .move_placements(&[PlacementMove {
                        placement: a_placement,
                        space: b,
                        rect: rect(0.0, 0.0, 10.0, 10.0),
                    }])
                    .unwrap_err();
                assert_eq!(error, EditError::WouldNest(a));
            }

            #[test]
            fn restoring_replaces_the_library_and_clears_history() {
                let mut source = library();
                source
                    .create_tree(ROOT_ID, "Sample", &sample_tree())
                    .unwrap();
                source.set_background(ROOT_ID, Some("#222222")).unwrap();
                let saved = source.snapshot().unwrap();

                let mut lib = library();
                lib.create_space(ROOT_ID, "Other", rect(0.0, 0.0, 10.0, 10.0))
                    .unwrap();
                let restored = lib
                    .restore(saved.objects.clone(), saved.placements.clone())
                    .unwrap();
                assert_eq!(restored.objects, saved.objects);
                assert_eq!(restored.placements, saved.placements);
                assert!(!restored.can_undo && !restored.can_redo);
                assert_eq!(lib.undo().unwrap(), None);
                assert_eq!(
                    lib.storage()
                        .object(ROOT_ID)
                        .unwrap()
                        .unwrap()
                        .background
                        .as_deref(),
                    Some("#222222")
                );

                // New ids must not collide with restored ones
                let applied = lib
                    .create_space(ROOT_ID, "New", rect(0.0, 0.0, 10.0, 10.0))
                    .unwrap();
                let (object, placement) = created(&applied);
                assert!(saved.objects.iter().all(|o| o.id != object));
                assert!(saved.placements.iter().all(|p| p.id != placement));
            }

            #[test]
            fn converting_an_image_wraps_it_and_undoes_in_one_step() {
                let mut lib = library();
                let (_, image) = created(
                    &lib.create_image(ROOT_ID, "photo", "a", rect(1.0, 2.0, 30.0, 20.0))
                        .unwrap(),
                );
                lib.convert_to_space(image).unwrap();
                let frame = lib.storage().placements_in(ROOT_ID).unwrap()[0].clone();
                assert_eq!(frame.rect, rect(1.0, 2.0, 30.0, 20.0));
                assert_eq!(
                    lib.storage().placements_in(frame.object).unwrap()[0].id,
                    image
                );

                lib.undo().unwrap();
                assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap()[0].id, image);
            }

            #[test]
            fn restacking_changes_the_order_and_undoes() {
                let mut lib = library();
                let area = rect(0.0, 0.0, 10.0, 10.0);
                let (_, a) = created(&lib.create_space(ROOT_ID, "A", area).unwrap());
                let (_, b) = created(&lib.create_space(ROOT_ID, "B", area).unwrap());
                let above = |lib: &Library<$storage>| {
                    let stack = |id| lib.storage().placement(id).unwrap().unwrap().stack();
                    stack(a) > stack(b)
                };

                lib.restack(&[a], true).unwrap();
                assert!(above(&lib));
                lib.restack(&[a], false).unwrap();
                assert!(!above(&lib));
                lib.undo().unwrap();
                assert!(above(&lib));
            }

            #[test]
            fn tags_are_created_assigned_renamed_and_removed_with_undo() {
                let mut lib = library();
                let (space, _) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );
                let (image, _) = created(
                    &lib.create_image(ROOT_ID, "p", "p.jpg", rect(20.0, 0.0, 10.0, 10.0))
                        .unwrap(),
                );

                lib.tag_objects("Moodboard", &[space, image]).unwrap();
                let tags = lib.storage().all_tags().unwrap();
                assert_eq!(tags.len(), 1);
                let tag = tags[0].id;
                assert_eq!(
                    lib.storage().objects_tagged(tag).unwrap(),
                    vec![space, image]
                );

                // The same name in another case reuses the tag, and adds nothing new
                let again = lib.tag_objects("moodboard", &[space]).unwrap();
                assert!(again.edits.is_empty());
                assert_eq!(lib.storage().all_tags().unwrap().len(), 1);

                // Renaming changes one record, and everything tagged shows the new name
                lib.rename_tag(tag, "Reference").unwrap();
                assert_eq!(
                    lib.storage().tag(tag).unwrap().unwrap().name,
                    "Reference"
                );
                assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);
                lib.undo().unwrap();
                assert_eq!(
                    lib.storage().tag(tag).unwrap().unwrap().name,
                    "Moodboard"
                );

                lib.untag_objects(tag, &[image]).unwrap();
                assert_eq!(lib.storage().objects_tagged(tag).unwrap(), vec![space]);
                lib.undo().unwrap();
                assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);

                // Deleting a tag takes it off everything, in one undo step
                lib.delete_tag(tag).unwrap();
                assert!(lib.storage().tag(tag).unwrap().is_none());
                assert!(lib.storage().tags_of(space).unwrap().is_empty());
                lib.undo().unwrap();
                assert!(lib.storage().tag(tag).unwrap().is_some());
                assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);
            }

            #[test]
            fn only_spaces_and_images_take_tags_and_names_cannot_clash() {
                let mut lib = library();
                let (text, _) = created(
                    &lib.create_content(
                        ROOT_ID,
                        ObjectKind::Text,
                        "Text",
                        r#"{"text":""}"#.into(),
                        rect(0.0, 0.0, 50.0, 20.0),
                    )
                    .unwrap(),
                );
                assert!(lib.tag_objects("Nope", &[text]).is_err());
                // The failed action left nothing behind, not even the new tag
                assert!(lib.storage().all_tags().unwrap().is_empty());

                lib.create_tag("Red").unwrap();
                assert!(lib.create_tag("red").is_err());
                assert!(lib.create_tag("   ").is_err());
                lib.create_tag("Blue").unwrap();
                let blue = lib
                    .storage()
                    .all_tags()
                    .unwrap()
                    .into_iter()
                    .find(|tag| tag.name == "Blue")
                    .unwrap()
                    .id;
                assert!(lib.rename_tag(blue, "RED").is_err());
                // Changing only the case of its own name is fine
                lib.rename_tag(blue, "BLUE").unwrap();
                assert_eq!(lib.storage().tag(blue).unwrap().unwrap().name, "BLUE");
            }

            #[test]
            fn copies_keep_their_tags_and_dissolving_a_tagged_space_undoes_cleanly() {
                let mut lib = library();
                let (a, a_placement) = created(
                    &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                        .unwrap(),
                );
                lib.tag_objects("Keep", &[a]).unwrap();
                lib.copy_placements(&[PlacementMove {
                    placement: a_placement,
                    space: ROOT_ID,
                    rect: rect(200.0, 0.0, 100.0, 100.0),
                }])
                .unwrap();
                let tag = lib.storage().all_tags().unwrap()[0].id;
                assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);

                lib.dissolve_space(a_placement).unwrap();
                assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 1);
                lib.undo().unwrap();
                assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);
            }

            #[test]
            fn restoring_bad_data_changes_nothing() {
                let mut lib = library();
                lib.create_space(ROOT_ID, "Keep", rect(0.0, 0.0, 10.0, 10.0))
                    .unwrap();
                let before = lib.snapshot().unwrap();

                // No global space
                assert!(lib.restore(Vec::new(), Vec::new()).is_err());

                // A placement in a space that does not exist
                let mut placements = before.placements.clone();
                placements[0].space = legacy_id(999);
                let error = lib.restore(before.objects.clone(), placements).unwrap_err();
                assert_eq!(error, EditError::Missing(legacy_id(999)));

                // A color that is not a color
                let mut objects = before.objects.clone();
                objects[0].background = Some("red".into());
                let error = lib.restore(objects, before.placements.clone()).unwrap_err();
                assert_eq!(error, EditError::InvalidColor("red".into()));

                assert_eq!(lib.snapshot().unwrap(), before);
            }
        }
    };
}

library_tests!(memory, MemoryStorage, MemoryStorage::new());
library_tests!(sqlite, SqliteStorage, SqliteStorage::in_memory().unwrap());
