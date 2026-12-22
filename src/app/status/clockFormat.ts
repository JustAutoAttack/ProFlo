import type { ClockFormat } from "@/domain/settings/settings";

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
