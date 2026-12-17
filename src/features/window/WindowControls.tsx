import { Minus, Square, X } from "lucide-react";
import {
  closeWindow,
  minimizeWindow,
  toggleMaximizeWindow,
} from "@/ipc/window";

const base =
  "flex h-12 w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

/** Minimize, maximize and close, for platforms where the native title bar is removed. */
export default function WindowControls() {
  return (
    <div className="flex h-full items-center">
      <button
        type="button"
        aria-label="Minimize"
        className={base}
        onClick={() => void minimizeWindow()}
      >
        <Minus className="size-4" />
      </button>
      <button
        type="button"
        aria-label="Maximize"
        className={base}
        onClick={() => void toggleMaximizeWindow()}
      >
        <Square className="size-3" />
      </button>
      <button
        type="button"
        aria-label="Close"
        className={`${base} hover:bg-red-600 hover:text-white`}
        onClick={() => void closeWindow()}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
