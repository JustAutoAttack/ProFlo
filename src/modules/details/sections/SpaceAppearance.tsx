import { CoverField } from "@/modules/details/fields/CoverField";
import ColorField from "@/modules/details/fields/ColorField";
import { ThumbnailField } from "@/modules/details/fields/ThumbnailField";
import { gridOn, hslToHex } from "@/domain/settings/color";
import { useLibraryStore } from "@/stores/library/library";
import { useSettingsStore } from "@/stores/settings/settings";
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
  const defaultBackground = useSettingsStore(
    (state) => state.settings.spaceBackground,
  );
  const defaultGrid = useSettingsStore((state) => state.settings.gridColor);
  // What the grid looks like without a color of its own
  const background = space.background || defaultBackground;
  const gridFallback =
    defaultGrid || (background ? gridOn(background) : hslToHex(hue, 5, 86));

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
        label="Grid"
        value={space.grid ?? null}
        fallback={gridFallback}
        onCommit={(color) =>
          void useLibraryStore.getState().setGrid(space.id, color)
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
