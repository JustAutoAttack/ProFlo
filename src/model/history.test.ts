import { describe, expect, it } from "vitest";
import {
  EMPTY_HISTORY,
  reconcile,
  recordAction,
  stepBack,
  stepForward,
  stepsTo,
} from "./history";

const entry = (id: number) => ({ id, label: `edit ${id}` });

function three() {
  return [1, 2, 3].reduce(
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
    const next = recordAction(back, entry(9));
    expect(next.entries.map((e) => e.id)).toEqual([1, 9]);
    expect(next.cursor).toBe(2);
  });

  it("counts the steps to any entry, and stays inside the list", () => {
    const history = stepBack(three());
    expect(stepsTo(history, 0)).toBe(-2);
    expect(stepsTo(history, 3)).toBe(1);
    expect(stepsTo(history, 2)).toBe(0);
    expect(stepsTo(history, 99)).toBe(1);
    expect(stepsTo(history, -4)).toBe(-2);
  });

  it("follows what Rust says can be undone and redone", () => {
    const history = stepBack(three());
    expect(reconcile(history, true, true)).toBe(history);
    expect(reconcile(history, false, false)).toBe(EMPTY_HISTORY);
    expect(reconcile(history, true, false).entries).toHaveLength(2);
    expect(reconcile(history, false, true).cursor).toBe(0);
  });
});
