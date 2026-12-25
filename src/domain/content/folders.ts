/**
 * Virtual folders for the Content panel. They only record where each item is shown, so no
 * file is ever moved. An item with no entry is at the top level.
 */
export type ContentFolder = { id: string; name: string; parent: string | null };

export type FolderTree = {
  folders: ContentFolder[];
  /** Content id to folder id. */
  items: Record<string, string>;
};

export const EMPTY_TREE: FolderTree = { folders: [], items: {} };

export function parseTree(text: string | null): FolderTree {
  if (!text) return EMPTY_TREE;
  try {
    const { folders, items } = JSON.parse(text) as Partial<FolderTree>;
    return {
      folders: Array.isArray(folders) ? folders : [],
      items: items && typeof items === "object" ? items : {},
    };
  } catch {
    return EMPTY_TREE;
  }
}

export const folderOf = (tree: FolderTree, asset: string) =>
  tree.items[asset] ?? null;

export const childFolders = (tree: FolderTree, parent: string | null) =>
  tree.folders
    .filter((folder) => folder.parent === parent)
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );

/** The folders from the top level down to this one. */
export function folderPath(
  tree: FolderTree,
  id: string | null,
): ContentFolder[] {
  const path: ContentFolder[] = [];
  let next = id;
  while (next !== null && path.length <= tree.folders.length) {
    const folder = tree.folders.find((entry) => entry.id === next);
    if (!folder) break;
    path.unshift(folder);
    next = folder.parent;
  }
  return path;
}

/** Whether `id` is `folder` or sits anywhere inside it. Everything is inside the top level. */
export const isWithin = (
  tree: FolderTree,
  id: string | null,
  folder: string | null,
) => folder === null || folderPath(tree, id).some((f) => f.id === folder);

/** A name no sibling has: "Name", "Name 2", "Name 3". */
function freeName(
  tree: FolderTree,
  parent: string | null,
  wanted: string,
  except?: string,
) {
  const taken = new Set(
    childFolders(tree, parent)
      .filter((folder) => folder.id !== except)
      .map((folder) => folder.name.toLowerCase()),
  );
  let name = wanted;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${wanted} ${n}`;
  return name;
}

export function createFolder(
  tree: FolderTree,
  parent: string | null,
  id: string,
): FolderTree {
  const folder = { id, parent, name: freeName(tree, parent, "New folder") };
  return { ...tree, folders: [...tree.folders, folder] };
}

export function renameFolder(
  tree: FolderTree,
  id: string,
  name: string,
): FolderTree {
  const folder = tree.folders.find((entry) => entry.id === id);
  if (!folder || !name.trim()) return tree;
  const next = freeName(tree, folder.parent, name.trim(), id);
  return {
    ...tree,
    folders: tree.folders.map((f) => (f.id === id ? { ...f, name: next } : f)),
  };
}

export function moveItems(
  tree: FolderTree,
  assets: string[],
  folder: string | null,
): FolderTree {
  const items = { ...tree.items };
  for (const asset of assets) {
    if (folder === null) delete items[asset];
    else items[asset] = folder;
  }
  return { ...tree, items };
}

/** A folder cannot go inside itself. */
export function moveFolder(
  tree: FolderTree,
  id: string,
  parent: string | null,
): FolderTree {
  const folder = tree.folders.find((entry) => entry.id === id);
  if (!folder || folder.parent === parent) return tree;
  if (parent !== null && isWithin(tree, parent, id)) return tree;
  const name = freeName(tree, parent, folder.name, id);
  return {
    ...tree,
    folders: tree.folders.map((f) =>
      f.id === id ? { ...f, parent, name } : f,
    ),
  };
}

/** Removes only the folder. What was in it moves up one level. */
export function deleteFolder(tree: FolderTree, id: string): FolderTree {
  const folder = tree.folders.find((entry) => entry.id === id);
  if (!folder) return tree;
  let next = tree;
  for (const child of childFolders(tree, id)) {
    next = moveFolder(next, child.id, folder.parent);
  }
  const inside = Object.keys(next.items).filter((a) => next.items[a] === id);
  next = moveItems(next, inside, folder.parent);
  return { ...next, folders: next.folders.filter((f) => f.id !== id) };
}

/** Hands an item's place to the record that replaced it. */
export function replaceItem(
  tree: FolderTree,
  from: string,
  to: string,
): FolderTree {
  return moveItems(
    moveItems(tree, [to], folderOf(tree, from)),
    [from],
    null,
  );
}
