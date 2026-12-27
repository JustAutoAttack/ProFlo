import { Label } from "@/components/Label";
import { Section } from "@/components/Section";
import { DrawingFields } from "@/modules/details/annotation/DrawingFields";
import { ShapeFields } from "@/modules/details/annotation/ShapeFields";
import { TextFields } from "@/modules/details/annotation/TextFields";
import { Developer } from "@/modules/details/Developer";
import { developerRows } from "@/modules/details/developerRows";
import { TitleField } from "@/modules/details/fields/TitleField";
import { ImageAdjust } from "@/modules/details/sections/ImageAdjust";
import { SpaceAppearance } from "@/modules/details/sections/SpaceAppearance";
import { TagsSection } from "@/modules/details/sections/TagsSection";
import { TransformSection } from "@/modules/details/sections/TransformSection";
import { hueFor } from "@/domain/canvas/deriveSpaceStore";
import {
  appearancesOf,
  isLinkPlacement,
  ROOT_ID,
  type LibraryObject,
  type Placement,
} from "@/domain/library/library";
import { DocumentColors } from "@/modules/details/sections/DocumentColors";
import { useAssetStore } from "@/stores/library/assets";
import { useLibraryStore } from "@/stores/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { ItemActions } from "./ItemActions";
import { ItemInfo } from "./ItemInfo";
import { KindHeader } from "./KindHeader";
import { LinkedNotice } from "./LinkedNotice";

export function ItemDetails({
  object,
  placement,
  chosen,
}: {
  object: LibraryObject;
  /** Where the item sits. Home has none. */
  placement: Placement | undefined;
  /** True if the item is selected, false if this is the space you are standing in. */
  chosen: boolean;
}) {
  const library = useLibraryStore((state) => state.library);
  const canUndo = useLibraryStore((state) => state.canUndo);
  const canRedo = useLibraryStore((state) => state.canRedo);
  const path = useNavigationStore((state) => state.path);

  const asset = useAssetStore((state) =>
    object.kind === "image" || object.kind === "document"
      ? state.assets[object.assetId]
      : undefined,
  );

  const isHome = object.id === ROOT_ID;
  const space = object.kind === "space" ? object : null;
  const hue = hueFor(object.id);
  const appearances = placement ? appearancesOf(library, object.id) : [];
  const linked = placement ? isLinkPlacement(library, placement.id) : false;
  const rows = developerRows({
    object,
    placement,
    library,
    path,
    canUndo,
    canRedo,
    hue,
  });

  return (
    <div>
      <KindHeader object={object} chosen={chosen} />

      {placement && appearances.length > 1 && (
        <LinkedNotice
          library={library}
          placement={placement}
          appearances={appearances}
          linked={linked}
        />
      )}

      <div className="mb-4">
        <Label>Title</Label>
        <fieldset disabled={linked} className="m-0 min-w-0 border-0 p-0">
          <TitleField id={object.id} title={object.title} />
        </fieldset>
      </div>

      {chosen && placement && object.kind !== "comment" && (
        <Section id="transform" title="Transform">
          <TransformSection key={placement.id} placement={placement} />
        </Section>
      )}

      {space && (
        <Section id="appearance" title="Appearance">
          <SpaceAppearance
            space={space}
            hue={hue}
            isHome={isHome}
            linked={linked}
          />
        </Section>
      )}

      {object.kind === "document" && (
        <Section id="document" title="Colors">
          <DocumentColors object={object} readOnly={linked} />
        </Section>
      )}

      {chosen && object.kind === "image" && placement && (
        <Section id="crop" title="Crop">
          <ImageAdjust placement={placement} />
        </Section>
      )}
      {chosen && object.kind === "text" && placement && (
        <TextFields object={object} placement={placement} readOnly={linked} />
      )}
      {chosen && object.kind === "shape" && placement && (
        <ShapeFields object={object} readOnly={linked} />
      )}
      {chosen && object.kind === "drawing" && placement && (
        <DrawingFields object={object} readOnly={linked} />
      )}

      {(space || object.kind === "image" || object.kind === "document") &&
        !isHome && (
          <Section id="tags" title="Tags">
            <TagsSection object={object} />
          </Section>
        )}

      <Section id="info" title="Info">
        <ItemInfo
          library={library}
          object={object}
          placement={placement}
          chosen={chosen}
          asset={asset}
          isHome={isHome}
        />
      </Section>

      <ItemActions
        library={library}
        object={object}
        placement={placement}
        chosen={chosen}
        appearances={appearances}
        path={path}
        isHome={isHome}
      />

      <Developer rows={rows} />
    </div>
  );
}
