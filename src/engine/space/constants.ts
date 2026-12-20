export const ZOOM_STEP = 1.25;
export const EXIT_PRESSURE = 0.5; // total log-zoom pushed past the floor (3 wheel notches)
export const PRESSURE_RESET_MS = 600; // pressure fades if you stop pushing
export const TRANSITION_LOCK_MS = 400; // ignore leftover momentum right after leaving
export const EXIT_PADDING = 0.24; // how much of the viewport the frame fills after leaving: small enough to be a plain thumbnail again

export const MIN_ITEM = 20; // smallest width or height a resize can reach, in the space's own units
export const SELECT_DEFAULT = "var(--cta, hsl(215 90% 55%))";
export const GROUP_COLOR = "var(--primary, hsl(215 90% 55%))";
export const HOVER_ENTER_MS = 600;
export const ROTATE_STEM_PX = 28; // distance of the rotation knob above the top edge
export const ROTATE_KNOB_PX = 12;
export const ROTATE_SNAP = 15; // degrees, while Shift is held
export const LINK_COLOR = "hsl(280 70% 58%)";
