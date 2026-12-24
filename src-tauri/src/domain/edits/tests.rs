use super::*;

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
    let object = Object::new(2, ObjectKind::Space, "A");
    let placement = Placement {
        id: 3,
        space: 1,
        object: 2,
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
            object: 2,
            from: "A".into(),
            to: "B".into(),
        },
        Edit::SetBackground {
            object: 2,
            from: None,
            to: Some("#112233".into()),
        },
        Edit::SetBorder {
            object: 2,
            from: Some("#112233".into()),
            to: None,
        },
        Edit::SetGrid {
            object: 2,
            from: None,
            to: Some("#445566".into()),
        },
        Edit::SetRect {
            placement: 3,
            from: rect(0.0),
            to: rect(5.0),
        },
        Edit::SetGroup {
            placement: 3,
            from: None,
            to: Some(9),
        },
        Edit::SetSpace {
            placement: 3,
            from: 1,
            to: 4,
        },
        Edit::SetHideInTree {
            object: 2,
            from: false,
            to: true,
        },
        Edit::SetThumbnail {
            object: 2,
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
