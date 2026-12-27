use super::*;
use std::io::Cursor;

fn header(format: &str) -> Header<'_> {
    Header {
        format,
        format_version: 1,
        app_version: "0.1.0",
        created_at: 7,
        counts: Counts::default(),
    }
}

fn written(entries: &[(&str, Vec<u8>)]) -> Vec<u8> {
    write(
        Cursor::new(Vec::new()),
        header("proflo-backup"),
        entries,
        &[],
        Path::new("."),
        true,
    )
    .unwrap()
    .into_inner()
}

#[test]
fn the_manifest_comes_first_and_entries_round_trip() {
    let bytes = written(&[("a.json", b"{}".to_vec())]);
    let mut zip = ZipArchive::new(Cursor::new(bytes.clone())).unwrap();
    assert_eq!(zip.by_index(0).unwrap().name(), MANIFEST);
    assert!(zip.by_name(ASSETS_DIR).is_ok());

    let mut file = open(Cursor::new(bytes), "proflo-backup", 1, "backup").unwrap();
    assert_eq!(file.manifest.created_at, 7);
    assert_eq!(file.entry("a.json").unwrap(), b"{}".to_vec());
}

#[test]
fn a_changed_entry_is_detected() {
    let options = SimpleFileOptions::default();
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    zip.start_file(MANIFEST, options).unwrap();
    zip.write_all(
        br#"{"format":"proflo-backup","formatVersion":1,"appVersion":"1","createdAt":0,
             "checksums":{"a.json":"00"}}"#,
    )
    .unwrap();
    zip.start_file("a.json", options).unwrap();
    zip.write_all(b"{}").unwrap();
    let bytes = zip.finish().unwrap().into_inner();

    let mut file = open(Cursor::new(bytes), "proflo-backup", 1, "backup").unwrap();
    let error = file.entry("a.json").unwrap_err();
    assert!(error.0.contains("checksum"), "{error}");
}

#[test]
fn an_entry_without_a_checksum_is_refused() {
    let options = SimpleFileOptions::default();
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    zip.start_file(MANIFEST, options).unwrap();
    zip.write_all(
        br#"{"format":"proflo-backup","formatVersion":1,"appVersion":"1","createdAt":0}"#,
    )
    .unwrap();
    zip.start_file("a.json", options).unwrap();
    zip.write_all(b"{}").unwrap();
    let bytes = zip.finish().unwrap().into_inner();

    let mut file = open(Cursor::new(bytes), "proflo-backup", 1, "backup").unwrap();
    let error = file.entry("a.json").unwrap_err();
    assert!(error.0.contains("no checksum"), "{error}");
}

#[test]
fn a_manifest_without_a_format_is_refused() {
    let options = SimpleFileOptions::default();
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    zip.start_file(MANIFEST, options).unwrap();
    zip.write_all(br#"{"formatVersion":1,"appVersion":"1","createdAt":0}"#)
        .unwrap();
    let bytes = zip.finish().unwrap().into_inner();
    assert!(
        open(Cursor::new(bytes), "proflo-backup", 1, "backup")
            .err()
            .is_some()
    );
}

#[test]
fn a_file_of_another_kind_is_refused_whatever_it_is_called() {
    let bytes = write(
        Cursor::new(Vec::new()),
        header("proflo-project"),
        &[],
        &[],
        Path::new("."),
        true,
    )
    .unwrap()
    .into_inner();
    let error = open(Cursor::new(bytes), "proflo-backup", 1, "backup")
        .err()
        .unwrap();
    assert!(error.0.contains("not a ProFlo backup"), "{error}");
}

#[test]
fn a_truncated_file_is_refused() {
    let mut bytes = written(&[("a.json", b"{}".to_vec())]);
    bytes.truncate(bytes.len() / 2);
    let error = open(Cursor::new(bytes), "proflo-backup", 1, "backup")
        .err()
        .unwrap();
    assert!(error.0.contains("not a ProFlo backup"), "{error}");
}

fn with_image(pixels: &[u8]) -> (Vec<u8>, Vec<Asset>, tempfile::TempDir) {
    let from = tempfile::tempdir().unwrap();
    let id = sha256_hex(pixels);
    let file = format!("{id}.png");
    fs::write(from.path().join(&file), pixels).unwrap();
    let assets = vec![Asset {
        id,
        name: "a".into(),
        file,
        width: 1,
        height: 1,
        source_path: String::new(),
        live: false,
    }];
    let bytes = write(
        Cursor::new(Vec::new()),
        header("proflo-backup"),
        &[],
        &assets,
        from.path(),
        true,
    )
    .unwrap()
    .into_inner();
    (bytes, assets, from)
}

#[test]
fn images_survive_a_round_trip_and_are_stored_not_compressed() {
    let (bytes, assets, _from) = with_image(b"pixels");
    let to = tempfile::tempdir().unwrap();
    check_assets(Cursor::new(bytes.clone()), &assets, true).unwrap();
    extract_assets(Cursor::new(bytes), &assets, to.path()).unwrap();
    assert_eq!(
        fs::read(to.path().join(&assets[0].file)).unwrap(),
        b"pixels"
    );
}

#[test]
fn a_changed_image_is_detected_before_anything_is_written() {
    let (mut bytes, assets, _from) = with_image(b"pixels");
    let at = bytes.windows(6).position(|w| w == b"pixels").unwrap();
    bytes[at + 5] = b'z';
    assert!(check_assets(Cursor::new(bytes.clone()), &assets, true).is_err());
    let to = tempfile::tempdir().unwrap();
    assert!(extract_assets(Cursor::new(bytes), &assets, to.path()).is_err());
    assert!(!to.path().join(&assets[0].file).exists());
}

#[test]
fn a_missing_image_is_detected() {
    let (_, assets, _from) = with_image(b"pixels");
    let bytes = written(&[]);
    let error = check_assets(Cursor::new(bytes), &assets, false).unwrap_err();
    assert!(error.0.contains("missing image"), "{error}");
}
