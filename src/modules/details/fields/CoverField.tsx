import type { Id } from "@/domain/library/library";
import { Button } from "@/components/ui/button";
import { CoverImage } from "@/engine/scene/objects/space/CoverImage";
import { useAssetStore } from "@/stores/library/assets";
import { useLibraryStore } from "@/stores/library/library";
import { Label } from "@/components/Label";

const SIZE = 64;

/** Shown only for a space that has a single picture set, so it can be changed or removed. */
export function CoverField({
  id,
  cover,
}: {
  id: Id;
  cover: string | null | undefined;
}) {
  const asset = useAssetStore((state) =>
    cover ? state.assets[cover] : undefined,
  );
  if (!cover) return null;

  return (
    <div className="mt-3">
      <Label>Single thumbnail image</Label>
      <div className="flex items-center gap-3">
        <div
          className="bg-muted relative shrink-0 overflow-hidden rounded-md border"
          style={{ width: SIZE, height: SIZE }}
        >
          {asset && (
            <CoverImage
              asset={asset}
              screenWidth={SIZE}
              opacity={1}
              radius={6}
            />
          )}
        </div>
        <div className="flex flex-col items-start gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void useLibraryStore.getState().chooseCover(id)}
          >
            Change…
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void useLibraryStore.getState().clearCover(id)}
          >
            Remove
          </Button>
        </div>
      </div>
    </div>
  );
}
