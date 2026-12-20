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
