import type { Id } from "@/domain/library/library";
import { memo, useMemo } from "react";
import { DashedRect } from "@/engine/scene/overlays/DashedRect";
import { unionRect, type Rect } from "@/domain/canvas/space";
import { GROUP_COLOR } from "./constants";
import { registerGroupOutline } from "@/engine/scene/objects/draggedElements";

interface Props {
  groupRects: Map<Id, Rect[]>;
  groupRectIds: Map<Id, string[]>;
  zoom: number;
}

function GroupOutline({
  list,
  ids,
  zoom,
}: {
  list: Rect[];
  ids: string[];
  zoom: number;
}) {
  const pad = 6 / zoom;
  const radius = 4 / zoom;

  const box = useMemo(() => unionRect(list), [list]);
  const width = box.width + 2 * pad;
  const height = box.height + 2 * pad;

  return (
    <div
      ref={(element) => registerGroupOutline(ids, element, pad)}
      className="pointer-events-none absolute"
      style={{
        left: box.x - pad,
        top: box.y - pad,
        width,
        height,
        opacity: 0.7,
      }}
    >
      <DashedRect
        width={box.width}
        height={box.height}
        color={GROUP_COLOR}
        radius={radius}
        pad={pad}
      />
    </div>
  );
}

function GroupOutlinesImpl({ groupRects, groupRectIds, zoom }: Props) {
  const groups = [];

  for (const [group, list] of groupRects) {
    if (list.length < 2) continue;

    groups.push(
      <GroupOutline
        key={group}
        list={list}
        ids={groupRectIds.get(group) ?? []}
        zoom={zoom}
      />,
    );
  }

  return <>{groups}</>;
}

export const GroupOutlines = memo(GroupOutlinesImpl);
