/** Images from one dropped folder, with the folder names leading to them. */
export type DroppedFolder = { path: string[]; files: File[] };

const MAX_DEPTH = 16;
const MAX_IMAGES = 2000;

/**
 * The folders in a drop and the loose files beside them, or null if no folder was dropped.
 * Call it inside the drop handler: the entries are gone once the event is over.
 */
export function droppedFolders(data: DataTransfer | null) {
  const entries = Array.from(data?.items ?? [])
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => !!entry);
  if (!entries.some((entry) => entry.isDirectory)) return null;
  return {
    files: Array.from(data?.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    ),
    folders: entries.filter(
      (entry): entry is FileSystemDirectoryEntry => entry.isDirectory,
    ),
  };
}

async function entriesIn(folder: FileSystemDirectoryEntry) {
  const reader = folder.createReader();
  const all: FileSystemEntry[] = [];
  // Each call returns only some of the entries, until it returns none
  for (;;) {
    const some = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject),
    );
    if (some.length === 0) return all;
    all.push(...some);
  }
}

/** Reads dropped folders. With `deep`, subfolders are read too. */
export async function readFolders(
  folders: FileSystemDirectoryEntry[],
  deep: boolean,
): Promise<DroppedFolder[]> {
  const found: DroppedFolder[] = [];
  let total = 0;
  async function walk(folder: FileSystemDirectoryEntry, above: string[]) {
    const path = [...above, folder.name];
    const files: File[] = [];
    const inside = (await entriesIn(folder))
      .filter((entry) => !entry.name.startsWith("."))
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      );
    for (const entry of inside) {
      if (entry.isFile) {
        if (!/\.(png|jpe?g|webp|gif)$/i.test(entry.name)) continue;
        if (++total > MAX_IMAGES) {
          throw new Error(`Drop at most ${MAX_IMAGES} images at once.`);
        }
        files.push(
          await new Promise<File>((resolve, reject) =>
            (entry as FileSystemFileEntry).file(resolve, reject),
          ),
        );
      } else if (deep && path.length < MAX_DEPTH) {
        await walk(entry as FileSystemDirectoryEntry, path);
      }
    }
    if (files.length > 0) found.push({ path, files });
  }
  for (const folder of folders) await walk(folder, []);
  return found;
}
