use std::env;
use std::fs;

const KEY: &str = "PROFLO_FEEDBACK_EMAIL";
const PLACEHOLDER: &str = "feedback@example.com";

/// The value of `KEY` in the repository's `.env`, if it has one.
fn from_dotenv() -> Option<String> {
    let text = fs::read_to_string("../.env").ok()?;
    text.lines().find_map(|line| {
        let (name, value) = line.trim().split_once('=')?;
        (name.trim() == KEY).then(|| value.trim().trim_matches(['"', '\'']).to_string())
    })
}

/// Bakes the feedback address into the build. A release build must have a real one.
fn feedback_email() {
    println!("cargo:rerun-if-env-changed={KEY}");
    println!("cargo:rerun-if-changed=../.env");

    let release = env::var("PROFILE").is_ok_and(|profile| profile == "release");
    let found = env::var(KEY)
        .ok()
        .filter(|value| !value.trim().is_empty())
        .or_else(from_dotenv)
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    let email = match found {
        Some(email) => email,
        None if release => panic!("{KEY} is not set. Add it to .env or the environment."),
        None => PLACEHOLDER.to_string(),
    };
    let plain = |c: char| c.is_ascii_alphanumeric() || "@._+-".contains(c);
    assert!(
        email.matches('@').count() == 1 && email.chars().all(plain),
        "{KEY} is not a plain email address"
    );
    println!("cargo:rustc-env={KEY}={email}");
}

fn main() {
    feedback_email();
    tauri_build::build()
}
