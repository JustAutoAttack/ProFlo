import { useEffect, useState } from "react";
import { AppWindow, Plus } from "lucide-react";
import { invoke, listen } from "@/ipc";
import { WINDOW_LABEL } from "@/ipc/windowLabel";

/** Footer: one icon per open window, this one in the accent colour. Click to go to one. */
export default function WindowSwitcher() {
  const [labels, setLabels] = useState<string[]>([]);

  useEffect(() => {
    let live = true;
    invoke<string[]>("list_windows")
      .then((list) => {
        if (live) setLabels(list);
      })
      .catch(() => undefined);
    const sub = listen<string[]>("windows-changed", (event) =>
      setLabels(event.payload),
    ).catch(() => null);
    return () => {
      live = false;
      void sub.then((unlisten) => unlisten?.());
    };
  }, []);

  const many = labels.length > 1;
  return (
    <div className="flex items-center gap-1">
      {many &&
        labels.map((label, index) => {
          const here = label === WINDOW_LABEL;
          return (
            <button
              key={label}
              type="button"
              aria-label={`Window ${index + 1}`}
              aria-current={here ? "true" : undefined}
              title={`Window ${index + 1}${here ? " (this one)" : ""}`}
              className={`flex size-5 items-center justify-center rounded ${
                here
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => void invoke("focus_window", { label })}
            >
              <AppWindow className="size-3.5" />
            </button>
          );
        })}
      <button
        type="button"
        aria-label="New window"
        title="New window"
        className={`text-muted-foreground hover:text-foreground flex size-5 items-center justify-center rounded transition-opacity ${
          many ? "" : "opacity-0 hover:opacity-100 focus-visible:opacity-100"
        }`}
        onClick={() => void invoke("new_window").catch(() => undefined)}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
