use super::*;
use crate::domain::model::legacy_id;

#[test]
fn a_tree_reads_from_the_json_the_interface_sends() {
    let json = r#"[{
        "title": "A", "kind": "space",
        "rect": { "x": 0, "y": 0, "width": 10, "height": 10 },
        "children": [{
            "title": "p", "kind": "image", "assetId": "p.jpg",
            "rect": { "x": 1, "y": 2, "width": 3, "height": 4 }
        }]
    }]"#;
    let nodes: Vec<NewNode> = serde_json::from_str(json).unwrap();
    assert_eq!(nodes.len(), 1);
    match &nodes[0].kind {
        NewKind::Space { children } => {
            assert_eq!(children.len(), 1);
            assert_eq!(
                children[0].kind,
                NewKind::Image {
                    asset_id: "p.jpg".into()
                }
            );
        }
        other => panic!("expected a space, got {other:?}"),
    }
}

#[test]
fn a_space_without_children_is_allowed() {
    let json = r#"{ "title": "A", "kind": "space",
        "rect": { "x": 0, "y": 0, "width": 10, "height": 10 } }"#;
    let node: NewNode = serde_json::from_str(json).unwrap();
    assert_eq!(node.kind, NewKind::Space { children: vec![] });
}

#[test]
fn an_object_from_before_colors_existed_still_reads() {
    let json =
        r#"{ "id": "00000000-0000-7000-8000-000000000001", "kind": "space", "title": "Home" }"#;
    let object: Object = serde_json::from_str(json).unwrap();
    assert_eq!(object, Object::new(legacy_id(1), ObjectKind::Space, "Home"));
}

#[test]
fn an_object_writes_its_colors_for_the_interface() {
    let mut object = Object::new(legacy_id(2), ObjectKind::Space, "A");
    object.background = Some("#112233".into());
    let value = serde_json::to_value(&object).unwrap();
    assert_eq!(value["kind"], "space");
    assert_eq!(value["background"], "#112233");
    assert!(value["border"].is_null());
}

#[test]
fn colors_are_checked_and_normalized() {
    assert!(is_valid_color("#a1B2c3"));
    assert!(!is_valid_color("a1b2c3"));
    assert!(!is_valid_color("#abc"));
    assert!(!is_valid_color("#gggggg"));

    assert_eq!(normalize_color("#ABCDEF").as_deref(), Some("#abcdef"));
    assert_eq!(normalize_color(" abc ").as_deref(), Some("#aabbcc"));
    assert_eq!(normalize_color("#FFF").as_deref(), Some("#ffffff"));
    assert_eq!(normalize_color("red"), None);
    assert_eq!(normalize_color("#12345"), None);
    assert_eq!(normalize_color(""), None);
}
