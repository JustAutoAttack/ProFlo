import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from ".";

export const minimizeWindow = () => getCurrentWindow().minimize();
export const toggleMaximizeWindow = () => getCurrentWindow().toggleMaximize();
export const closeWindow = () => getCurrentWindow().close();

/** Opens another ProFlo window. */
export const newWindow = () => invoke<void>("new_window");
