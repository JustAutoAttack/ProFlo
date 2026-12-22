import { useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { blockedReason } from "@/domain/shortcuts/blocked";
import {
  DEFINITIONS,
  conflictFor,
  eventToCombo,
  formatCombo,
  modifierLabel,
  modifiersOf,
  type ShortcutId,
} from "@/domain/shortcuts/registry";
import { useShortcutStore } from "@/stores/ui/shortcuts";

function Capture({ id, onClose }: { id: ShortcutId; onClose: () => void }) {
  const label = DEFINITIONS.find((def) => def.id === id)?.label ?? id;
  const bindings = useShortcutStore((state) => state.bindings);
  const [combo, setCombo] = useState<string | null>(null);
  const [held, setHeld] = useState<string[]>([]);
  const [pressing, setPressing] = useState(false);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    useShortcutStore.getState().setCapturing(true);

    function onKeyDown(event: KeyboardEvent) {
      if (event.code === "Tab") return;

      event.preventDefault();
      event.stopPropagation();

      if (event.code === "Escape" && modifiersOf(event).length === 0) {
        closeRef.current();
        return;
      }

      const mods = modifiersOf(event);
      setHeld(mods);

      const next = eventToCombo(event);

      if (next) {
        setCombo(next);
        setPressing(false);
      } else {
        setPressing(mods.length > 0);
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.code === "Tab") return;

      event.preventDefault();
      event.stopPropagation();

      const mods = modifiersOf(event);
      setHeld(mods);

      if (mods.length === 0) {
        setPressing(false);
      }
    }

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      useShortcutStore.getState().setCapturing(false);
    };
  }, []);

  function onMouseDown(event: ReactMouseEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();

    const button =
      event.button === 0
        ? "MouseLeft"
        : event.button === 1
          ? "MouseMiddle"
          : event.button === 2
            ? "MouseRight"
            : event.button === 3
              ? "Mouse4"
              : event.button === 4
                ? "Mouse5"
                : event.button >= 5
                  ? `Mouse${event.button + 1}`
                  : null;

    if (!button) return;

    const mods = modifiersOf(event.nativeEvent);

    setHeld(mods);
    setCombo([...mods, button].join("+"));
    setPressing(false);
  }

  const clash = combo ? conflictFor(combo, id, bindings) : null;
  const blocked = combo ? blockedReason(combo, id) : null;
  const unchanged = combo !== null && combo === bindings[id];

  const canConfirm =
    combo !== null && !pressing && !clash && !blocked && !unchanged;

  const preview =
    held.length > 0 ? `${held.map(modifierLabel).join(" + ")} + …` : null;

  const shown =
    pressing && preview
      ? preview
      : combo
        ? formatCombo(combo)
        : (preview ?? "Press the keys or mouse buttons you want");

  return (
    <>
      <DialogHeader>
        <DialogTitle>Change shortcut</DialogTitle>
        <DialogDescription>
          Press the new keyboard or mouse shortcut for “{label}”. Press another
          key or mouse button to replace it. Esc cancels.
        </DialogDescription>
      </DialogHeader>

      <div
        onMouseDown={onMouseDown}
        onContextMenu={(event) => event.preventDefault()}
        className={`flex h-20 items-center justify-center rounded-md border font-mono text-lg ${
          combo ? "" : "text-muted-foreground"
        }`}
        aria-live="polite"
      >
        {shown}
      </div>

      <DialogFooter className="items-center sm:justify-between">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>

        <Button
          type="button"
          disabled={!canConfirm}
          onClick={() => {
            if (!combo) return;
            useShortcutStore.getState().setBinding(id, combo);
            onClose();
          }}
        >
          Confirm
        </Button>
      </DialogFooter>

      {blocked && !pressing && (
        <p role="alert" className="text-destructive text-sm">
          That shortcut cannot be used: {blocked}. Pick another.
        </p>
      )}

      {clash && !blocked && (
        <p role="alert" className="text-destructive text-sm">
          Already used by “{clash}”. Change that one first, or pick another
          shortcut.
        </p>
      )}

      {unchanged && (
        <p className="text-muted-foreground text-sm">
          That is already this shortcut.
        </p>
      )}
    </>
  );
}

/**
 * A modal that records the next key combination. Open it by passing the shortcut to change.
 * It sits on its own blurred layer above Settings, so it reads as a separate step.
 */
export default function ShortcutCaptureDialog({
  id,
  onClose,
}: {
  id: ShortcutId | null;
  onClose: () => void;
}) {
  return (
    <>
      {id !== null &&
        createPortal(
          <div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-55 bg-black/40 backdrop-blur-sm"
          />,
          document.body,
        )}
      <Dialog
        open={id !== null}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent className="z-60">
          {id && <Capture key={id} id={id} onClose={onClose} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
