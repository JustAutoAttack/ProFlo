export type CommentMessage = { text: string; at: number };

/** A comment's thread, oldest first. Bad or missing data reads as an empty thread. */
export function parseComment(data?: string | null): CommentMessage[] {
  try {
    const messages = JSON.parse(data ?? "")?.messages;
    return Array.isArray(messages)
      ? messages.filter((m) => typeof m?.text === "string")
      : [];
  } catch {
    return [];
  }
}

export function commentData(messages: CommentMessage[]): string {
  return JSON.stringify({ messages });
}
