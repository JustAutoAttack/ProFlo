import { useEffect, useState } from "react";
import { systemHour24 } from "@/ipc/app";
import type { ClockFormat } from "@/model/settings";

/**
 * Options for toLocaleTimeString. `system` is what the operating system says (true is 24-hour),
 * or null when it could not be read, which leaves the choice to the webview's locale.
 */
export function timeOptions(
  format: ClockFormat,
  system: boolean | null = null,
): Intl.DateTimeFormatOptions {
  const h24 = format === "24h" || (format === "system" && system === true);
  const h12 = format === "12h" || (format === "system" && system === false);
  if (h12) return { hour: "numeric", minute: "2-digit", hour12: true };
  if (h24) return { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  return { hour: "numeric", minute: "2-digit" };
}

/** The operating system's 24-hour setting, read again whenever the window gets focus. */
export function useSystemHour24(): boolean | null {
  const [value, setValue] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      void systemHour24()
        .then((result) => live && setValue(result))
        .catch(() => live && setValue(null));
    load();
    window.addEventListener("focus", load);
    return () => {
      live = false;
      window.removeEventListener("focus", load);
    };
  }, []);
  return value;
}
