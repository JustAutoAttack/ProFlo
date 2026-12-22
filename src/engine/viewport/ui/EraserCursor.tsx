import { useEffect, useRef, useState } from "react";
import { useEraserStore } from "@/stores/canvas/eraser";

/** A ring the size of the eraser, following the pointer over the canvas. */
export default function EraserCursor() {
  const size = useEraserStore((state) => state.size);
  const holder = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const parent = holder.current?.parentElement;
    if (!parent) return;
    const move = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-overlay],[data-tool]")) {
        setAt(null);
        return;
      }
      const box = parent.getBoundingClientRect();
      setAt({ x: event.clientX - box.left, y: event.clientY - box.top });
    };
    const leave = () => setAt(null);
    parent.addEventListener("pointermove", move);
    parent.addEventListener("pointerleave", leave);
    return () => {
      parent.removeEventListener("pointermove", move);
      parent.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div ref={holder} className="pointer-events-none absolute inset-0">
      {at && (
        <div
          className="pointer-events-none absolute rounded-full border border-white"
          style={{
            left: at.x - size / 2,
            top: at.y - size / 2,
            width: size,
            height: size,
            boxShadow: "0 0 0 1px rgba(0,0,0,0.6)",
          }}
        />
      )}
    </div>
  );
}
