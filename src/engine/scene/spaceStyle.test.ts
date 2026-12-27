import { afterEach, describe, expect, it } from "vitest";
import type { Space } from "@/domain/canvas/space";
import { gridOn } from "@/domain/settings/color";
import { useLookStore, type Look } from "@/stores/settings/look";
import { gridColor } from "./spaceStyle";

const NONE: Look = {
  plain: false,
  spaceBackground: null,
  spaceBorder: null,
  gridColor: null,
};

const space = (colors: Partial<Space>) => ({ hue: 200, ...colors }) as Space;

describe("gridColor", () => {
  afterEach(() => useLookStore.getState().setLook(NONE));

  it("suits the canvas when no grid color is chosen", () => {
    expect(gridColor(space({ background: "#102030" }))).toBe(gridOn("#102030"));
  });

  it("takes the space's own color before the default", () => {
    useLookStore.getState().setLook({ ...NONE, gridColor: "#222222" });
    expect(gridColor(space({ grid: "#111111" }))).toBe("#111111");
    expect(gridColor(space({}))).toBe("#222222");
  });

  it("ignores the space's own color under Plain colors", () => {
    useLookStore
      .getState()
      .setLook({ ...NONE, plain: true, gridColor: "#222222" });
    expect(gridColor(space({ grid: "#111111" }))).toBe("#222222");
  });
});
