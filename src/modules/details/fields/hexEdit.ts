import { normalizeHex } from "@/domain/settings/color";

export type HexEdit =
  | { kind: "clear"; commit: boolean } // empty text: use the default
  | { kind: "revert" } // not a color: put back what was there
  | { kind: "set"; hex: string; commit: boolean };

export function interpretHex(text: string, current: string | null): HexEdit {
  const trimmed = text.trim();
  if (trimmed === "") return { kind: "clear", commit: current !== null };
  const hex = normalizeHex(trimmed);
  if (!hex) return { kind: "revert" };
  return { kind: "set", hex, commit: hex !== current };
}
