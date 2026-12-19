//! Auto-backup: on by default, every hour, only if something changed since the last backup.
//! Each backup is a snapshot in the Vault (see `vault`). Runs on its own thread, and once
//! more before the app quits.
//!
//! What counts as "the last backup" is read from the backup folder's own marker, so pointing
//! ProFlo at a new drive always makes a first backup there.

use crate::ipc::backup::{app_settings, backup_folder, backup_into_folder, current_folder, now};
use crate::ipc::library::SharedLibrary;
use crate::vault::prune::MAX_KEEP;
use crate::vault::store::{self, Vault};
use serde_json::{Map, Value};
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

const DEFAULT_MINUTES: u64 = 60;
const MIN_MINUTES: u64 = 5;
const MAX_MINUTES: u64 = 24 * 60;
const DEFAULT_KEEP: u64 = MAX_KEEP as u64;

/// Auto-saves are limited by count, never by size. Large enough to never matter, small
/// enough that adding to it cannot overflow.
const UNLIMITED: u64 = u64::MAX / 4;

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
    /// Most unpinned auto-backups to hold.
    pub keep: usize,
    /// Size cap in bytes. Always effectively unlimited: auto-saves are limited by count only.
    pub limit: u64,
    /// Pruning trims down to this, in bytes. Never above the limit.
    pub target: u64,
}

/// Reads the backup policy from the saved app settings. A missing or odd value means the
/// default. These keys live in `settings.local`, which is all Rust reads.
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
        .clamp(1, MAX_KEEP as u64);
    Plan {
        enabled,
        interval: minutes * 60,
        keep: keep as usize,
        limit: UNLIMITED,
        target: UNLIMITED,
    }
}

/// A backup is due when it is on, something changed since the last one, and the interval has
/// passed. An idle library never fills the folder.
pub fn is_due(plan: &Plan, now: u64, last: Option<u64>, changed: bool) -> bool {
    plan.enabled
        && changed
        && last.is_none_or(|last| now.saturating_sub(last) >= plan.interval)
}

/// `ProFlo-2026-12-16-1430.pflob`, in local time. The default name for "Save a copy".
pub fn file_name() -> String {
    format!(
        "ProFlo-{}.pflob",
        chrono::Local::now().format("%Y-%m-%d-%H%M")
    )
}

/// The plan, when the last backup into the current folder was made, and whether anything
/// changed since.
fn read_state(app: &AppHandle) -> Option<(Plan, Option<u64>, bool)> {
    let state = app.state::<SharedLibrary>();
    let (plan, revision, folder) = {
        let library = state.lock().ok()?;
        (
            plan_from(&app_settings(&library)),
            library.revision().ok()?,
            backup_folder(app, &library).ok()?,
        )
    };
    let marker = store::marker_in(&folder);
    let last = (marker.last > 0).then_some(marker.last);
    Some((plan, last, revision != marker.revision))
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
            let _ = app.emit("backup-error", format!("Auto-save failed: {message}"));
        }
    }
}

/// Starts the background thread. It checks every half minute and does the work off the
/// interface's threads.
pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        if let Some(vault) = current_folder(&app).and_then(|folder| Vault::existing(&folder)) {
            vault.clear_partials();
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
        assert!(!is_due(&plan(json!({"autoBackup": false})), 10_000, None, true));
    }

    #[test]
    fn the_copy_name_has_the_documented_shape() {
        let name = file_name();
        assert!(name.starts_with("ProFlo-") && name.ends_with(".pflob"), "{name}");
        // ProFlo-YYYY-MM-DD-HHMM.pflob
        assert_eq!(name.len(), "ProFlo-2026-12-16-1430.pflob".len());
    }
}
