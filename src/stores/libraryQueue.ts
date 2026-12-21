let chain: Promise<unknown> = Promise.resolve();

/** Runs tasks one after another, so results apply in the order the actions were sent. */
export function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const next = chain.then(task);
  chain = next.catch(() => undefined);
  return next;
}

let pendingNote: string | null = null;

/**
 * Words the notice of the very next action as `note`, instead of the label Rust gave it.
 * Call it right before the store action, with nothing awaited in between.
 */
export function noteNext(note: string) {
  pendingNote = note;
  queueMicrotask(() => {
    if (pendingNote === note) pendingNote = null;
  });
}

/** Takes the note set by noteNext, if there is one, and clears it. */
export function takeNote(): string | null {
  const note = pendingNote;
  pendingNote = null;
  return note;
}
