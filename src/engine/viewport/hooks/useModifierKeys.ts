import { useEffect, useRef } from "react";

/**
 * Which modifier keys are down right now, so zooming out can tell if exit is unlocked.
 * Read from key events, not from the wheel event, because a trackpad pinch also reports
 * ctrlKey without any key being pressed.
 */
export function useModifierKeys() {
  const modsHeld = useRef({ alt: false, ctrl: false, meta: false });

  useEffect(() => {
    const held = modsHeld.current;
    function sync(event: KeyboardEvent) {
      held.alt = event.altKey;
      held.ctrl = event.ctrlKey;
      held.meta = event.metaKey;
    }
    function clear() {
      held.alt = false;
      held.ctrl = false;
      held.meta = false;
    }
    window.addEventListener("keydown", sync, true);
    window.addEventListener("keyup", sync, true);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", sync, true);
      window.removeEventListener("keyup", sync, true);
      window.removeEventListener("blur", clear);
    };
  }, []);

  return modsHeld;
}
