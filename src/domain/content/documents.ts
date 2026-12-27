const DOCUMENT = /\.(txt|md|markdown|csv|log|json)(\?|$)/i;

/** A document's own colors. A missing one shows the default. */
export type DocumentStyle = { fill?: string; color?: string; stroke?: string };

export const DOCUMENT_COLORS = {
  fill: "#ffffff",
  color: "#111827",
  stroke: "#d1d5db",
};

export function parseDocumentStyle(raw?: string | null): DocumentStyle {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    const style: DocumentStyle = {};
    for (const key of ["fill", "color", "stroke"] as const) {
      const found = value?.[key];
      if (typeof found === "string" && /^#[0-9a-f]{6}$/i.test(found)) {
        style[key] = found;
      }
    }
    return style;
  } catch {
    return {};
  }
}

/** Whether a file name or asset address is a text document. */
export const isDocumentName = (name: string) => DOCUMENT.test(name);
