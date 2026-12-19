type Handler = (paths: string[]) => Promise<void>;

let handler: Handler | null = null;

export function setImagePaste(next: Handler | null) {
  handler = next;
}

/** Imports these paths at the pointer. Returns false if no canvas is mounted to receive them. */
export async function pasteImagePaths(paths: string[]): Promise<boolean> {
  if (!handler) return false;
  await handler(paths);
  return true;
}
