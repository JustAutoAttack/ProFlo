import { expect, test } from "vitest";
import { cn } from "./utils";

test("later Tailwind classes win", () => {
  expect(cn("p-2", "p-4")).toBe("p-4");
});
