import {
  Box,
  Brush,
  Download,
  Home,
  Image as ImageIcon,
  Link2,
  Trash2,
  Type,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { hslToHex } from "@/model/color";
import { hueFor } from "@/model/deriveSpaceStore";
import {
  appearancesOf,
  isLinkPlacement,
  placementsIn,
  ROOT_ID,
  type LibraryObject,
  type Placement,
} from "@/model/library";
import { useAssetStore } from "@/stores/assets";
import { useLibraryStore } from "@/stores/library";
import { useNavigationStore } from "@/stores/navigation";
import {
  canRemoveFromSpace,
  goToOriginal,
  goToPlacement,
  moveContentsOut,
  removeFromSpace,
  requestDelete,
} from "@/features/organize/actions";
import { askExportProject } from "@/features/projects/projectFiles";
import ColorField from "./ColorField";
import { CoverField } from "./CoverField";
import { Developer } from "./Developer";
import { ImageAdjust } from "./ImageAdjust";
import { ImportedFrom } from "./ImportedFrom";
import { Label } from "./Label";
import { Row } from "./Row";
import { Section } from "./Section";
import { DrawingFields, TextFields } from "./AnnotationFields";
import { TagsSection } from "./TagsSection";
import { ThumbnailField } from "./ThumbnailField";
import { TitleField } from "./TitleField";
import { TransformSection } from "./TransformSection";

const round = (n: number) => String(Math.round(n * 10) / 10);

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
  const path = useNavigationStore((state) => state.path).map(Number);

  const asset = useAssetStore((state) =>
    object.kind === "image" ? state.assets[object.assetId] : undefined,
  );

  const isHome = object.id === ROOT_ID;
  const space = object.kind === "space" ? object : null;
  const hue = hueFor(object.id);
  const inside = placement ? library.objects[placement.space]?.title : null;
  const appearances = placement ? appearancesOf(library, object.id) : [];
  const linked = placement ? isLinkPlacement(library, placement.id) : false;
  const canRemove = placement
    ? canRemoveFromSpace(library, [placement.id], path)
    : false;

  function remove() {
    if (!placement) return;
    requestDelete([placement.id]);
  }

  const rows: [string, string][] = [
    ["object id", String(object.id)],
    ["kind", object.kind],
  ];
  if (object.kind === "image") rows.push(["asset", object.assetId]);
  if (space) {
    rows.push(
      ["background", space.background ?? "null"],
      ["border", space.border ?? "null"],
      ["hue", String(hue)],
      ["contents", String(placementsIn(library, object.id).length)],
    );
  }
  if (placement) {
    rows.push(
      ["placement id", String(placement.id)],
      ["in space", String(placement.space)],
      ["group", placement.group != null ? String(placement.group) : "null"],
      ["rect", JSON.stringify(placement.rect)],
    );
  }
  rows.push(
    ["space path", path.join(" / ")],
    [
      "history",
      `undo ${canUndo ? "yes" : "no"} · redo ${canRedo ? "yes" : "no"}`,
    ],
    [
      "library",
      `${Object.keys(library.objects).length} objects · ${Object.keys(library.placements).length} placements`,
    ],
  );

  const icon = isHome ? (
    <Home className="size-3.5" />
  ) : space ? (
    <Box className="size-3.5" />
  ) : object.kind === "text" ? (
    <Type className="size-3.5" />
  ) : object.kind === "drawing" ? (
    <Brush className="size-3.5" />
  ) : (
    <ImageIcon className="size-3.5" />
  );
  const kindLabel = isHome
    ? "Home"
    : space
      ? "Space"
      : object.kind === "text"
        ? "Text"
        : object.kind === "drawing"
          ? "Drawing"
          : "Image";

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2 text-xs">
        <div className="text-muted-foreground flex items-center gap-1.5">
          {icon}
          {kindLabel}
          {!chosen && !isHome && <span>· you are inside</span>}
        </div>
        <div className="text-muted-foreground flex items-center gap-2.5 font-mono text-[11px]">
          <span title="The object itself: its content, title and colors. Shared by every link to it.">
            <span className="opacity-70">Object</span> #{object.id}
          </span>
          {placement && (
            <span title="This appearance of it on the canvas: its position, size and rotation.">
              <span className="opacity-70">Canvas</span> #{placement.id}
            </span>
          )}
        </div>
      </div>

      {placement && appearances.length > 1 && (
        <div
          className={`mb-4 rounded-md border p-2 text-xs ${
            linked ? "border-purple-500/50 bg-purple-500/10" : ""
          }`}
        >
          <div className="mb-1 flex items-center gap-1.5 font-medium">
            <Link2 className="size-3.5" />
            {linked
              ? "Linked item"
              : `Linked in ${appearances.length - 1} other place${appearances.length === 2 ? "" : "s"}`}
          </div>
          {linked && (
            <>
              <p className="text-muted-foreground mb-2">
                This is another appearance of an item whose content lives at the
                original. Its title and style can only be changed there.
                Position, size and rotation are still its own.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => goToOriginal(placement.id)}
              >
                Go to original
              </Button>
            </>
          )}
          <ul className="mt-2 space-y-1">
            {appearances.map((other, i) => (
              <li key={other.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">
                  {library.objects[other.space]?.title || "Home"}
                  {i === 0 ? " (original)" : ""}
                  {other.id === placement.id ? " · this one" : ""}
                </span>
                {other.id !== placement.id && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => goToPlacement(other.id)}
                  >
                    Show
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-4">
        <Label>Title</Label>
        <fieldset disabled={linked} className="m-0 min-w-0 border-0 p-0">
          <TitleField id={object.id} title={object.title} />
        </fieldset>
      </div>

      {chosen && placement && (
        <Section id="transform" title="Transform">
          <TransformSection key={placement.id} placement={placement} />
        </Section>
      )}

      {space && (
        <Section id="appearance" title="Appearance">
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
            {!isHome && (
              <label
                className="mt-3 flex items-center gap-2 text-xs"
                title="Leave what is inside this space out of the tree. The space itself stays listed."
              >
                <input
                  type="checkbox"
                  checked={Boolean(space.hideInTree)}
                  onChange={(event) =>
                    void useLibraryStore
                      .getState()
                      .setHideInTree(space.id, event.target.checked)
                  }
                />
                Hide contents in tree
              </label>
            )}
          </fieldset>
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
      {chosen && object.kind === "drawing" && placement && (
        <DrawingFields object={object} readOnly={linked} />
      )}

      {(space || object.kind === "image") && !isHome && (
        <Section id="tags" title="Tags">
          <TagsSection object={object} />
        </Section>
      )}

      <Section id="info" title="Info">
        {space && (
          <Row
            label="Contains"
            value={`${placementsIn(library, object.id).length} items`}
          />
        )}
        {placement && !chosen && (
          <Row
            label="Size"
            value={`${round(placement.rect.width)} × ${round(placement.rect.height)}`}
          />
        )}
        {inside && <Row label="Inside" value={inside} />}
        {asset && (
          <Row label="Pixels" value={`${asset.width} × ${asset.height}`} />
        )}
        {asset?.sourcePath && <ImportedFrom path={asset.sourcePath} />}
        {isHome && (
          <p className="text-muted-foreground text-[11px]">
            Home is the root of your library.
          </p>
        )}
      </Section>

      <div className="flex flex-wrap gap-2">
        {chosen && space && placement && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => useNavigationStore.getState().goTo(placement.id)}
          >
            Open
          </Button>
        )}
        {chosen &&
          space &&
          placement &&
          appearances.length <= 1 &&
          placementsIn(library, space.id).length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              title="Move everything inside out to where this space is, and remove the space."
              onClick={() => moveContentsOut(placement.id)}
            >
              Move contents out
            </Button>
          )}
        {chosen && placement && canRemove && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Move this out of its space, into the space around it."
            onClick={() => void removeFromSpace([placement.id], path)}
          >
            Remove from space
          </Button>
        )}
        {space && space.project && !isHome && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Save this project as a .pflop file."
            onClick={() => void askExportProject(space.id, space.title)}
          >
            <Download className="size-3.5" />
            Export project…
          </Button>
        )}
        {placement && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-destructive"
            onClick={remove}
          >
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        )}
      </div>
      {isHome && (
        <p className="text-muted-foreground mt-2 text-[11px]">
          Home can’t be deleted.
        </p>
      )}

      <Developer rows={rows} />
    </div>
  );
}
