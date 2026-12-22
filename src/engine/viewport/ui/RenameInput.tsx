import { useEffect, useRef } from "react";
import { useLibraryStore } from "@/stores/library/library";
import type { Renaming } from "@/engine/viewport/interactionTypes";

type Props = {
  renaming: Renaming;
  onChange: (next: Renaming) => void;
  onClose: () => void;
};

export function RenameInput({ renaming, onChange, onClose }: Props) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  return (
    <input
      ref={input}
      value={renaming.title}
      className="bg-background absolute z-10 rounded border px-2 py-1 text-sm"
      style={{ left: renaming.x, top: renaming.y }}
      onChange={(event) => onChange({ ...renaming, title: event.target.value })}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      onBlur={onClose}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onClose();
        if (event.key === "Enter") {
          const title = renaming.title.trim();
          if (title) {
            void useLibraryStore.getState().rename(renaming.object, title);
          }
          onClose();
        }
      }}
    />
  );
}
