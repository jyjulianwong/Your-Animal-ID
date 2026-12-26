import { describe, expect, it } from "vitest";
import { fileName } from "./card";
import { fitWithin } from "./image";

describe("fitWithin", () => {
  it("shrinks the longer side to the limit and keeps the proportions", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1024, height: 768 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 768, height: 1024 });
  });
  it("never enlarges", () => {
    expect(fitWithin(500, 400)).toEqual({ width: 500, height: 400 });
  });
});

describe("fileName", () => {
  it("keeps letters and digits only", () => {
    expect(fileName("Sam The Great!")).toBe("animal-id-sam-the-great.png");
    expect(fileName("../../etc")).toBe("animal-id-etc.png");
  });
  it("has a fallback", () => {
    expect(fileName("★★★")).toBe("animal-id-me.png");
  });
});
