import { invoke } from ".";
import { relaunch } from "@tauri-apps/plugin-process";
import {
  check,
  type DownloadEvent,
  type Update,
} from "@tauri-apps/plugin-updater";

export type { DownloadEvent, Update };

/** Asks the update host for a newer version. Null if this one is the newest. */
export function checkForUpdate(): Promise<Update | null> {
  return check();
}

export function restartApp(): Promise<void> {
  return relaunch();
}

/** Clears the unclean-exit marker, because the installer may end the process abruptly. */
export function prepareUpdateRestart(): Promise<void> {
  return invoke<void>("prepare_update_restart");
}
