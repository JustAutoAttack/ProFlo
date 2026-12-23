use super::*;

/// A backup file the app was asked to open, waiting for the interface to ask for it.
pub struct PendingOpen(pub Mutex<Option<String>>);

#[tauri::command]
pub fn take_pending_open(state: State<'_, PendingOpen>) -> Option<String> {
    state.0.lock().ok().and_then(|mut pending| pending.take())
}

/// Called when the system opens a `.pflob` with ProFlo. It only offers the file: the interface
/// shows the Restore dialog, and nothing is restored without a confirmation.
pub(crate) fn offer_file(app: &AppHandle, path: &Path) {
    let known = path.extension().is_some_and(|extension| {
        extension.eq_ignore_ascii_case("pflob") || extension.eq_ignore_ascii_case("pflop")
    });
    if !known {
        return;
    }
    if let Ok(mut pending) = app.state::<PendingOpen>().0.lock() {
        *pending = Some(path.display().to_string());
    }
    let _ = app.emit("open-file", ());
}
