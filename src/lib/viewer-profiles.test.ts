import { describe, expect, it } from "vitest";
import { MAX_PROFILES, normalizeViewerProfiles } from "./viewer-profiles";

const profile = (index: number) => ({ id: `p${index}`, name: `Viewer ${index}`, color: "#1E5EFF" });

describe("viewer profiles", () => {
  it("allows at most seven created profiles", () => {
    expect(MAX_PROFILES).toBe(7);
    expect(normalizeViewerProfiles(Array.from({ length: 8 }, (_, index) => profile(index)))).toHaveLength(7);
  });

  it("drops malformed and duplicate saved profiles", () => {
    expect(normalizeViewerProfiles([profile(1), profile(1), { id: "bad" }, null]).map((item) => item.id)).toEqual(["p1"]);
  });
});
