//! Auto-backup: on by default, every hour, only if something changed since the last backup,
//! keeping the newest N. Runs on its own thread, and once more before the app quits.

use crate::ipc::backup::{
    BACKUP_REVISION_KEY, app_settings, backup_into_folder, current_folder, now,
};
use crate::ipc::dashboard::LAST_BACKUP_KEY;
use crate::ipc::library::SharedLibrary;
use serde_json::{Map, Value};
use std::fs;
use std::path::Path;
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

const DEFAULT_MINUTES: u64 = 60;
const MIN_MINUTES: u64 = 5;
const MAX_MINUTES: u64 = 24 * 60;
const DEFAULT_KEEP: u64 = 10;
const MAX_KEEP: u64 = 100;

/// Only one backup is written at a time, and quitting waits for one that is running.
static RUNNING: Mutex<()> = Mutex::new(());

pub fn running() -> MutexGuard<'static, ()> {
    RUNNING.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[derive(Debug, Clone, PartialEq)]
pub struct Plan {
    pub enabled: bool,
    /// Seconds between backups.
    pub interval: u64,
    pub keep: usize,
}

/// Reads the auto-backup preferences from the saved app settings. A missing or odd value
/// means the default.
pub fn plan_from(settings: &Map<String, Value>) -> Plan {
    let enabled = settings
        .get("autoBackup")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let minutes = settings
        .get("autoBackupMinutes")
        .and_then(Value::as_u64)
        .unwrap_or(DEFAULT_MINUTES)
        .clamp(MIN_MINUTES, MAX_MINUTES);
    let keep = settings
        .get("autoBackupKeep")
        .and_then(Value::as_u64)
        .unwrap_or(DEFAULT_KEEP)
        .clamp(1, MAX_KEEP);
    Plan {
        enabled,
        interval: minutes * 60,
        keep: keep as usize,
    }
}

/// A backup is due when it is on, something changed since the last one, and the interval has
/// passed. An idle library never fills the folder.
pub fn is_due(plan: &Plan, now: u64, last: Option<u64>, changed: bool) -> bool {
    plan.enabled
        && changed
        && last.is_none_or(|last| now.saturating_sub(last) >= plan.interval)
}

/// `ProFlo-2026-12-16-1430.pflob`, in local time.
pub fn file_name() -> String {
    format!(
        "ProFlo-{}.pflob",
        chrono::Local::now().format("%Y-%m-%d-%H%M")
    )
}

fn is_auto_name(name: &str) -> bool {
    name.starts_with("ProFlo-") && name.ends_with(".pflob")
}

/// The auto-backup files beyond the newest `keep`. Names sort by date, so newest is last.
pub fn excess(mut names: Vec<String>, keep: usize) -> Vec<String> {
    names.retain(|name| is_auto_name(name));
    names.sort_by(|a, b| b.cmp(a));
    names.split_off(keep.min(names.len()))
}

/// Deletes the oldest auto-backups. Other files in the folder, such as the safety copies made
/// before a restore, are left alone.
pub fn prune(folder: &Path, keep: usize) {
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };
    let names: Vec<String> = entries
        .flatten()
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect();
    for name in excess(names, keep) {
        let _ = fs::remove_file(folder.join(name));
    }
}

/// A backup that was killed half-written leaves only a `.tmp` file, never a valid-looking one.
/// Clears those out.
fn clear_partials(folder: &Path) {
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.starts_with("ProFlo-") && name.ends_with(".pflob.tmp") {
            let _ = fs::remove_file(entry.path());
        }
    }
}

/// The plan, when the last backup was made, and whether anything changed since.
fn read_state(app: &AppHandle) -> Option<(Plan, Option<u64>, bool)> {
    let state = app.state::<SharedLibrary>();
    let library = state.lock().ok()?;
    let plan = plan_from(&app_settings(&library));
    let last = library
        .setting(LAST_BACKUP_KEY)
        .ok()
        .flatten()
        .and_then(|text| text.parse().ok());
    let revision = library.revision().ok()?;
    let saved: u64 = library
        .setting(BACKUP_REVISION_KEY)
        .ok()
        .flatten()
        .and_then(|text| text.parse().ok())
        .unwrap_or(0);
    Some((plan, last, revision != saved))
}

pub fn due_now(app: &AppHandle) -> bool {
    match read_state(app) {
        Some((plan, last, changed)) => is_due(&plan, now(), last, changed),
        None => false,
    }
}

fn tick(app: &AppHandle, failed_at: &mut Option<u64>) {
    let _running = running();
    let Some((plan, last, changed)) = read_state(app) else {
        return;
    };
    let now = now();
    if !is_due(&plan, now, last, changed) {
        return;
    }
    // After a failure, wait a whole interval before trying again, so a missing folder
    // does not raise a new notice every half minute
    if failed_at.is_some_and(|at| now.saturating_sub(at) < plan.interval) {
        return;
    }
    match backup_into_folder(app) {
        Ok(_) => {
            *failed_at = None;
            let _ = app.emit("backup-done", ());
        }
        Err(message) => {
            *failed_at = Some(now);
            let _ = app.emit("backup-error", format!("Auto-backup failed: {message}"));
        }
    }
}

/// Starts the background thread. It checks every half minute and does the work off the
/// interface's threads.
pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        if let Some(folder) = current_folder(&app) {
            clear_partials(&folder);
        }
        let mut failed_at = None;
        std::thread::sleep(Duration::from_secs(20));
        loop {
            tick(&app, &mut failed_at);
            std::thread::sleep(Duration::from_secs(30));
        }
    });
}

/// Called when the window is closing: waits for a backup that is running, then makes one if
/// one is due. A failure here cannot be shown, and must not stop the app from quitting.
pub fn backup_before_quit(app: &AppHandle) {
    let _running = running();
    if due_now(app) {
        if let Err(message) = backup_into_folder(app) {
            eprintln!("backup before quitting failed: {message}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn plan(value: Value) -> Plan {
        plan_from(value.as_object().unwrap())
    }

    #[test]
    fn the_defaults_are_on_hourly_keeping_ten() {
        assert_eq!(
            plan(json!({})),
            Plan {
                enabled: true,
                interval: 3600,
                keep: 10
            }
        );
    }

    #[test]
    fn saved_choices_are_read_and_kept_inside_sensible_limits() {
        let read = plan(json!({"autoBackup": false, "autoBackupMinutes": 30, "autoBackupKeep": 5}));
        assert_eq!(
            read,
            Plan {
                enabled: false,
                interval: 1800,
                keep: 5
            }
        );
        let wild = plan(json!({"autoBackupMinutes": 1, "autoBackupKeep": 5000}));
        assert_eq!(wild.interval, 5 * 60);
        assert_eq!(wild.keep, 100);
        let odd = plan(json!({"autoBackupMinutes": "soon", "autoBackupKeep": -3}));
        assert_eq!((odd.interval, odd.keep), (3600, 10));
    }

    #[test]
    fn a_backup_is_due_only_when_on_changed_and_the_interval_has_passed() {
        let on = plan(json!({}));
        assert!(is_due(&on, 10_000, None, true));
        assert!(is_due(&on, 10_000, Some(10_000 - 3600), true));
        assert!(!is_due(&on, 10_000, Some(10_000 - 3599), true));
        // Nothing changed: an idle library does not fill the folder
        assert!(!is_due(&on, 10_000, Some(0), false));
        assert!(!is_due(&plan(json!({"autoBackup": false})), 10_000, None, true));
    }

    #[test]
    fn the_oldest_backups_beyond_the_number_to_keep_are_chosen() {
        let names = vec![
            "ProFlo-2026-12-14-0900.pflob".to_string(),
            "ProFlo-2026-12-16-1430.pflob".to_string(),
            "ProFlo-2026-12-15-1000.pflob".to_string(),
            "before-restore-2026-12-16-143000.pflob".to_string(),
            "notes.txt".to_string(),
        ];
        assert_eq!(
            excess(names.clone(), 2),
            vec!["ProFlo-2026-12-14-0900.pflob".to_string()]
        );
        assert!(excess(names, 5).is_empty());
    }

    #[test]
    fn pruning_deletes_only_old_auto_backups() {
        let dir = tempfile::tempdir().unwrap();
        for name in [
            "ProFlo-2026-12-14-0900.pflob",
            "ProFlo-2026-12-15-1000.pflob",
            "ProFlo-2026-12-16-1430.pflob",
            "before-restore-2026-12-16-143000.pflob",
        ] {
            fs::write(dir.path().join(name), b"x").unwrap();
        }
        prune(dir.path(), 2);
        assert!(!dir.path().join("ProFlo-2026-12-14-0900.pflob").exists());
        assert!(dir.path().join("ProFlo-2026-12-15-1000.pflob").exists());
        assert!(dir.path().join("before-restore-2026-12-16-143000.pflob").exists());
    }

    #[test]
    fn half_written_files_are_cleared_and_real_ones_are_not() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("ProFlo-2026-12-16-1430.pflob.tmp"), b"x").unwrap();
        fs::write(dir.path().join("ProFlo-2026-12-16-1400.pflob"), b"x").unwrap();
        clear_partials(dir.path());
        assert!(!dir.path().join("ProFlo-2026-12-16-1430.pflob.tmp").exists());
        assert!(dir.path().join("ProFlo-2026-12-16-1400.pflob").exists());
    }

    #[test]
    fn the_file_name_has_the_documented_shape() {
        let name = file_name();
        assert!(is_auto_name(&name), "{name}");
        // ProFlo-YYYY-MM-DD-HHMM.pflob
        assert_eq!(name.len(), "ProFlo-2026-12-16-1430.pflob".len());
    }
}
