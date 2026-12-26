import type { Id } from "@/domain/library/library";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLayoutsStore } from "@/modules/workspaces";
import {
  describeSlot,
  type DescribeContext,
} from "@/modules/personalization/quick-actions/quickSlotModel";
import { useBrushStore } from "@/stores/canvas/brush";
import { useLibraryStore } from "@/stores/library/library";
import {
  QUICK_SLOTS,
  useQuickSlots,
  type SlotAction,
} from "@/stores/ui/quickSlots";
import { runQuickSlot } from "./runQuickSlot";
import {
  RADIAL_SIZES,
  buttonMask,
  pointer,
  useRadialStore,
} from "@/stores/ui/radial";
import { useCanvasStore } from "@/stores/canvas/canvas";

/** Releasing this close to the centre chooses nothing. */
const DEAD = 28;

/** The slots the ring shows, as slot indexes (0 to 9). */
function visibleSlots(
  slots: (SlotAction | null)[],
  hideEmpty: boolean,
): number[] {
  const all = Array.from({ length: QUICK_SLOTS }, (_, i) => i);
  return hideEmpty ? all.filter((i) => slots[i] !== null) : all;
}

/** Which of `count` evenly spaced slots a pointer offset points at, however far it overshoots. */
function positionAt(dx: number, dy: number, count: number): number | null {
  if (count === 0 || Math.hypot(dx, dy) < DEAD) return null;
  const step = (Math.PI * 2) / count;
  let angle = Math.atan2(dx, -dy);
  if (angle < 0) angle += Math.PI * 2;
  return Math.round(angle / step) % count;
}

/**
 * The radial quick-actions menu. Hold the shortcut (a mouse button or a key, as set under
 * Shortcuts > View), move toward a slot and let go to run it. It shows only while the shortcut
 * is held. Overshooting still picks the nearest slot.
 */
export default function RadialMenu({ canvasId }: { canvasId: string }) {
  const at = useRadialStore((state) => state.at);
  const trigger = useRadialStore((state) => state.trigger);
  const hideEmpty = useRadialStore((state) => state.hideEmpty);
  const sizeName = useRadialStore((state) => state.size);
  const slots = useQuickSlots((state) => state.slots);
  const presets = useBrushStore((state) => state.presets);
  const layouts = useLayoutsStore((state) => state.layouts);
  const objects = useLibraryStore((state) => state.library.objects);
  const [hover, setHover] = useState<number | null>(null);
  const mine = at !== null && at.canvasId === canvasId;

  useEffect(() => {
    void useRadialStore.getState().load();
  }, []);

  useEffect(() => {
    if (!at || !trigger || at.canvasId !== canvasId) return;

    void useQuickSlots.getState().load();
    void useLayoutsStore.getState().load();
    void useRadialStore.getState().load();

    const { x, y } = at;
    const close = () => useRadialStore.getState().close();
    const list = () =>
      visibleSlots(
        useQuickSlots.getState().slots,
        useRadialStore.getState().hideEmpty,
      );

    const finish = (clientX: number, clientY: number) => {
      const shownSlots = list();
      const position = positionAt(clientX - x, clientY - y, shownSlots.length);

      close();

      if (position === null) return;

      const index = shownSlots[position];

      if (useQuickSlots.getState().slots[index]) {
        useCanvasStore.getState().setActive(canvasId);
        runQuickSlot(index + 1, { x, y });
      }
    };

    const onMove = (event: PointerEvent) => {
      // The release can be missed, for example outside the window
      if (
        trigger.kind === "mouse" &&
        !(event.buttons & buttonMask(trigger.button))
      ) {
        finish(event.clientX, event.clientY);
        return;
      }

      setHover(positionAt(event.clientX - x, event.clientY - y, list().length));
    };

    const onUp = (event: PointerEvent) => {
      if (trigger.kind === "mouse" && event.button === trigger.button) {
        finish(event.clientX, event.clientY);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (trigger.kind === "key" && event.code === trigger.code) {
        finish(pointer.x ?? x, pointer.y ?? y);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        useRadialStore.getState().close(true);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", close);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", close);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", close);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", close);
      setHover(null);
    };
  }, [at, trigger, canvasId]);

  if (!mine || !at) return null;

  const { ring, chip } = RADIAL_SIZES[sizeName];
  const shownSlots = visibleSlots(slots, hideEmpty);
  const count = shownSlots.length;
  const step = count > 0 ? (Math.PI * 2) / count : 0;

  const ctx: DescribeContext = {
    presets,
    layouts,
    objects: objects as Record<Id, { title: string } | undefined>,
  };

  const anySet = slots.some((slot) => slot !== null);
  const hoveredIndex = hover !== null ? shownSlots[hover] : null;

  const hovered =
    hoveredIndex !== null
      ? describeSlot(slots[hoveredIndex], ctx, "size-5")
      : null;

  const idle =
    trigger?.kind === "key"
      ? "Move to a slot, release the key to run it"
      : "Drag to a slot, release to run it";

  const label =
    hoveredIndex === null
      ? anySet
        ? idle
        : "No quick slots set. Assign them in Settings > Shortcuts."
      : hovered
        ? `${hovered.kind}: ${hovered.name}${hovered.missing ? " (missing)" : ""}`
        : `Slot ${hoveredIndex + 1} is empty`;

  return createPortal(
    <div
      data-radial-menu
      className="pointer-events-none fixed inset-0 z-[60] select-none"
    >
      <div className="absolute" style={{ left: at.x, top: at.y }}>
        <div
          aria-hidden
          className="bg-popover/80 absolute rounded-full border backdrop-blur"
          style={{
            left: -DEAD,
            top: -DEAD,
            width: DEAD * 2,
            height: DEAD * 2,
          }}
        />

        {shownSlots.map((slotIndex, position) => {
          const action = slots[slotIndex];
          const angle = position * step;
          const shown = describeSlot(action, ctx, "size-5");
          const active = hover === position && shown !== null;

          return (
            <div
              key={slotIndex}
              className={`absolute flex items-center justify-center rounded-full border shadow-md ${
                shown
                  ? "bg-popover text-popover-foreground"
                  : "bg-popover/40 border-dashed"
              } ${shown?.missing ? "opacity-60" : ""} ${
                active
                  ? "scale-110 border-[var(--dock-accent)] ring-2 ring-[var(--dock-accent)]"
                  : ""
              }`}
              style={{
                left: ring * Math.sin(angle) - chip / 2,
                top: -ring * Math.cos(angle) - chip / 2,
                width: chip,
                height: chip,
              }}
            >
              {shown?.icon}
              <span className="bg-background text-muted-foreground absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full border text-[10px] leading-none">
                {slotIndex + 1}
              </span>
            </div>
          );
        })}

        <div
          className="bg-popover text-popover-foreground absolute rounded-md border px-2 py-1 text-xs whitespace-nowrap shadow-md"
          style={{
            left: 0,
            top: ring + chip / 2 + 12,
            transform: "translateX(-50%)",
          }}
        >
          {label}
        </div>
      </div>
    </div>,
    document.body,
  );
}
