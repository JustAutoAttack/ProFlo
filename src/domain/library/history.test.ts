import { describe, expect, it } from "vitest";
import {
  EMPTY_HISTORY,
  reconcile,
  recordAction,
  stepBack,
  stepForward,
  stepsTo,
} from "./history";

const entry = (id: string) => ({ id, label: `edit ${id}` });

function three() {
  return ["a", "b", "c"].reduce(
    (history, id) => recordAction(history, entry(id)),
    EMPTY_HISTORY,
  );
}

describe("history", () => {
  it("records edits and moves the cursor with undo and redo", () => {
    const history = three();
    expect(history.cursor).toBe(3);
    expect(stepBack(history).cursor).toBe(2);
    expect(stepForward(stepBack(history)).cursor).toBe(3);
    expect(stepBack(EMPTY_HISTORY)).toBe(EMPTY_HISTORY);
    expect(stepForward(history)).toBe(history);
  });

  it("a new edit drops what was undone", () => {
    const back = stepBack(stepBack(three()));
    const next = recordAction(back, entry("d"));
    expect(next.entries.map((e) => e.id)).toEqual(["a", "d"]);
    expect(next.cursor).toBe(2);
  });

  it("counts the steps to any entry, and stays inside the list", () => {
    const history = stepBack(three());
    expect(stepsTo(history, "a")).toBe(-1);
    expect(stepsTo(history, "c")).toBe(1);
    expect(stepsTo(history, "b")).toBe(0);
    expect(stepsTo(history, "missing")).toBe(0);
  });

  it("follows what Rust says can be undone and redone", () => {
    const history = stepBack(three());
    expect(reconcile(history, true, true)).toBe(history);
    expect(reconcile(history, false, false)).toBe(EMPTY_HISTORY);
    expect(reconcile(history, true, false).entries).toHaveLength(2);
    expect(reconcile(history, false, true).cursor).toBe(0);
  });
});
