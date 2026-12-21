import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useCommitOnRelease } from "./useCommitOnRelease";

const release = () =>
  act(() => void window.dispatchEvent(new Event("pointerup")));

describe("useCommitOnRelease", () => {
  it("commits once, on release", () => {
    const onCommit = vi.fn();
    const { result } = renderHook(() =>
      useCommitOnRelease("#000000", onCommit),
    );
    act(() => result.current.change("#ff0000"));
    expect(result.current.live).toBe("#ff0000");
    expect(onCommit).not.toHaveBeenCalled();
    release();
    release();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith("#ff0000");
  });
  it("does nothing when released with no change", () => {
    const onCommit = vi.fn();
    renderHook(() => useCommitOnRelease("#000000", onCommit));
    release();
    expect(onCommit).not.toHaveBeenCalled();
  });
});
