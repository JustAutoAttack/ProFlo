import { invoke } from ".";

/** The saved settings, as text. A part never saved is null. */
export type SavedSettings = {
  /** Travels in backups. */
  portable: string | null;
  /** Belongs to this computer. Rust reads only this one. */
  local: string | null;
  /** The single row older builds saved. Read once, then copied into the two parts. */
  legacy: string | null;
};

export function loadSettings(): Promise<SavedSettings> {
  return invoke<SavedSettings>("load_settings");
}

export function saveSettings(portable: string, local: string): Promise<void> {
  return invoke<void>("save_settings", { portable, local });
}
