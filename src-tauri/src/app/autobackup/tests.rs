use super::*;
use serde_json::json;

fn plan(value: Value) -> Plan {
    plan_from(value.as_object().unwrap())
}

#[test]
fn the_defaults_are_on_hourly_keeping_ten_with_room_to_grow() {
    assert_eq!(
        plan(json!({})),
        Plan {
            enabled: true,
            interval: 3600,
            keep: 10,
            limit: UNLIMITED,
            target: UNLIMITED,
        }
    );
}

#[test]
fn saved_choices_are_read_and_kept_inside_sensible_limits() {
    let read = plan(json!({
        "autoBackup": false, "autoBackupMinutes": 30, "autoBackupKeep": 5,
        "backupLimitMb": 2000, "backupTargetMb": 1500
    }));
    assert_eq!(
        read,
        Plan {
            enabled: false,
            interval: 1800,
            keep: 5,
            limit: UNLIMITED,
            target: UNLIMITED,
        }
    );
    let wild = plan(json!({
        "autoBackupMinutes": 1, "autoBackupKeep": 5000,
        "backupLimitMb": 1, "backupTargetMb": 99999
    }));
    assert_eq!(wild.interval, 5 * 60);
    assert_eq!(wild.keep, 10);
    assert_eq!(wild.limit, UNLIMITED);
    assert_eq!(wild.target, UNLIMITED);
    let odd = plan(json!({"autoBackupMinutes": "soon", "autoBackupKeep": -3}));
    assert_eq!((odd.interval, odd.keep), (3600, 10));
}

#[test]
fn a_saved_size_limit_is_ignored() {
    let small = plan(json!({"backupLimitMb": 100}));
    assert_eq!(small.limit, UNLIMITED);
    assert_eq!(small.target, UNLIMITED);
}

#[test]
fn a_backup_is_due_only_when_on_changed_and_the_interval_has_passed() {
    let on = plan(json!({}));
    assert!(is_due(&on, 10_000, None, true));
    assert!(is_due(&on, 10_000, Some(10_000 - 3600), true));
    assert!(!is_due(&on, 10_000, Some(10_000 - 3599), true));
    // Nothing changed: an idle library does not fill the folder
    assert!(!is_due(&on, 10_000, Some(0), false));
    assert!(!is_due(
        &plan(json!({"autoBackup": false})),
        10_000,
        None,
        true
    ));
}

#[test]
fn the_copy_name_has_the_documented_shape() {
    let name = file_name();
    assert!(
        name.starts_with("ProFlo-") && name.ends_with(".pflob"),
        "{name}"
    );
    // ProFlo-YYYY-MM-DD-HHMM.pflob
    assert_eq!(name.len(), "ProFlo-2026-12-16-1430.pflob".len());
}
