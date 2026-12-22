import { describe, expect, test } from "bun:test";
import { hexFromComputed } from "./theme";

describe("hexFromComputed", () => {
  test("the two forms a browser computes a background to", () => {
    expect(hexFromComputed("rgb(159, 220, 124)")).toBe("#9fdc7c");
    expect(hexFromComputed("rgba(159, 220, 124, 1)")).toBe("#9fdc7c");
    // What `color-mix(in srgb, …)` computes to.
    expect(hexFromComputed("color(srgb 0.623529 0.862745 0.486275)")).toBe("#9fdc7c");
    expect(hexFromComputed("color(srgb 0 1 9.5e-7)")).toBe("#00ff00");
  });

  test("anything else is left alone", () => {
    expect(hexFromComputed("oklch(0.8 0.1 120)")).toBeNull();
    expect(hexFromComputed("")).toBeNull();
  });
});
