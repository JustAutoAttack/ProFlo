import { useEffect, type RefObject } from "react";

/** How long the zoom must hold still before the scene is redrawn. */
const SETTLE_MS = 150;

/**
 * The webview can keep showing pixels drawn at an earlier zoom. Once the zoom settles,
 * switching will-change on and off again makes it draw the scene at the current one.
 */
export function useSharpAfterZoom(
  ref: RefObject<HTMLElement | null>,
  zoom: number,
) {
  useEffect(() => {
    let frame = 0;
    let element: HTMLElement | null = null;
    const timer = window.setTimeout(() => {
      element = ref.current;
      if (!element) return;
      element.style.willChange = "transform";
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (element) element.style.willChange = "";
        });
      });
    }, SETTLE_MS);

    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      if (element) element.style.willChange = "";
    };
  }, [ref, zoom]);
}
