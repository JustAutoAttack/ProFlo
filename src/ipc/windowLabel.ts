import { getCurrentWindow } from "@tauri-apps/api/window";

function labelOf(): string {
  try {
    return getCurrentWindow().label;
  } catch {
    return "main";
  }
}

/** Which window this is. The first one is "main". */
export const WINDOW_LABEL = labelOf();
export const IS_MAIN = WINDOW_LABEL === "main";

/** A saved-state key that belongs to this window alone. The main window keeps the plain key. */
export function scoped(key: string): string {
  return IS_MAIN ? key : `${key}.${WINDOW_LABEL}`;
}
