import { describe, expect, it } from "vitest";
import { timeOptions } from "./clockFormat";

describe("timeOptions", () => {
  it("forces 24-hour when chosen", () => {
    expect(timeOptions("24h")).toEqual({
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  });

  it("forces 12-hour when chosen", () => {
    expect(timeOptions("12h")).toEqual({
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  });

  it("follows the system when it says 24-hour", () => {
    expect(timeOptions("system", true)).toEqual(timeOptions("24h"));
  });

  it("follows the system when it says 12-hour", () => {
    expect(timeOptions("system", false)).toEqual(timeOptions("12h"));
  });

  it("leaves the choice to the webview when the system is unknown", () => {
    expect(timeOptions("system", null)).toEqual({
      hour: "numeric",
      minute: "2-digit",
    });
  });
});
