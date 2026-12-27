import {
  emptyLibrary,
  legacyId,
  ROOT_ID,
  type Id,
  type LibraryObject,
  type LibraryState,
  type NewNode,
} from "@/domain/library/library";

/** Builds the library a plan would create, without Rust. For tests. */
export function planToLibrary(nodes: NewNode[]): LibraryState {
  const state = emptyLibrary();
  state.objects[ROOT_ID] = { id: ROOT_ID, kind: "space", title: "Home" };
  let count = 2;
  const next = () => legacyId(count++);

  function add(parent: Id, node: NewNode) {
    const object: LibraryObject =
      node.kind === "space"
        ? { id: next(), kind: "space", title: node.title }
        : {
            id: next(),
            kind: "image",
            title: node.title,
            assetId: node.assetId,
          };
    state.objects[object.id] = object;
    const id = next();
    state.placements[id] = {
      id,
      space: parent,
      object: object.id,
      rect: node.rect,
    };
    if (node.kind === "space") {
      for (const child of node.children ?? []) add(object.id, child);
    }
  }

  for (const node of nodes) add(ROOT_ID, node);
  return state;
}
