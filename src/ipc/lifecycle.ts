import { invoke, listen } from ".";

export function logUiError(message: string): Promise<void> {
  return invoke<void>("log_ui_error", { message });
}

/** True once if the last run did not exit cleanly. */
export function takeUncleanExit(): Promise<boolean> {
  return invoke<boolean>("take_unclean_exit");
}

/** True once, the first time the window returns after hiding to the tray. */
export function takeTrayNotice(): Promise<boolean> {
  return invoke<boolean>("take_tray_notice");
}

export function openLogsFolder(): Promise<void> {
  return invoke<void>("open_logs_folder");
}

export function diagnosticsSummary(): Promise<string> {
  return invoke<string>("diagnostics_summary");
}

export function setRunOnStartup(enabled: boolean): Promise<void> {
  return invoke<void>("set_run_on_startup", { enabled });
}

export function onTrayCheckUpdates(callback: () => void): Promise<() => void> {
  return listen("tray-check-updates", callback);
}
