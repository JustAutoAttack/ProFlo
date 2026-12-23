use super::*;

#[test]
fn returns_a_version() {
    assert!(!app_version().is_empty());
}
