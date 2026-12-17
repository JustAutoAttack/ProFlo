import { invoke } from ".";

export function getAppVersion(): Promise<string> {
  return invoke<string>("app_version");
}

export function getDataFolder(): Promise<string> {
  return invoke<string>("data_folder");
}

export function openDataFolder(): Promise<void> {
  return invoke<void>("open_data_folder");
}

/** True for a 24-hour operating system clock, false for 12-hour, null when unknown. */
export function systemHour24(): Promise<boolean | null> {
  return invoke<boolean | null>("system_hour24");
}
