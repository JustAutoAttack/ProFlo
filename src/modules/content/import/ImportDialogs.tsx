import { usePreviewProgress } from "@/engine/scene/objects/image/imageLibrary";
import { MAX_EVENTS, useFeedStore } from "@/stores/ui/feed";
import { useImportUiStore } from "@/stores/ui/importUi";

const CARD =
  "bg-background pointer-events-auto w-64 rounded-lg border px-3 py-2 text-xs shadow-md";

function ProgressCard({
  label,
  done,
  total,
}: {
  label: string;
  done: number;
  total: number;
}) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className={CARD}>
      <div className="mb-2 flex justify-between">
        <span>{label}</span>
        <span className="text-muted-foreground">
          {done} / {total}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="bg-muted h-1.5 overflow-hidden rounded-full"
      >
        <div
          className="bg-primary h-full transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

/** The event feed, bottom right: oldest on top, with running progress underneath. */
export default function ImportDialogs() {
  const events = useFeedStore((state) => state.events);
  const importing = useImportUiStore((state) => state.progress);
  const previews = usePreviewProgress();
  const room = MAX_EVENTS - (importing ? 1 : 0) - (previews ? 1 : 0);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-10 z-50 flex flex-col gap-1.5"
    >
      {events.slice(-room).map((event) => (
        <button
          key={event.id}
          type="button"
          title="Dismiss"
          onClick={() => useFeedStore.getState().dismiss(event.id)}
          className={`${CARD} text-left wrap-break-word ${
            event.tone === "error" ? "text-destructive" : ""
          }`}
        >
          {event.message}
          {event.count > 1 ? ` ×${event.count}` : ""}
        </button>
      ))}
      {importing && <ProgressCard label="Importing images" {...importing} />}
      {previews && <ProgressCard label="Preparing previews" {...previews} />}
    </div>
  );
}
