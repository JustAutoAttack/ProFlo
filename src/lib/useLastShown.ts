import { useState } from "react";

/**
 * Holds on to what a dialog was showing while it closes. While `open`, returns `value` as it
 * is. Once closed, returns the last open value, so the content stays put during the fade out.
 * `value` must keep its identity between renders (state or a memo).
 */
export function useLastShown<T>(value: T, open: boolean): T {
  const [held, setHeld] = useState(value);
  if (open && held !== value) setHeld(value);
  return open ? value : held;
}
