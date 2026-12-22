use super::*;

#[test]
fn a_staged_file_keeps_its_name_and_is_cleaned_up() {
    let path = stage_file("Moodboard 01.png", b"x").unwrap();
    assert_eq!(path.file_stem().unwrap(), "Moodboard 01");
    assert!(is_staged(&path));
    remove_staged(&path);
    assert!(!path.exists());
    assert!(!path.parent().unwrap().exists());
}

#[test]
fn two_files_with_the_same_name_do_not_collide() {
    let first = stage_file("a.png", b"1").unwrap();
    let second = stage_file("a.png", b"2").unwrap();
    assert_ne!(first, second);
    assert_eq!(std::fs::read(&first).unwrap(), b"1");
    assert_eq!(std::fs::read(&second).unwrap(), b"2");
    remove_staged(&first);
    remove_staged(&second);
}

#[test]
fn names_are_made_safe() {
    assert_eq!(safe_file_name("../../etc/pass:wd.png"), "pass_wd.png");
    assert_eq!(safe_file_name("C:\\pics\\a.png"), "a.png");
    assert_eq!(safe_file_name("Holiday photo.jpeg "), "Holiday photo.jpeg");
    assert_eq!(safe_file_name(""), "image");
    assert_eq!(safe_file_name("..."), "image");
}

#[test]
fn only_files_inside_the_staging_folder_are_removed() {
    let outside = tempfile::tempdir().unwrap();
    let file = outside.path().join("keep.png");
    std::fs::write(&file, b"x").unwrap();
    remove_staged(&file);
    assert!(file.exists());
}

#[test]
fn a_staged_picture_imports_under_its_own_name() {
    let library = tempfile::tempdir().unwrap();
    let mut png = Vec::new();
    image::RgbaImage::new(4, 4)
        .write_to(&mut Cursor::new(&mut png), ImageFormat::Png)
        .unwrap();
    let staged = stage_file("Sunset.png", &png).unwrap();
    let asset = crate::files::assets::import(&staged, library.path()).unwrap();
    remove_staged(&staged);
    assert_eq!(asset.name, "Sunset");
}
