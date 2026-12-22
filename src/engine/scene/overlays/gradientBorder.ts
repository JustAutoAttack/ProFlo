import type { CSSProperties } from "react";

/** A border painted with the CTA gradient, `width` thick, inside the element's box. */
export function gradientBorder(
  width: number,
  flat?: string | null,
): CSSProperties {
  if (flat) return { boxShadow: `inset 0 0 0 ${width}px ${flat}` };
  return {
    boxSizing: "border-box",
    border: `${width}px solid transparent`,
    background:
      "var(--cta-gradient, linear-gradient(var(--cta), var(--cta))) border-box",
    WebkitMask:
      "linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0)",
    WebkitMaskComposite: "xor",
    mask: "linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0)",
    maskComposite: "exclude",
  };
}

/**
 * The same border as four thin strips, without a mask, which is far cheaper when
 * there are many. Each strip shows its own slice of one box-sized gradient.
 */
export function gradientEdges(
  width: number,
  box: { width: number; height: number },
  flat?: string | null,
): CSSProperties[] {
  const paint: CSSProperties = flat
    ? { backgroundColor: flat }
    : {
        backgroundImage:
          "var(--cta-gradient, linear-gradient(var(--cta), var(--cta)))",
        backgroundSize: `${box.width}px ${box.height}px`,
        backgroundRepeat: "no-repeat",
      };
  const across = { left: 0, width: "100%", height: width };
  const down = { top: 0, width, height: "100%" };
  return [
    { ...paint, ...across, top: 0, backgroundPosition: "left top" },
    { ...paint, ...across, bottom: 0, backgroundPosition: "left bottom" },
    { ...paint, ...down, left: 0, backgroundPosition: "left top" },
    { ...paint, ...down, right: 0, backgroundPosition: "right top" },
  ];
}
