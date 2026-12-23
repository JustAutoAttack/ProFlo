import {
  diagnosticsSummary,
  openLogsFolder,
  setRunOnStartup,
} from "@/ipc/lifecycle";
import { pushEvent } from "@/stores/ui/feed";

export async function copyDiagnostics(): Promise<void> {
  try {
    const text = await diagnosticsSummary();
    await navigator.clipboard.writeText(text);
    pushEvent("Diagnostics copied");
  } catch (error) {
    pushEvent(String(error), "error");
  }
}

export async function showLogs(): Promise<void> {
  try {
    await openLogsFolder();
  } catch (error) {
    pushEvent(String(error), "error");
  }
}

/** Turns start at sign-in on or off. Resolves to false, with a notice, if it failed. */
export async function applyRunOnStartup(enabled: boolean): Promise<boolean> {
  try {
    await setRunOnStartup(enabled);
    return true;
  } catch (error) {
    pushEvent(String(error), "error");
    return false;
  }
}
