import { useEffect, useState } from "react";

/** True while Shift, the snap key, is down. Typing capitals in a field does not count. */
export function useShiftHeld() {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    function sync(event: KeyboardEvent) {
      const target = event.target;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement;
      setHeld(event.shiftKey && !typing);
    }
    const clear = () => setHeld(false);
    window.addEventListener("keydown", sync, true);
    window.addEventListener("keyup", sync, true);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", sync, true);
      window.removeEventListener("keyup", sync, true);
      window.removeEventListener("blur", clear);
    };
  }, []);

  return held;
}
