//! Local crash log and the unclean-exit marker. Nothing here is ever sent anywhere.
//! Paths, secrets, email addresses, media file names and user names are removed from everything
//! written or summarised. Free text such as a title cannot be recognised, so a report is always
//! previewed before it leaves the app.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime};

pub const KEEP_DAYS: u64 = 14;
const MAX_LOG_BYTES: u64 = 5 * 1024 * 1024;
const MARKER: &str = "running.marker";
/// Tags every log line, so an old error is not blamed on the current build.
const VERSION: &str = env!("CARGO_PKG_VERSION");
const MEDIA: &[&str] = &[
    "png", "jpg", "jpeg", "gif", "webp", "bmp", "tif", "tiff", "svg", "psd", "heic", "avif",
    "pflob", "pflop", "mp4", "mov", "mp3", "wav", "txt", "md", "pdf",
];
const SECRET_PREFIXES: &[&str] = &["re_", "sk-", "ghp_", "gho_", "github_pat_", "xkeysib-"];
const SECRET_KEYS: &[&str] = &["token=", "secret=", "password=", "key=", "authorization="];
const OPENERS: &[char] = &['"', '\'', '`', '(', '[', '{', '<'];
const CLOSERS: &[char] = &['"', '\'', '`', ')', ']', '}', '>', ',', ';', ':', '.'];

static LOG_DIR: OnceLock<PathBuf> = OnceLock::new();

/// Whether the previous run ended without a clean exit, until the interface asks.
pub struct Unclean(pub Mutex<bool>);

pub fn logs_dir(app_dir: &Path) -> PathBuf {
    app_dir.join("logs")
}

/// The panic location in our own source, such as `src\app\mod.rs:12`.
fn is_source_location(word: &str) -> bool {
    (word.starts_with("src/") || word.starts_with("src\\")) && word.contains(".rs:")
}

fn is_path_like(word: &str) -> bool {
    let w = word.trim_start_matches(OPENERS).trim_end_matches(CLOSERS);
    if is_source_location(w) {
        return false;
    }
    let lower = w.to_ascii_lowercase();
    if [
        "file:",
        "asset:",
        "asset.localhost",
        "%2f",
        "%5c",
        "/users/",
        "/home/",
        "\\",
    ]
    .iter()
    .any(|mark| lower.contains(mark))
    {
        return true;
    }
    let b = w.as_bytes();
    let has_drive = (0..b.len().saturating_sub(2)).any(|i| {
        b[i].is_ascii_alphabetic()
            && b[i + 1] == b':'
            && b[i + 2] == b'/'
            && (i == 0 || !b[i - 1].is_ascii_alphabetic())
    });
    if has_drive {
        return true;
    }
    let value = w
        .rsplit('=')
        .next()
        .unwrap_or(w)
        .trim_start_matches(OPENERS);
    value.starts_with("~/") || (value.starts_with('/') && value[1..].contains('/'))
}

fn is_media_name(word: &str) -> bool {
    word.trim_end_matches(CLOSERS)
        .rsplit_once('.')
        .is_some_and(|(stem, ext)| {
            !stem.is_empty() && MEDIA.contains(&ext.to_ascii_lowercase().as_str())
        })
}

/// Keeps the scheme and host of a web address, and drops the rest.
fn scrub_url(word: &str) -> Option<String> {
    let lower = word.to_ascii_lowercase();
    let start = lower.find("https://").or_else(|| lower.find("http://"))?;
    if lower.contains("asset.localhost") {
        return None;
    }
    let after = start + word[start..].find("//")? + 2;
    let end = word[after..]
        .find(['/', '?', '#'])
        .map_or(word.len(), |i| after + i);
    let host = word[after..end].rsplit('@').next().unwrap_or("");
    let rest = &word[end..];
    let tail = if rest.trim_end_matches(CLOSERS).len() > 1 {
        "/<removed>"
    } else {
        rest
    };
    Some(format!("{}{host}{tail}", &word[..after]))
}

fn is_secret(word: &str) -> bool {
    let lower = word.to_ascii_lowercase();
    if SECRET_KEYS.iter().any(|key| lower.contains(key)) {
        return true;
    }
    word.split(|c: char| !(c.is_ascii_alphanumeric() || c == '_' || c == '-'))
        .any(|run| {
            let prefixed = run.len() >= 12 && SECRET_PREFIXES.iter().any(|p| run.starts_with(p));
            let blob = run.len() >= 32
                && run.chars().any(|c| c.is_ascii_digit())
                && run.chars().any(|c| c.is_ascii_alphabetic());
            prefixed || blob
        })
}

fn is_email(word: &str) -> bool {
    word.split_once('@')
        .is_some_and(|(user, host)| !user.is_empty() && host.contains('.'))
}

/// Where the quote opened at the start of `text` closes. An apostrophe inside a name does not count.
fn closing_quote(text: &str, quote: char) -> Option<usize> {
    text.char_indices().skip(1).find_map(|(i, c)| {
        let next = text[i + c.len_utf8()..].chars().next();
        (c == quote && next.is_none_or(|n| !n.is_alphanumeric())).then_some(i)
    })
}

/// A path may contain spaces, so an unquoted one takes the rest of the line with it.
fn scrub_line(line: &str) -> String {
    let mut out = String::new();
    let mut rest = line;
    let mut after_bearer = false;
    while !rest.is_empty() {
        let space = rest.find(char::is_whitespace).unwrap_or(rest.len());
        if space == 0 {
            let width = rest.chars().next().map_or(1, char::len_utf8);
            out.push_str(&rest[..width]);
            rest = &rest[width..];
            continue;
        }
        let word = &rest[..space];
        let bearer = after_bearer;
        after_bearer = word.eq_ignore_ascii_case("bearer");

        if let Some(url) = scrub_url(word) {
            out.push_str(&url);
        } else if is_path_like(word) {
            let quote = word
                .char_indices()
                .find(|(_, c)| matches!(c, '"' | '\'' | '`'))
                .filter(|(i, _)| !word[..*i].contains(['/', '\\']));
            if let Some((start, q)) = quote
                && let Some(end) = closing_quote(&rest[start..], q)
            {
                out.push_str(&rest[..=start]);
                out.push_str("<path>");
                out.push(q);
                rest = &rest[start + end + 1..];
                continue;
            }
            out.push_str("<path>");
            if let Some(i) = rest.find(" (os error ") {
                out.push_str(&rest[i..]);
            }
            return out;
        } else if bearer || is_secret(word) {
            out.push_str("<secret>");
        } else if is_email(word) {
            out.push_str("<email>");
        } else if is_media_name(word) {
            out.push_str("<file>");
        } else {
            out.push_str(word);
        }
        rest = &rest[space..];
    }
    out
}

/// Replaces `name` wherever it stands as a whole word, ignoring ASCII case.
fn replace_name(text: &str, name: &str, label: &str) -> String {
    let haystack = text.to_ascii_lowercase();
    let needle = name.to_ascii_lowercase();
    let mut out = String::new();
    let mut last = 0;
    for (start, found) in haystack.match_indices(&needle) {
        let end = start + found.len();
        let before = text[..start].chars().next_back();
        let after = text[end..].chars().next();
        if before.is_some_and(char::is_alphanumeric) || after.is_some_and(char::is_alphanumeric) {
            continue;
        }
        out.push_str(&text[last..start]);
        out.push_str(label);
        last = end;
    }
    out.push_str(&text[last..]);
    out
}

/// Removes paths, web address details, secrets, email addresses, media file names and `names`.
pub fn scrub_with(text: &str, names: &[(String, &str)]) -> String {
    let lines: String = text
        .split_inclusive('\n')
        .map(|piece| {
            let line = piece.trim_end_matches(['\r', '\n']);
            format!("{}{}", scrub_line(line), &piece[line.len()..])
        })
        .collect();
    names
        .iter()
        .filter(|(name, _)| name.len() >= 3)
        .fold(lines, |out, (name, label)| replace_name(&out, name, label))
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
    if fs::metadata(&path)
        .map(|m| m.len() > MAX_LOG_BYTES)
        .unwrap_or(false)
    {
        let _ = fs::rename(&path, dir.join(format!("proflo-{day}.old.log")));
    }
    let line = format!("{} v{VERSION} [{level}] {}\n", stamp(), scrub(message));
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&path) {
        let _ = file.write_all(line.as_bytes());
    }
}

pub fn log(level: &str, message: &str) {
    match LOG_DIR.get() {
        Some(dir) => write_line(dir, level, message),
        None => eprintln!("v{VERSION} [{level}] {}", scrub(message)),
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
        // The location comes first so a path in the message cannot take it with it
        log("PANIC", &format!("at {location}: {message}\n{backtrace}"));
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
mod tests;
