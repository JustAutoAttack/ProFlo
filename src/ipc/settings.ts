import { invoke } from ".";

/** The saved settings as text, or null if none were saved yet. */
export function loadSettings(): Promise<string | null> {
  return invoke<string | null>("load_settings");
}

export function saveSettings(json: string): Promise<void> {
  return invoke<void>("save_settings", { json });
}
