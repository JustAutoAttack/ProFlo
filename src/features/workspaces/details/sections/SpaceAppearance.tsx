import { CoverField } from "@/features/workspaces/details/fields/CoverField";
import ColorField from "@/features/workspaces/details/fields/ColorField";
import { ThumbnailField } from "@/features/workspaces/details/fields/ThumbnailField";
import { hslToHex } from "@/model/color";
import { useLibraryStore } from "@/stores/library";
import type { SpaceItem } from "@/features/workspaces/details/item/itemTypes";
import { HideInTreeToggle } from "./HideInTreeToggle";

/** The fields inside the Appearance section. The Section wrapper stays in ItemDetails. */
export function SpaceAppearance({
  space,
  hue,
  isHome,
  linked,
}: {
  space: SpaceItem;
  hue: number;
  isHome: boolean;
  linked: boolean;
}) {
  return (
    <fieldset disabled={linked} className="m-0 min-w-0 border-0 p-0">
      <ColorField
        label="Background"
        value={space.background ?? null}
        fallback={hslToHex(hue, 6, 94)}
        onCommit={(color) =>
          void useLibraryStore.getState().setBackground(space.id, color)
        }
      />
      <ColorField
        label="Border"
        value={space.border ?? null}
        fallback={hslToHex(hue, 6, 72)}
        onCommit={(color) =>
          void useLibraryStore.getState().setBorder(space.id, color)
        }
      />
      {!isHome && <CoverField id={space.id} cover={space.cover} />}
      {!isHome && <ThumbnailField space={space} />}
      {!isHome && <HideInTreeToggle space={space} />}
    </fieldset>
  );
}
