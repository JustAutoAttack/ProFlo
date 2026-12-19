import { formatBytes } from "@/features/dashboard/format";

/** "3 GB" rather than "3.0 GB". */
export function compactBytes(bytes: number): string {
  return formatBytes(bytes).replace(".0 ", " ");
}
