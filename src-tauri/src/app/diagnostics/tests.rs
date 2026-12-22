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
fn ordinary_words_and_urls_stay() {
    let clean = scrub_with("saved 3 items and/or https://example.com/a", &[]);
    assert_eq!(clean, "saved 3 items and/or https://example.com/a");
}

#[test]
fn a_written_line_contains_no_path() {
    let dir = tempfile::tempdir().unwrap();
    write_line(dir.path(), "ERROR", "could not read D:\\Secret\\Stuff\\file.db now");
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
