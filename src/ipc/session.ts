import { invoke } from ".";

/** The saved session text, or null if nothing has been saved yet. */
export function loadSession(): Promise<string | null> {
  return invoke<string | null>("load_session");
}

export function saveSession(session: string): Promise<void> {
  return invoke<void>("save_session", { session });
}
