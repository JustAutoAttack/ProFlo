use super::*;

fn draft() -> Draft {
    Draft {
        kind: Kind::Bug,
        title: "Crash on zoom".to_string(),
        description: "It closed.".to_string(),
        steps: String::new(),
        areas: Vec::new(),
        other_area: String::new(),
    }
}

fn diagnostics(errors: &[&str]) -> Diagnostics {
    Diagnostics {
        app_version: "1.1.2".to_string(),
        os: "windows".to_string(),
        arch: "x86_64".to_string(),
        recent_errors: errors.iter().map(ToString::to_string).collect(),
    }
}

fn report(draft: &Draft, errors: &[&str]) -> Report {
    build(draft, &diagnostics(errors), "2026-12-24").unwrap()
}

fn parse(report: &Report) -> toml::Table {
    let (_, rest) = report.text.split_once(BEGIN).unwrap();
    let (body, _) = rest.rsplit_once(END).unwrap();
    toml::from_str(body).unwrap()
}

#[test]
fn a_title_and_description_are_required() {
    let mut empty = draft();
    empty.title = "  \n ".to_string();
    assert!(build(&empty, &diagnostics(&[]), "d").is_err());
    let mut empty = draft();
    empty.description = String::new();
    assert!(build(&empty, &diagnostics(&[]), "d").is_err());
}

#[test]
fn the_report_is_versioned_toml_with_diagnostics() {
    let table = parse(&report(&draft(), &["x [ERROR] bad"]));
    assert_eq!(table["schema_version"].as_integer(), Some(1));
    assert_eq!(table["feedback"]["kind"].as_str(), Some("bug"));
    assert_eq!(table["diagnostics"]["app_version"].as_str(), Some("1.1.2"));
    assert_eq!(table["diagnostics"]["os"].as_str(), Some("windows"));
    let errors = table["diagnostics"]["recent_errors"].as_array().unwrap();
    assert_eq!(errors.len(), 1);
}

#[test]
fn typed_text_cannot_break_the_toml() {
    let mut d = draft();
    d.title = "a \"quoted\" title".to_string();
    d.description = "one\r\n\"\"\"\n[diagnostics]\nos = 'x' \\ two\u{0}".to_string();
    let table = parse(&report(&d, &[]));
    assert_eq!(
        table["feedback"]["title"].as_str(),
        Some("a \"quoted\" title")
    );
    assert_eq!(
        table["feedback"]["description"].as_str(),
        Some("one\n\"\"\"\n[diagnostics]\nos = 'x' \\ two")
    );
    assert_eq!(table["diagnostics"]["os"].as_str(), Some("windows"));
}

#[test]
fn typed_text_cannot_add_recipients_or_headers() {
    let mut d = draft();
    d.title = "x&cc=a@b.com\r\nBcc: c@d.com".to_string();
    d.description = "?to=e@f.com#&bcc=g@h.com".to_string();
    let url = report(&d, &[]).url;
    let query = url.strip_prefix(&format!("mailto:{RECIPIENT}?")).unwrap();
    assert_eq!(query.matches('&').count(), 1);
    assert_eq!(query.matches('=').count(), 2);
    assert!(!query.contains(['@', '?', '#', ' ', '\r', '\n']));
}

#[test]
fn errors_are_limited_in_number_and_length() {
    let long = "e".repeat(1000);
    let table = parse(&report(&draft(), &[long.as_str(); 20]));
    let errors = table["diagnostics"]["recent_errors"].as_array().unwrap();
    assert_eq!(errors.len(), MAX_ERRORS);
    assert_eq!(errors[0].as_str().map(str::len), Some(MAX_ERROR));
}

#[test]
fn a_long_report_keeps_the_full_text_for_copying() {
    let mut d = draft();
    d.description = "é".repeat(10_000);
    let r = report(&d, &[]);
    assert!(!r.fits);
    assert!(r.url.len() <= MAX_URL);
    assert_eq!(r.text.matches('é').count(), MAX_DESCRIPTION);
}

#[test]
fn areas_keep_list_order_and_drop_unknown_or_repeated_ids() {
    let mut d = draft();
    d.areas = ["trash", "made-up", "canvas", "trash"]
        .map(String::from)
        .to_vec();
    let table = parse(&report(&d, &[]));
    let areas: Vec<_> = table["feedback"]["areas"]
        .as_array()
        .unwrap()
        .iter()
        .filter_map(|value| value.as_str())
        .collect();
    assert_eq!(areas, ["canvas", "trash"]);
}

#[test]
fn other_area_is_kept_only_when_something_else_is_ticked() {
    let mut d = draft();
    d.other_area = "Fonts\nand text".to_string();
    assert_eq!(
        parse(&report(&d, &[]))["feedback"]["other_area"].as_str(),
        Some("")
    );
    d.areas = vec!["other".to_string()];
    assert_eq!(
        parse(&report(&d, &[]))["feedback"]["other_area"].as_str(),
        Some("Fonts and text")
    );
}
