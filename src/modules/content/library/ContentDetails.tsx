import type { CSSProperties, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ImageAsset } from "@/domain/canvas/space";
import { CONTENT_TYPES, contentType } from "@/domain/content/contentTypes";
import { CoverImage } from "@/engine/scene/objects/space/CoverImage";
import type { MenuEntry } from "./ContextMenu";

/** The panel's own details pane, for whatever is selected in this panel. */
export default function ContentDetails({
  chosen,
  actions,
  details,
  style,
}: {
  chosen: ImageAsset[];
  actions: MenuEntry[];
  details?: (asset: ImageAsset) => ReactNode;
  style: CSSProperties;
}) {
  const asset = chosen.length === 1 ? chosen[0] : undefined;
  return (
    <aside
      aria-label="Content details"
      className="shrink-0 overflow-y-auto p-2"
      style={style}
    >
      {chosen.length === 0 && (
        <p className="text-muted-foreground text-xs">
          Select an item to see its details.
        </p>
      )}
      {chosen.length > 1 && (
        <p className="font-medium">{chosen.length} items selected</p>
      )}
      {asset && (
        <>
          <div className="bg-muted relative mb-2 hidden h-32 overflow-hidden rounded @2xl:block">
            <CoverImage
              key={asset.url}
              asset={asset}
              screenWidth={240}
              opacity={asset.missing ? 0.4 : 1}
              radius={0}
              fit="contain"
            />
          </div>
          <p className="font-medium break-words">{asset.name}</p>
          <p className="text-muted-foreground text-xs">
            {
              CONTENT_TYPES.find((type) => type.id === contentType(asset))
                ?.label
            }
            , {asset.width} × {asset.height}
          </p>
        </>
      )}
      {chosen.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {actions.map(
            (entry) =>
              entry !== "separator" && (
                <Button
                  key={entry.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={entry.disabled}
                  onClick={entry.run}
                >
                  {entry.label}
                </Button>
              ),
          )}
        </div>
      )}
      {asset && details?.(asset)}
    </aside>
  );
}
