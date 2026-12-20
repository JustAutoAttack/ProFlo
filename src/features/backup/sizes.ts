import { formatBytes } from "@/lib/format";

/** "3 GB" rather than "3.0 GB". */
export function compactBytes(bytes: number): string {
  return formatBytes(bytes).replace(".0 ", " ");
}
