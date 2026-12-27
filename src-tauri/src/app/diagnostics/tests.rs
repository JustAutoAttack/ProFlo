use super::*;

#[test]
fn paths_and_names_are_removed() {
    let names = vec![("alice".to_string(), "<user>")];
    let text = "failed to open C:\\Users\\alice\\Pictures\\a.png and /home/alice/x.png for alice";
    let clean = scrub_with(text, &names);
    assert!(!clean.contains("alice"), "{clean}");
    assert!(!clean.contains("Pictures"), "{clean}");
    assert!(!clean.contains("/home"), "{clean}");
    assert!(clean.contains("failed to open"));
}

#[test]
fn ordinary_words_stay() {
    let clean = scrub_with("saved 3 items and/or https://example.com", &[]);
    assert_eq!(clean, "saved 3 items and/or https://example.com");
}

#[test]
fn a_written_line_contains_no_path() {
    let dir = tempfile::tempdir().unwrap();
    write_line(
        dir.path(),
        "ERROR",
        "could not read D:\\Secret\\Stuff\\file.db now",
    );
    let errors = recent_errors(dir.path(), 5);
    assert_eq!(errors.len(), 1);
    assert!(!errors[0].contains("Secret"));
    assert!(errors[0].contains("could not read"));
}

#[test]
fn the_marker_reports_an_unclean_exit_once() {
    let dir = tempfile::tempdir().unwrap();
    assert!(!mark_started(dir.path()));
    assert!(mark_started(dir.path()));
    mark_clean_exit(dir.path());
    assert!(!mark_started(dir.path()));
}

#[test]
fn the_summary_lists_settings_and_errors_without_paths() {
    let text = summary(
        "0.1.0",
        &[("closeToTray", true), ("runOnStartup", false)],
        &["x [ERROR] bad C:\\Users\\bob\\a".to_string()],
    );
    assert!(text.contains("closeToTray: on"));
    assert!(text.contains("runOnStartup: off"));
    assert!(!text.contains("bob"));
}

#[test]
fn paths_with_spaces_are_removed_whole() {
    let clean = scrub_with(
        r"cannot read C:\Users\John Smith\Client Work\logo final.png (os error 2)",
        &[],
    );
    assert_eq!(clean, "cannot read <path> (os error 2)");
    let clean = scrub_with("open /Users/jo/My Art/secret plan", &[]);
    assert_eq!(clean, "open <path>");
}

#[test]
fn a_quoted_path_keeps_the_rest_of_the_line() {
    let clean = scrub_with(r#"open "D:\A B\c.png" failed"#, &[]);
    assert_eq!(clean, r#"open "<path>" failed"#);
    let clean = scrub_with(r"open 'C:\Users\O'Brien\My Art' failed", &[]);
    assert_eq!(clean, "open '<path>' failed");
}

#[test]
fn disguised_paths_are_removed() {
    for text in [
        "path=C:/Users/x/a",
        "file:///C:/Work/a",
        "http://asset.localhost/C%3A%5CWork%5Ca",
        r"Pictures\Client\a",
        "~/Work/a",
    ] {
        assert_eq!(scrub_with(text, &[]), "<path>", "{text}");
    }
}

#[test]
fn secrets_emails_and_file_names_are_removed() {
    let clean = scrub_with(
        "Bearer abc123 key=xyz ghp_abcdefghij1234 me@example.com moodboard.PNG",
        &[],
    );
    assert_eq!(clean, "Bearer <secret> <secret> <secret> <email> <file>");
}

#[test]
fn web_addresses_keep_only_the_host() {
    let clean = scrub_with(
        "got https://me:pw@example.com/a/b?t=1 and https://example.com",
        &[],
    );
    assert_eq!(
        clean,
        "got https://example.com/<removed> and https://example.com"
    );
}

#[test]
fn names_match_whole_words_in_any_case() {
    let names = vec![("Sam".to_string(), "<user>")];
    assert_eq!(
        scrub_with("SAM saved the same", &names),
        "<user> saved the same"
    );
}

#[test]
fn our_source_location_and_line_breaks_stay() {
    let text = "boom at src\\app\\mod.rs:12\nnext and/or line\n";
    assert_eq!(scrub_with(text, &[]), text);
}

#[test]
fn every_line_carries_the_version() {
    let dir = tempfile::tempdir().unwrap();
    write_line(dir.path(), "ERROR", "first");
    write_line(dir.path(), "PANIC", "second");
    let tag = format!(" v{} [", env!("CARGO_PKG_VERSION"));
    let errors = recent_errors(dir.path(), 5);
    assert_eq!(errors.len(), 2);
    assert!(errors.iter().all(|line| line.contains(&tag)), "{errors:?}");
}
