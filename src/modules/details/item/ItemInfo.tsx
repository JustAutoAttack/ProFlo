import { Row } from "@/components/Row";
import { ImportedFrom } from "@/modules/details/sections/ImportedFrom";
import {
  placementsIn,
  type LibraryObject,
  type Placement,
} from "@/domain/library/library";
import type { Library } from "./itemTypes";

const round = (n: number) => String(Math.round(n * 10) / 10);

/** The rows inside the Info section. The Section wrapper stays in ItemDetails. */
export function ItemInfo({
  library,
  object,
  placement,
  chosen,
  asset,
  isHome,
}: {
  library: Library;
  object: LibraryObject;
  placement: Placement | undefined;
  chosen: boolean;
  asset:
    | {
        width: number;
        height: number;
        sourcePath?: string | null;
        live?: boolean;
        missing?: boolean;
      }
    | undefined;
  isHome: boolean;
}) {
  const space = object.kind === "space" ? object : null;
  const inside = placement ? library.objects[placement.space]?.title : null;
  return (
    <>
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
      {asset?.sourcePath && (
        <ImportedFrom
          path={asset.sourcePath}
          live={asset.live}
          missing={asset.missing}
        />
      )}
      {isHome && (
        <p className="text-muted-foreground text-[11px]">
          Home is the root of your library.
        </p>
      )}
    </>
  );
}
