import type { Id } from "@/domain/library/library";
import { centerOf, orbit, uprightAngle } from "@/engine/camera/turn";
import type { Point } from "@/engine/camera/camera";
import { unionRect } from "@/domain/canvas/space";
import { useLibraryStore } from "@/stores/library/library";
import { turnOf } from "@/stores/canvas/viewTurn";

/** Stands newly created items upright for this canvas, turning them as one block. */
export async function settleNew(
  canvasId: string,
  placements: Id[],
  anchor?: Point,
) {
  const degrees = uprightAngle(turnOf(canvasId));
  if (!degrees) return;
  const { library, settle } = useLibraryStore.getState();
  const found = placements.flatMap((id) => library.placements[id] ?? []);
  if (found.length === 0) return;
  const about = anchor ?? centerOf(unionRect(found.map((p) => p.rect)));
  await settle(
    found.map((p) => ({
      placement: p.id,
      rect: orbit(p.rect, degrees, about),
      rotation: degrees,
    })),
  );
}
