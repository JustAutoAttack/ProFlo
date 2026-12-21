/** A number rounded to one decimal, as text. */
export const show = (n: number) => String(Math.round(n * 10) / 10);

/**
 * The number to commit from typed text, or null when the text is empty, not a number,
 * below `min`, or no different from `value` once both are shown.
 */
export function parseDraft(
  draft: string,
  value: number,
  min?: number,
): number | null {
  const typed = Number(draft);
  const bad =
    draft.trim() === "" ||
    !Number.isFinite(typed) ||
    (min !== undefined && typed < min);
  if (bad || show(typed) === show(value)) return null;
  return typed;
}
