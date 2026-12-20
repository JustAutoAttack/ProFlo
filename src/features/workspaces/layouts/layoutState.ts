/**
 * True while a saved layout is being put in place, so the dock's own events (panels removed
 * and added, collapsed docks opening) do not treat it as the person closing things.
 */
export const layoutState = { switching: false };
