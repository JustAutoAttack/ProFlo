/** True when the target is somewhere text is typed. */
export function isTyping(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  return Boolean(
    element &&
    (element.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)),
  );
}

/** True while a dialog is open. */
export function dialogOpen(): boolean {
  return document.querySelector('[role="dialog"]') !== null;
}

/**
 * Whether a mouse shortcut should be left alone for this press: while typing, while a dialog is
 * open, and over a panel drawn over the canvas. Left and right click can't be bound, so
 * ordinary clicking never gets here.
 */
export function mouseShortcutBlocked(event: PointerEvent): boolean {
  if (isTyping(event.target) || dialogOpen()) return true;
  const target = event.target;
  return target instanceof Element && target.closest("[data-overlay]") !== null;
}
