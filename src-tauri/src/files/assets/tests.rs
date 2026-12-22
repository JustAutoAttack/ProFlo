use super::*;

#[test]
fn a_smaller_copy_is_made_once_and_reused() {
    let dir = tempfile::tempdir().unwrap();
    let source = dir.path().join("pic.png");
    image::RgbaImage::new(40, 20).save(&source).unwrap();
    let library = dir.path().join("assets");
    let asset = import(&source, &library).unwrap();
    let copy = variant(&asset, &library, 10).unwrap();
    assert_eq!(image::image_dimensions(&copy).unwrap(), (10, 5));
    assert_eq!(variant(&asset, &library, 10).unwrap(), copy);
}

#[test]
fn a_missing_file_says_what_happened() {
    let dir = tempfile::tempdir().unwrap();
    let error = import(&dir.path().join("gone.png"), dir.path()).unwrap_err();
    assert!(error.contains("moved or deleted"), "{error}");
}
