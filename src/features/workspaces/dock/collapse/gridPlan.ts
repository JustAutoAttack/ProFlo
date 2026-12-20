import { COLLAPSED_SIZE, OPEN_MAX, OPEN_MIN } from "./collapseConstants";

type Leaf = { type: "leaf"; data: { id: string } };
type Branch = { type: "branch"; data: GridNode[] };
export type GridNode = Leaf | Branch;

export type Limits = {
  minimumWidth: number;
  maximumWidth: number;
  minimumHeight: number;
  maximumHeight: number;
};

export function openLimits(): Limits {
  return {
    minimumWidth: OPEN_MIN,
    maximumWidth: OPEN_MAX,
    minimumHeight: OPEN_MIN,
    maximumHeight: OPEN_MAX,
  };
}

/** Collects the id of every dock in a grid. */
export function leafIds(node: GridNode, into: Set<string>) {
  if (node.type === "leaf") into.add(node.data.id);
  else node.data.forEach((child) => leafIds(child, into));
}

/**
 * Each dock collapses along the axis its siblings are split on. A column whose docks
 * are all collapsed collapses as a whole along its own parent's axis. When everything
 * in a split is collapsed there is nothing left to take the space, so those stretch.
 */
export function planLimits(
  root: GridNode,
  horizontal: boolean,
  collapsed: Set<string>,
) {
  const out = new Map<string, Limits>();
  const done = (node: GridNode): boolean =>
    node.type === "leaf" ? collapsed.has(node.data.id) : node.data.every(done);

  function walk(node: GridNode, across: boolean, inherited: Limits) {
    if (node.type === "leaf") {
      out.set(node.data.id, inherited);
      return;
    }
    const all = node.data.every(done);
    for (const child of node.data) {
      const limits = { ...inherited };
      if (!all && done(child)) {
        if (across) {
          limits.minimumWidth = COLLAPSED_SIZE;
          limits.maximumWidth = COLLAPSED_SIZE;
        } else {
          limits.minimumHeight = COLLAPSED_SIZE;
          limits.maximumHeight = COLLAPSED_SIZE;
        }
      }
      walk(child, !across, limits);
    }
  }

  walk(root, horizontal, openLimits());
  return out;
}
