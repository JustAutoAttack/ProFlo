import {
  cursorPosition,
  getCurrentWindow,
  PhysicalPosition,
} from "@tauri-apps/api/window";
import { invoke } from ".";

export const minimizeWindow = () => getCurrentWindow().minimize();
export const toggleMaximizeWindow = () => getCurrentWindow().toggleMaximize();
export const closeWindow = () => getCurrentWindow().close();

/** Opens another ProFlo window. */
export const newWindow = () => invoke<string>("new_window");

/** True if the mouse pointer is outside this window. */
export async function cursorOutsideWindow(): Promise<boolean> {
  const window = getCurrentWindow();
  const [at, origin, size] = await Promise.all([
    cursorPosition(),
    window.outerPosition(),
    window.outerSize(),
  ]);
  return (
    at.x < origin.x ||
    at.y < origin.y ||
    at.x > origin.x + size.width ||
    at.y > origin.y + size.height
  );
}

export const pointerOnScreen = async () => {
  const { x, y } = await cursorPosition();
  return { x, y };
};

export const moveWindow = (x: number, y: number) =>
  getCurrentWindow().setPosition(
    new PhysicalPosition(Math.round(x), Math.round(y)),
  );
