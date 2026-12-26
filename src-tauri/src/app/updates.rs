//! Automatic update checks. They run here, not in a window, so they keep their schedule while
//! ProFlo sits in the tray. They only look: nothing downloads until the person agrees.

use crate::app::{diagnostics, lifecycle};
use std::time::{Duration, SystemTime};
use tauri::menu::MenuItem;
use tauri::{AppHandle, Emitter, Manager, Wry};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_updater::UpdaterExt;

/// How often the schedule is looked at, so turning the setting on takes effect soon.
const TICK: Duration = Duration::from_secs(30);
/// Time between checks that reached the update host.
const EVERY: Duration = Duration::from_secs(6 * 60 * 60);
/// Time until another try after a failed check, such as at sign-in before the network is up.
const RETRY: Duration = Duration::from_secs(5 * 60);
const TIMEOUT: Duration = Duration::from_secs(30);

/// The tray's update entry, renamed once an update is found.
pub struct TrayUpdates(pub MenuItem<Wry>);

fn wait_after(succeeded: bool) -> Duration {
    if succeeded { EVERY } else { RETRY }
}

/// The clock is the wall clock, so time spent asleep counts towards the next check.
fn is_due(next: Option<SystemTime>, now: SystemTime) -> bool {
    next.is_none_or(|next| now >= next)
}

/// A system notification is for when no window is there to show it, once per version.
fn should_notify(
    version: &str,
    announced: Option<&str>,
    window_open: bool,
    allowed: bool,
) -> bool {
    allowed && !window_open && announced != Some(version)
}

fn enabled(app: &AppHandle) -> bool {
    lifecycle::flag(app, "setupDone", false) && lifecycle::flag(app, "checkForUpdates", true)
}

fn window_open(app: &AppHandle) -> bool {
    app.webview_windows().values().any(|window| {
        window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false)
    })
}

/// The newer version, or None if this one is the newest.
async fn newer_version(app: &AppHandle) -> Result<Option<String>, tauri_plugin_updater::Error> {
    let update = app
        .updater_builder()
        .timeout(TIMEOUT)
        .build()?
        .check()
        .await?;
    Ok(update.map(|update| update.version))
}

fn announce(app: &AppHandle, version: &str, announced: &mut Option<String>) {
    if let Some(item) = app.try_state::<TrayUpdates>() {
        let _ = item.0.set_text(format!("Update to {version}…"));
    }
    let open = window_open(app);
    let allowed = lifecycle::flag(app, "updateNotifications", true);
    if should_notify(version, announced.as_deref(), open, allowed) {
        let shown = app
            .notification()
            .builder()
            .title("ProFlo update available")
            .body(format!(
                "Version {version} is ready to download. Open ProFlo from the tray to update."
            ))
            .show();
        if let Err(error) = shown {
            diagnostics::log("WARN", &format!("Update notification failed: {error}"));
        }
    }
    // A version first seen with a window open was announced there. One held back because
    // notifications are off stays unannounced, so turning them on still tells about it.
    if open || allowed {
        *announced = Some(version.to_string());
    }
}

/// Checks at launch and then on a schedule for as long as ProFlo runs, if the setting is on.
pub fn start(app: AppHandle) {
    // Development builds have nothing to update to
    if cfg!(debug_assertions) {
        return;
    }
    std::thread::spawn(move || {
        let mut next: Option<SystemTime> = None;
        let mut announced: Option<String> = None;
        loop {
            if enabled(&app) && is_due(next, SystemTime::now()) {
                let result = tauri::async_runtime::block_on(newer_version(&app));
                next = Some(SystemTime::now() + wait_after(result.is_ok()));
                match result {
                    Ok(version) => {
                        if let Some(version) = &version {
                            announce(&app, version, &mut announced);
                        }
                        // Open windows then show the pill and the time of this check
                        let _ = app.emit("update-checked", version);
                    }
                    Err(error) => {
                        diagnostics::log("WARN", &format!("Update check failed: {error}"));
                    }
                }
            }
            std::thread::sleep(TICK);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_failed_check_is_retried_sooner() {
        assert!(wait_after(false) < wait_after(true));
    }

    #[test]
    fn due_at_launch_and_once_the_time_has_passed() {
        let now = SystemTime::now();
        assert!(is_due(None, now));
        assert!(is_due(Some(now), now));
        assert!(!is_due(Some(now + RETRY), now));
    }

    #[test]
    fn notifies_once_per_version_and_only_without_a_window() {
        assert!(should_notify("1.2.0", None, false, true));
        assert!(!should_notify("1.2.0", None, true, true));
        assert!(!should_notify("1.2.0", Some("1.2.0"), false, true));
        assert!(should_notify("1.2.1", Some("1.2.0"), false, true));
    }

    #[test]
    fn stays_quiet_when_notifications_are_off() {
        assert!(!should_notify("1.2.0", None, false, false));
    }
}
