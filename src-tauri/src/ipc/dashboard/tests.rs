use super::*;

#[test]
fn a_folder_size_counts_nested_files() {
    let dir = tempfile::tempdir().unwrap();
    fs::write(dir.path().join("a"), b"abc").unwrap();
    fs::create_dir(dir.path().join("sub")).unwrap();
    fs::write(dir.path().join("sub").join("b"), b"de").unwrap();
    assert_eq!(folder_bytes(dir.path()), 5);
    assert_eq!(folder_bytes(&dir.path().join("missing")), 0);
}
