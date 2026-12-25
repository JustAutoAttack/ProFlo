import type { StoreApi } from "zustand";
import * as ipc from "@/ipc/library";
import { announceLibraryChanged } from "@/ipc/sync";
import { WINDOW_LABEL } from "@/ipc/windowLabel";
import {
  reconcile,
  recordAction,
  stepBack,
  stepForward,
} from "@/domain/library/history";
import {
  applyEdits,
  createdPlacementIds,
  fromSnapshot,
  type Applied,
} from "@/domain/library/library";
import { noticeKindFor } from "@/domain/settings/notices";
import { applyTagEdits, tagsFromSnapshot } from "@/domain/library/tags";
import { useAssetStore } from "./assets";
import { pushEvent } from "@/stores/ui/feed";
import { enqueue, takeNote } from "./libraryQueue";
import type { LibraryStore } from "./libraryTypes";

let historySeq = 0;

export type RunOptions = {
  /** What the call is. Undo and redo move along the history instead of adding to it. */
  kind?: "do" | "undo" | "redo";
  /** Words for the notice, instead of Rust's label. */
  note?: string;
  /** Skips the notice, for a call that is one step of a longer jump. */
  quiet?: boolean;
};

/** The plumbing every library action goes through: queue it, apply Rust's edits, tell the user. */
export function createRunner(set: StoreApi<LibraryStore>["setState"]) {
  async function fetchSnapshot(keepError = false) {
    try {
      const snapshot = await ipc.loadSnapshot();
      set((state) => ({
        ready: true,
        library: fromSnapshot(snapshot),
        canUndo: snapshot.canUndo,
        canRedo: snapshot.canRedo,
        history: reconcile(state.history, snapshot.canUndo, snapshot.canRedo),
        tags: tagsFromSnapshot(snapshot),
        error: keepError ? state.error : null,
      }));
    } catch (error) {
      set({ error: String(error) });
    }
  }

  function describe(applied: Applied, prefix: string): string {
    const imported = /^Import (images|documents|files)$/.exec(applied.label);
    if (!prefix && imported) {
      const count = createdPlacementIds(applied).length;
      const noun = imported[1].slice(0, -1);
      return `Imported ${count} ${noun}${count === 1 ? "" : "s"}`;
    }
    return prefix + applied.label;
  }

  function run(
    call: () => Promise<Applied | null>,
    options: RunOptions = {},
  ): Promise<Applied | null> {
    // Taken now, before anything is awaited, so it belongs to the action that asked for it
    const queuedNote = takeNote();
    const note = options.note ?? queuedNote;
    const kind = options.kind ?? "do";
    const asked = performance.now();
    return enqueue(async () => {
      const started = performance.now();
      const applied = await call().catch((error) => {
        set({ error: String(error) }); // Rust refused it and changed nothing
        pushEvent(String(error), "error");
        return null;
      });
      if (!applied) return null;
      const saved = performance.now();
      const prefix =
        kind === "undo" ? "Undo: " : kind === "redo" ? "Redo: " : "";
      const label = note ?? describe(applied, prefix);
      try {
        set((state) => {
          let history = state.history;
          if (kind === "undo") history = stepBack(history);
          else if (kind === "redo") history = stepForward(history);
          else if (applied.edits.length > 0) {
            history = recordAction(history, { id: ++historySeq, label });
          }
          return {
            library: applyEdits(state.library, applied.edits),
            tags: applyTagEdits(state.tags, applied.edits),
            canUndo: applied.canUndo,
            canRedo: applied.canRedo,
            history: reconcile(history, applied.canUndo, applied.canRedo),
            error: null,
          };
        });
      } catch (error) {
        set({ error: String(error) });
        await fetchSnapshot(true); // out of sync: take Rust's version
      }
      // Temporary timing log. "update" covers applying the edits and the
      // re-rendering that happens immediately; "settled" is two frames later.
      const updated = performance.now();
      const ms = (from: number, to: number) => `${Math.round(to - from)}ms`;
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          console.log(
            `[perf] ${applied.label}: queued ${ms(asked, started)}, ` +
              `rust ${ms(started, saved)}, update ${ms(saved, updated)}, ` +
              `settled ${ms(updated, performance.now())}, ` +
              `edits ${applied.edits.length}`,
          ),
        ),
      );
      if (applied.edits.length > 0) {
        void announceLibraryChanged(WINDOW_LABEL).catch(() => undefined);
      }
      if (applied.edits.length > 0 && !options.quiet) {
        pushEvent(label, "info", noticeKindFor(label, "organize"));
      }
      return applied;
    });
  }

  /** After a permanent delete, forgets the images that went with it. */
  async function purge(call: () => Promise<Applied>) {
    await run(call);
    await useAssetStore
      .getState()
      .sync()
      .catch((error) => console.warn("Could not refresh images", error));
  }

  return { fetchSnapshot, run, purge };
}
