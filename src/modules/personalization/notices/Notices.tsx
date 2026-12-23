import { X } from "lucide-react";
import { useFeedStore } from "@/stores/ui/feed";

/** Notices at the bottom right: what just happened, with a bar that drains as it fades. */
export default function Notices() {
  const events = useFeedStore((state) => state.events);
  if (events.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 bottom-10 z-[70] flex w-72 flex-col gap-2">
      {events.map((event) => {
        const error = event.tone === "error";
        return (
          <div
            key={event.id}
            role={error ? "alert" : "status"}
            className={`bg-popover text-popover-foreground pointer-events-auto relative overflow-hidden rounded-md border shadow-md ${
              error ? "border-destructive/60" : ""
            }`}
          >
            <div className="flex items-start gap-2 py-2 pr-1.5 pl-3 text-sm">
              <span
                className={`min-w-0 flex-1 break-words ${error ? "text-destructive" : ""}`}
              >
                {event.message}
                {event.count > 1 && (
                  <span className="text-muted-foreground"> ×{event.count}</span>
                )}
                {event.action && (
                  <button
                    type="button"
                    className="text-foreground mt-1 block text-xs underline underline-offset-2"
                    onClick={event.action.run}
                  >
                    {event.action.label}
                  </button>
                )}
              </span>
              <button
                type="button"
                aria-label="Dismiss"
                title="Dismiss"
                className="text-muted-foreground hover:bg-accent hover:text-foreground flex size-5 shrink-0 items-center justify-center rounded"
                onClick={() => useFeedStore.getState().dismiss(event.id)}
              >
                <X className="size-3.5" />
              </button>
            </div>
            {event.duration !== null && (
              <div
                // A new key restarts the bar when the same notice repeats
                key={`${event.id}-${event.count}`}
                className="notice-bar"
                style={{ animationDuration: `${event.duration}ms` }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
