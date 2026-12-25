import { useState } from "react";
import { CoverImage } from "@/engine/scene/objects/space/CoverImage";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isDocumentName } from "@/domain/content/documents";
import { addLibraryImages } from "@/ipc/assets";
import { useAssetStore } from "@/stores/library/assets";
import { pushEvent } from "@/stores/ui/feed";
import { useImagePicker } from "@/stores/ui/imagePicker";

/** Choose images already in the library, or import new ones into it. */
export default function ImagePicker() {
  const request = useImagePicker((state) => state.request);
  if (!request) return null;
  return <Picker multiple={request.multiple} initial={request.selected} />;
}

function Picker({
  multiple,
  initial,
}: {
  multiple: boolean;
  initial: string[];
}) {
  const assets = useAssetStore((state) => state.assets);
  const [selected, setSelected] = useState(() =>
    initial.filter(
      (id) => assets[id] && !isDocumentName(assets[id].url),
    ),
  );
  const finish = useImagePicker.getState().finish;
  // Documents share the library with images, but are not pictures
  const list = Object.values(assets).filter(
    (asset) => !isDocumentName(asset.url),
  );

  function toggle(id: string) {
    if (!multiple) return finish([id]);
    setSelected((current) =>
      current.includes(id)
        ? current.filter((other) => other !== id)
        : [...current, id],
    );
  }

  async function importNew() {
    try {
      const result = await addLibraryImages();
      useAssetStore.getState().add(result.assets);
      for (const message of result.failed) pushEvent(message, "error");
      const added = result.assets
        .filter((asset) => !isDocumentName(asset.url))
        .map((asset) => asset.id);
      if (added.length < result.assets.length) {
        pushEvent("Documents were added to your library, but aren’t images");
      }
      if (added.length === 0) return;
      if (!multiple) return finish([added[0]]);
      setSelected((current) => [...new Set([...current, ...added])]);
    } catch (error) {
      pushEvent(String(error), "error");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && finish(null)}>
      <DialogContent
        className="flex h-[70dvh] flex-col sm:max-w-3xl"
        onKeyDown={(event) => {
          if (event.key !== "Escape") event.stopPropagation();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {multiple ? "Choose images" : "Choose an image"}
          </DialogTitle>
          <DialogDescription>
            {multiple
              ? "Images appear in the thumbnail in the order you pick them."
              : "Pick from your library, or import a new one."}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {list.length === 0 && (
            <p className="text-muted-foreground text-sm">
              Your library has no images yet.
            </p>
          )}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {list.map((asset) => {
              const at = selected.indexOf(asset.id);
              const name = (asset as { name?: string }).name ?? "Image";
              return (
                <button
                  key={asset.id}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={at !== -1}
                  onClick={() => toggle(asset.id)}
                  className={`bg-muted relative aspect-square overflow-hidden rounded-md border-2 ${
                    at !== -1 ? "border-primary" : "border-transparent"
                  }`}
                >
                  <CoverImage
                    asset={asset}
                    screenWidth={160}
                    opacity={1}
                    radius={0}
                    fit="contain"
                  />
                  {multiple && at !== -1 && (
                    <span className="bg-primary text-primary-foreground absolute top-1 left-1 rounded-full px-1.5 text-xs">
                      {at + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="outline" size="sm" onClick={importNew}>
            Import…
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => finish(null)}
            >
              Cancel
            </Button>
            {multiple && (
              <Button type="button" size="sm" onClick={() => finish(selected)}>
                Done
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
