import { Fragment } from "react";
import { Box, ChevronRight, Folder, Home } from "lucide-react";
import { useLibraryStore } from "@/stores/library";
import { useNavigationStore } from "@/stores/navigation";
import { EMPTY_PATH, useViewportStore } from "@/stores/viewport";

/** Past this many levels the middle collapses to an ellipsis. */
const MAX_SHOWN = 8;

type Crumb = { id: number; index: number } | "gap";

/** The path you took, from Home to where you are. Click a level to go back to it. */
export default function Breadcrumbs({ viewportId }: { viewportId: string }) {
  const path = useViewportStore(
    (state) => state.paths[viewportId] ?? EMPTY_PATH,
  );
  const objects = useLibraryStore((state) => state.library.objects);

  const crumbs = path
    .map((id, index) => ({ id, index }))
    .filter(({ id }) => objects[id]);
  if (crumbs.length === 0) return null;

  const shown: Crumb[] =
    crumbs.length > MAX_SHOWN
      ? [crumbs[0], "gap", ...crumbs.slice(-(MAX_SHOWN - 2))]
      : crumbs;
  const hidden =
    crumbs.length > MAX_SHOWN
      ? crumbs
          .slice(1, crumbs.length - (MAX_SHOWN - 2))
          .map(({ id }) => objects[id].title)
          .join(" › ")
      : "";

  return (
    <nav
      aria-label="Breadcrumb"
      className="bg-background/80 flex max-w-full items-center gap-0.5 rounded-md border px-1 py-0.5 text-xs backdrop-blur"
    >
      {shown.map((crumb, position) => {
        const last = position === shown.length - 1;
        return (
          <Fragment key={crumb === "gap" ? "gap" : crumb.id}>
            {position > 0 && (
              <ChevronRight className="text-muted-foreground size-3 shrink-0" />
            )}
            {crumb === "gap" ? (
              <span className="text-muted-foreground px-1" title={hidden}>
                …
              </span>
            ) : (
              <button
                type="button"
                aria-current={last ? "page" : undefined}
                disabled={last}
                title={last ? undefined : `Go to ${objects[crumb.id].title}`}
                className={`flex min-w-0 items-center gap-1 rounded px-1.5 py-0.5 ${
                  last
                    ? "text-foreground font-medium"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
                onClick={() => {
                  // Navigation goes to the active canvas, so make this one active first
                  useViewportStore.getState().setActive(viewportId);
                  useNavigationStore
                    .getState()
                    .goToPath(path.slice(0, crumb.index + 1));
                }}
              >
                {(() => {
                  const object = objects[crumb.id];
                  if (object.kind === "space" && object.project) {
                    return <Folder className="size-3 shrink-0" />;
                  }
                  if (crumb.index === 0)
                    return <Home className="size-3 shrink-0" />;
                  return <Box className="size-3 shrink-0" />;
                })()}
                <span className="max-w-40 truncate">
                  {objects[crumb.id].title}
                </span>
              </button>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
