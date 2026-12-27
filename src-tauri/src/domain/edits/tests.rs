use super::*;
use crate::domain::model::legacy_id;

fn rect(x: f64) -> Rect {
    Rect {
        x,
        y: 0.0,
        width: 10.0,
        height: 10.0,
    }
}

#[test]
fn inverse_of_inverse_is_the_original() {
    let object = Object::new(legacy_id(2), ObjectKind::Space, "A");
    let placement = Placement {
        id: legacy_id(3),
        space: legacy_id(1),
        object: legacy_id(2),
        rect: rect(0.0),
        group: None,
        order: 0,
        rotation: 0.0,
        crop: None,
        link_mode: None,
        pile: None,
    };
    let edits = vec![
        Edit::AddObject {
            object: object.clone(),
        },
        Edit::RemoveObject { object },
        Edit::AddPlacement {
            placement: placement.clone(),
        },
        Edit::RemovePlacement { placement },
        Edit::SetTitle {
            object: legacy_id(2),
            from: "A".into(),
            to: "B".into(),
        },
        Edit::SetBackground {
            object: legacy_id(2),
            from: None,
            to: Some("#112233".into()),
        },
        Edit::SetBorder {
            object: legacy_id(2),
            from: Some("#112233".into()),
            to: None,
        },
        Edit::SetGrid {
            object: legacy_id(2),
            from: None,
            to: Some("#445566".into()),
        },
        Edit::SetRect {
            placement: legacy_id(3),
            from: rect(0.0),
            to: rect(5.0),
        },
        Edit::SetGroup {
            placement: legacy_id(3),
            from: None,
            to: Some(legacy_id(9)),
        },
        Edit::SetSpace {
            placement: legacy_id(3),
            from: legacy_id(1),
            to: legacy_id(4),
        },
        Edit::SetHideInTree {
            object: legacy_id(2),
            from: false,
            to: true,
        },
        Edit::SetThumbnail {
            object: legacy_id(2),
            from: ThumbSetting {
                mode: "auto".into(),
                items: vec![],
            },
            to: ThumbSetting {
                mode: "images".into(),
                items: vec!["a".into(), "b".into()],
            },
        },
    ];
    for edit in edits {
        assert_eq!(edit.inverse().inverse(), edit);
    }
}
