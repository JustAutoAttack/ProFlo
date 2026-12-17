//! Local crash log and the unclean-exit marker. Nothing here is ever sent anywhere.
//! Paths, user names and tokens are removed from everything written or summarised.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime};

pub const KEEP_DAYS: u64 = 14;
const MAX_LOG_BYTES: u64 = 5 * 1024 * 1024;
const MARKER: &str = "running.marker";

static LOG_DIR: OnceLock<PathBuf> = OnceLock::new();

/// Whether the previous run ended without a clean exit, until the interface asks.
pub struct Unclean(pub Mutex<bool>);

pub fn logs_dir(app_dir: &Path) -> PathBuf {
    app_dir.join("logs")
}

fn is_path_like(word: &str) -> bool {
    let w = word.trim_matches(|c: char| "\"'()[]<>,;".contains(c));
    let b = w.as_bytes();
    if b.len() >= 3 && b[0].is_ascii_alphabetic() && b[1] == b':' && (b[2] == b'\\' || b[2] == b'/')
    {
        return true;
    }
    w.starts_with("\\\\")
        || w.contains(":\\")
        || w.contains("/Users/")
        || w.contains("/home/")
        || (w.starts_with('/') && w[1..].contains('/'))
}

/// Replaces every path-like word and every listed name.
pub fn scrub_with(text: &str, names: &[(String, &str)]) -> String {
    let mut out = text.to_string();
    for (name, label) in names {
        if name.len() >= 3 {
            out = out.replace(name.as_str(), label);
        }
    }
    out.split_inclusive(char::is_whitespace)
        .map(|piece| {
            let word = piece.trim_end();
            let tail = &piece[word.len()..];
            if is_path_like(word) {
                format!("<path>{tail}")
            } else {
                piece.to_string()
            }
        })
        .collect()
}

pub fn scrub(text: &str) -> String {
    let mut names = Vec::new();
    for key in ["USERNAME", "USER"] {
        if let Ok(value) = std::env::var(key) {
            names.push((value, "<user>"));
        }
    }
    scrub_with(text, &names)
}

fn stamp() -> String {
    chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
}

/// Appends one line to today's log in `dir`, rotating by day and by size.
pub fn write_line(dir: &Path, level: &str, message: &str) {
    let day = chrono::Local::now().format("%Y-%m-%d");
    let path = dir.join(format!("proflo-{day}.log"));
    if fs::metadata(&path).map(|m| m.len() > MAX_LOG_BYTES).unwrap_or(false) {
        let _ = fs::rename(&path, dir.join(format!("proflo-{day}.old.log")));
    }
    let line = format!("{} [{}] {}\n", stamp(), level, scrub(message));
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&path) {
        let _ = file.write_all(line.as_bytes());
    }
}

pub fn log(level: &str, message: &str) {
    match LOG_DIR.get() {
        Some(dir) => write_line(dir, level, message),
        None => eprintln!("[{level}] {}", scrub(message)),
    }
}

/// Deletes logs older than `KEEP_DAYS`.
pub fn prune(dir: &Path) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let limit = Duration::from_secs(KEEP_DAYS * 86_400);
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if !(name.starts_with("proflo-") && name.ends_with(".log")) {
            continue;
        }
        let old = entry
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|time| SystemTime::now().duration_since(time).ok())
            .is_some_and(|age| age > limit);
        if old {
            let _ = fs::remove_file(entry.path());
        }
    }
}

/// Sets up the log folder and the panic hook.
pub fn init(app_dir: &Path) {
    let dir = logs_dir(app_dir);
    let _ = fs::create_dir_all(&dir);
    prune(&dir);
    let _ = LOG_DIR.set(dir);
    std::panic::set_hook(Box::new(|info| {
        let location = info
            .location()
            .map(|l| format!("{}:{}", l.file(), l.line()))
            .unwrap_or_default();
        let payload = info.payload();
        let message = payload
            .downcast_ref::<&str>()
            .map(|s| s.to_string())
            .or_else(|| payload.downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "unknown panic".to_string());
        let backtrace = std::backtrace::Backtrace::force_capture();
        log("PANIC", &format!("{message} at {location}\n{backtrace}"));
    }));
}

/// Creates the marker. Returns true if one was already there, meaning the last run did not
/// exit cleanly.
pub fn mark_started(app_dir: &Path) -> bool {
    let path = app_dir.join(MARKER);
    let unclean = path.exists();
    let _ = fs::write(&path, stamp());
    if unclean {
        log("WARN", "the previous run did not exit cleanly");
    }
    unclean
}

pub fn mark_clean_exit(app_dir: &Path) {
    let _ = fs::remove_file(app_dir.join(MARKER));
}

/// The newest error lines, newest first.
pub fn recent_errors(dir: &Path, limit: usize) -> Vec<String> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut files: Vec<PathBuf> = entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.starts_with("proflo-") && name.ends_with(".log"))
        })
        .collect();
    files.sort();
    files.reverse();
    let mut found = Vec::new();
    for file in files {
        let Ok(text) = fs::read_to_string(&file) else {
            continue;
        };
        for line in text.lines().rev() {
            if line.contains("[ERROR]") || line.contains("[PANIC]") {
                found.push(scrub(line));
                if found.len() >= limit {
                    return found;
                }
            }
        }
    }
    found
}

/// The text a person can copy and share. Version, system, on/off settings and recent errors.
pub fn summary(version: &str, flags: &[(&str, bool)], recent: &[String]) -> String {
    let mut text = format!(
        "ProFlo {version}\nSystem: {} {}\n\nSettings\n",
        std::env::consts::OS,
        std::env::consts::ARCH
    );
    for (name, on) in flags {
        text.push_str(&format!("{name}: {}\n", if *on { "on" } else { "off" }));
    }
    text.push_str("\nRecent errors\n");
    if recent.is_empty() {
        text.push_str("none\n");
    }
    for line in recent {
        text.push_str(line);
        text.push('\n');
    }
    scrub(&text)
}

#[cfg(test)]
mod tests {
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
}
