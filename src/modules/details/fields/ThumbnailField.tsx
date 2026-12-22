import { CoverImage } from "@/engine/scene/objects/space/CoverImage";
import { Button } from "@/components/ui/button";
import type { LibraryObject } from "@/domain/library/library";
import {
  parseThumbMode,
  type ThumbMode,
} from "@/domain/settings/thumbnailMode";
import { useAssetStore } from "@/stores/library/assets";
import { useImagePicker } from "@/stores/ui/imagePicker";
import { useLibraryStore } from "@/stores/library/library";
import { Label } from "@/components/Label";

type SpaceObject = Extract<LibraryObject, { kind: "space" }>;

const CHOICES: { mode: ThumbMode; label: string; hint: string }[] = [
  { mode: "auto", label: "Default", hint: "Follows the choice in Settings." },
  { mode: "preserve", label: "Preserve", hint: "Keeps the space's layout." },
  {
    mode: "arrange",
    label: "Auto-arrange",
    hint: "Everything inside, packed snug.",
  },
  { mode: "images", label: "Use images", hint: "A mosaic of your images." },
];

/** How a space's thumbnail is made, and which images it shows. */
export function ThumbnailField({ space }: { space: SpaceObject }) {
  const assets = useAssetStore((state) => state.assets);
  const mode = parseThumbMode(space.thumbMode);
  const chosen = (space.thumbItems ?? []).filter((id) => assets[id]);

  function set(next: ThumbMode, items: string[]) {
    void useLibraryStore.getState().setThumbnail(space.id, next, items);
  }

  async function choose() {
    const picked = await useImagePicker
      .getState()
      .ask({ multiple: true, selected: chosen });
    if (picked) set("images", picked);
  }

  return (
    <div className="mt-3">
      <Label>Thumbnail</Label>
      <div
        className="grid grid-cols-2 gap-1"
        role="radiogroup"
        aria-label="Thumbnail"
      >
        {CHOICES.map((choice) => (
          <button
            key={choice.mode}
            type="button"
            role="radio"
            aria-checked={mode === choice.mode}
            title={choice.hint}
            className={`rounded-md border px-2 py-1 text-xs ${
              mode === choice.mode
                ? "bg-accent text-accent-foreground border-primary/60"
                : "hover:bg-accent/50"
            }`}
            onClick={() => set(choice.mode, space.thumbItems ?? [])}
          >
            {choice.label}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground mt-1 text-[11px]">
        {CHOICES.find((choice) => choice.mode === mode)?.hint}
      </p>
      {mode === "images" && (
        <div className="mt-2 flex flex-col items-start gap-2">
          {chosen.length === 0 ? (
            <p className="text-muted-foreground text-[11px]">
              None chosen, so the images in this space are used.
            </p>
          ) : (
            <div className="grid w-full grid-cols-4 gap-1">
              {chosen.map((id) => (
                <div
                  key={id}
                  className="bg-muted relative aspect-square overflow-hidden rounded border"
                >
                  <CoverImage
                    asset={assets[id]}
                    screenWidth={64}
                    opacity={1}
                    radius={0}
                    fit="contain"
                  />
                </div>
              ))}
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void choose()}
          >
            Choose images…
          </Button>
        </div>
      )}
    </div>
  );
}
