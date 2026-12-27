use super::*;

#[test]
fn a_name_says_its_kind_and_only_ours_are_recognized() {
    assert_eq!(
        Kind::from_name("ProFlo-20261218T143005Z.pflsnap"),
        Some(Kind::Auto)
    );
    assert_eq!(
        Kind::from_name("before-restore-20261218T143005Z.pflsnap"),
        Some(Kind::BeforeRestore)
    );
    assert_eq!(
        Kind::from_name("pre-update-1.pflsnap"),
        Some(Kind::PreUpdate)
    );
    assert_eq!(Kind::from_name("notes.txt"), None);
    assert_eq!(Kind::from_name("ProFlo-2026.pflob"), None);
    assert_eq!(Kind::from_name("ProFlo-.pflsnap"), None);
    assert!(Kind::BeforeReset.is_safety() && !Kind::Auto.is_safety());
    assert!(Kind::Manual.pinned_by_default() && !Kind::Auto.pinned_by_default());
}

#[test]
fn names_are_utc_with_seconds_and_never_collide() {
    let mut taken = HashSet::new();
    let first = file_name(Kind::Auto, 0, &taken);
    assert_eq!(first, "ProFlo-19700101T000000Z.pflsnap");
    taken.insert(first);
    let second = file_name(Kind::Auto, 0, &taken);
    assert_eq!(second, "ProFlo-19700101T000000Z-2.pflsnap");
    taken.insert(second);
    assert_eq!(
        file_name(Kind::Auto, 0, &taken),
        "ProFlo-19700101T000000Z-3.pflsnap"
    );
    // A collision name still reads as the same kind
    assert_eq!(
        Kind::from_name("ProFlo-19700101T000000Z-2.pflsnap"),
        Some(Kind::Auto)
    );
}
