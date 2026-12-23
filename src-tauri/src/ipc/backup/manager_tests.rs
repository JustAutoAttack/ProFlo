use super::*;

#[test]
fn a_snapshot_finds_its_pool_only_inside_a_vault() {
    let dir = tempfile::tempdir().unwrap();
    let vault = crate::vault::store::Vault::open(dir.path()).unwrap();
    let inside = vault.snapshot_path("ProFlo-1.pflsnap");
    assert_eq!(pool_beside(&inside).unwrap(), vault.pool_dir());
    assert!(pool_beside(&dir.path().join("ProFlo-1.pflsnap")).is_err());
    assert!(is_snapshot_file(&inside));
    assert!(!is_snapshot_file(Path::new("a.pflob")));
}

#[test]
fn the_update_flow_asks_for_a_before_update_save() {
    use crate::vault::Kind;
    assert_eq!(manual_kind(Some("preUpdate")), Kind::PreUpdate);
    assert_eq!(manual_kind(Some("manual")), Kind::Manual);
    assert_eq!(manual_kind(Some("anything else")), Kind::Manual);
    assert_eq!(manual_kind(None), Kind::Manual);
    // Both start pinned, so neither is removed to make room
    assert!(manual_kind(Some("preUpdate")).pinned_by_default());
    assert!(manual_kind(None).pinned_by_default());
}

#[test]
fn only_plain_snapshot_names_pass() {
    assert!(snapshot_name("ProFlo-20261218T143005Z.pflsnap").is_ok());
    assert!(snapshot_name("../ProFlo-1.pflsnap").is_err());
    assert!(snapshot_name("notes.txt").is_err());
}
