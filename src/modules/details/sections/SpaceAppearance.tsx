import { CoverField } from "@/modules/details/fields/CoverField";
import ColorField from "@/modules/details/fields/ColorField";
import { ThumbnailField } from "@/modules/details/fields/ThumbnailField";
import { hslToHex } from "@/domain/settings/color";
import { useLibraryStore } from "@/stores/library/library";
import type { SpaceItem } from "@/modules/details/item/itemTypes";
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
