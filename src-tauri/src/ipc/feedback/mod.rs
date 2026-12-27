//! Builds a feedback report and the `mailto:` address that opens it. Nothing here sends anything.
//! The destination is fixed here, so the interface can never choose a recipient.

pub mod commands;

use serde::{Deserialize, Serialize};

/// Set at build time from `PROFLO_FEEDBACK_EMAIL` (see `build.rs`).
const RECIPIENT: &str = env!("PROFLO_FEEDBACK_EMAIL");

/// Raise this when a field is renamed, removed or changes meaning.
const SCHEMA_VERSION: u32 = 1;
/// A script reads what lies between these, so signatures and replies do no harm.
const BEGIN: &str = "# --- proflo feedback begin ---";
const END: &str = "# --- proflo feedback end ---";

/// The area that asks the person to say what they mean.
const OTHER: &str = "other";

const MAX_TITLE: usize = 120;
const MAX_OTHER: usize = 80;
const MAX_DESCRIPTION: usize = 4000;
const MAX_STEPS: usize = 2000;
pub const MAX_ERRORS: usize = 5;
const MAX_ERROR: usize = 200;
/// Longer addresses are cut off or refused by some systems and mail clients.
const MAX_URL: usize = 1900;
const TOO_LONG: &str =
    "The report was too long to fill in here. Use \"Copy report\" in ProFlo and paste it below.";

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Bug,
    Improvement,
    NewFeature,
    Idea,
}

impl Kind {
    fn label(self) -> &'static str {
        match self {
            Kind::Bug => "bug",
            Kind::Improvement => "improvement",
            Kind::NewFeature => "new feature",
            Kind::Idea => "idea",
        }
    }
}

/// A part of ProFlo a report can be tagged with.
#[derive(Debug, Clone, Copy, Serialize)]
pub struct Area {
    /// Written into the report. Keep it stable so scripts can rely on it.
    pub id: &'static str,
    /// Shown beside the checkbox.
    pub label: &'static str,
}

const fn area(id: &'static str, label: &'static str) -> Area {
    Area { id, label }
}

/// The one list to edit when features are added or renamed.
pub const AREAS: &[Area] = &[
    area("canvas", "Canvas and drawing"),
    area("content", "Import and content"),
    area("editing", "Editing"),
    area("navigation", "Navigation and tree"),
    area("organization", "Tags, search and layout"),
    area("workspaces", "Panels and viewports"),
    area("saving", "Saving and undo"),
    area("trash", "Trash and delete"),
    area("backup", "Backup and export"),
    area("appearance", "Look and feel"),
    area("settings", "Settings"),
    area("app", "Updates, startup and tray"),
    area("other", "Something else"),
];

/// What the person filled in.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Draft {
    pub kind: Kind,
    pub title: String,
    pub description: String,
    #[serde(default)]
    pub steps: String,
    /// Ids from `AREAS`. May be empty.
    #[serde(default)]
    pub areas: Vec<String>,
    /// What "Something else" means. Ignored unless that area is ticked.
    #[serde(default)]
    pub other_area: String,
}

/// What the app adds to every report. `recent_errors` must already be scrubbed.
#[derive(Debug, Clone)]
pub struct Diagnostics {
    pub app_version: String,
    pub os: String,
    pub arch: String,
    pub recent_errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    pub recipient: String,
    pub subject: String,
    /// The full report, for the preview and "Copy report".
    pub text: String,
    pub url: String,
    /// False when the email holds only a note asking for the copied report.
    pub fits: bool,
}

/// The layout of the TOML. Plain values must come before tables.
#[derive(Serialize)]
struct Document {
    schema_version: u32,
    feedback: Feedback,
    diagnostics: DiagnosticsTable,
}

#[derive(Serialize)]
struct Feedback {
    kind: &'static str,
    areas: Vec<&'static str>,
    other_area: String,
    title: String,
    description: String,
    steps: String,
}

#[derive(Serialize)]
struct DiagnosticsTable {
    date: String,
    app_version: String,
    os: String,
    arch: String,
    recent_errors: Vec<String>,
}

/// Normalises line breaks, removes other control characters and caps the length.
fn clean(input: &str, max: usize) -> String {
    let text: String = input
        .replace("\r\n", "\n")
        .chars()
        .filter(|c| !c.is_control() || *c == '\n' || *c == '\t')
        .collect();
    text.trim()
        .chars()
        .take(max)
        .collect::<String>()
        .trim_end()
        .to_string()
}

/// Percent-encodes everything except unreserved characters, so text cannot add a recipient or
/// header. Line breaks become CRLF, as `mailto:` requires.
fn encode(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for byte in text.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                out.push(char::from(byte));
            }
            b'\n' => out.push_str("%0D%0A"),
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

fn mailto(subject: &str, body: &str) -> String {
    format!(
        "mailto:{RECIPIENT}?subject={}&body={}",
        encode(subject),
        encode(body)
    )
}

pub fn build(draft: &Draft, diagnostics: &Diagnostics, date: &str) -> Result<Report, String> {
    let title = clean(&draft.title.replace(['\r', '\n', '\t'], " "), MAX_TITLE);
    let description = clean(&draft.description, MAX_DESCRIPTION);
    if title.is_empty() {
        return Err("Add a title.".to_string());
    }
    if description.is_empty() {
        return Err("Add a description.".to_string());
    }

    let kind = draft.kind.label();
    let subject = format!("[ProFlo {kind}] {title}");
    let other_area = if draft.areas.iter().any(|id| id == OTHER) {
        clean(
            &draft.other_area.replace(['\r', '\n', '\t'], " "),
            MAX_OTHER,
        )
    } else {
        String::new()
    };
    let document = Document {
        schema_version: SCHEMA_VERSION,
        feedback: Feedback {
            kind,
            // In list order, without repeats or unknown ids
            areas: AREAS
                .iter()
                .filter(|area| draft.areas.iter().any(|id| id == area.id))
                .map(|area| area.id)
                .collect(),
            other_area,
            title,
            description,
            steps: clean(&draft.steps, MAX_STEPS),
        },
        diagnostics: DiagnosticsTable {
            date: date.to_string(),
            app_version: diagnostics.app_version.clone(),
            os: diagnostics.os.clone(),
            arch: diagnostics.arch.clone(),
            recent_errors: diagnostics
                .recent_errors
                .iter()
                .take(MAX_ERRORS)
                .map(|line| clean(line, MAX_ERROR))
                .collect(),
        },
    };
    let body = toml::to_string_pretty(&document).map_err(|error| error.to_string())?;
    let text = format!("{BEGIN}\n{}\n{END}\n", body.trim_end());

    let mut url = mailto(&subject, &text);
    let fits = url.len() <= MAX_URL;
    if !fits {
        url = mailto(&subject, TOO_LONG);
    }
    Ok(Report {
        recipient: RECIPIENT.to_string(),
        subject,
        text,
        url,
        fits,
    })
}

#[cfg(test)]
mod tests;
