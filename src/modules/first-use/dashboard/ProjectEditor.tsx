import { useState } from "react";
import { Folder as Home } from "lucide-react";
import { CoverImage } from "@/engine/scene/objects/space/CoverImage";
import { Button } from "@/components/ui/button";
import type { Id } from "@/domain/library/library";
import { useAssetStore } from "@/stores/library/assets";
import { useLibraryStore } from "@/stores/library/library";

/** Change a project's name and thumbnail. */
export default function ProjectEditor({
  id,
  onClose,
}: {
  id: Id;
  onClose: () => void;
}) {
  const object = useLibraryStore((state) => state.library.objects[id]);
  const assets = useAssetStore((state) => state.assets);
  const [title, setTitle] = useState(() => object?.title ?? "");
  const [busy, setBusy] = useState(false);

  if (!object || object.kind !== "space") return null;
  const cover = object.cover ? assets[object.cover] : undefined;
  const current = object.title;

  const save = async () => {
    const next = title.trim();
    if (next && next !== current) {
      await useLibraryStore.getState().rename(id, next);
    }
    onClose();
  };

  const choose = async () => {
    setBusy(true);
    await useLibraryStore.getState().chooseCover(id);
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true);
    await useLibraryStore.getState().clearCover(id);
    setBusy(false);
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40">
      <form
        className="bg-card flex w-96 flex-col gap-3 rounded-lg border p-4 shadow-lg"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        <h2 className="text-sm font-medium">Edit project</h2>
        <div className="flex gap-3">
          <div className="bg-muted relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded">
            {cover ? (
              <CoverImage
                asset={cover}
                screenWidth={256}
                opacity={1}
                radius={0}
              />
            ) : (
              <Home className="text-muted-foreground size-6" />
            )}
          </div>
          <div className="flex flex-col justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void choose()}
            >
              Change thumbnail…
            </Button>
            {cover && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void remove()}
              >
                Remove thumbnail
              </Button>
            )}
          </div>
        </div>
        <input
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Project name"
          aria-label="Project name"
          className="bg-background focus:ring-ring rounded border px-2 py-1.5 text-sm outline-none focus:ring-1"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={busy || !title.trim()}>
            Save
          </Button>
        </div>
      </form>
    </div>
  );
}
