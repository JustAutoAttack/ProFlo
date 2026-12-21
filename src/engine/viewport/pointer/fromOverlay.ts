/** True when the event started inside a panel drawn over the canvas. */
export function fromOverlay(target: EventTarget | null) {
  return target instanceof Element && target.closest("[data-overlay]") !== null;
}
