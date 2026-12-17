/** One edit made this session, as the History panel lists it. */
export type HistoryEntry = { id: number; label: string };

/**
 * This session's edits, oldest first. `cursor` is how many of them are applied: the ones
 * after it were undone and can be redone. Rust keeps the real undo stack. This mirrors it.
 */
export type History = { entries: HistoryEntry[]; cursor: number };

export const EMPTY_HISTORY: History = { entries: [], cursor: 0 };

/** A new edit. Anything that was undone can no longer be redone. */
export function recordAction(history: History, entry: HistoryEntry): History {
  return {
    entries: [...history.entries.slice(0, history.cursor), entry],
    cursor: history.cursor + 1,
  };
}

export function stepBack(history: History): History {
  return history.cursor > 0
    ? { ...history, cursor: history.cursor - 1 }
    : history;
}

export function stepForward(history: History): History {
  return history.cursor < history.entries.length
    ? { ...history, cursor: history.cursor + 1 }
    : history;
}

/** How many steps to take to have `target` edits applied: negative undoes, positive redoes. */
export function stepsTo(history: History, target: number): number {
  const wanted = Math.min(history.entries.length, Math.max(0, target));
  return wanted - history.cursor;
}

/** Brings the list back in line with what Rust says can be undone and redone. */
export function reconcile(
  history: History,
  canUndo: boolean,
  canRedo: boolean,
): History {
  if (!canUndo && !canRedo) return EMPTY_HISTORY;
  let { entries, cursor } = history;
  if (!canUndo) cursor = 0;
  if (!canRedo) entries = entries.slice(0, cursor);
  return entries === history.entries && cursor === history.cursor
    ? history
    : { entries, cursor };
}
