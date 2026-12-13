import { describe, expect, it } from "vitest";
import { canOpenForViewer, filterForViewer, isChildrenCategory, isKidsViewerPath } from "./viewer-content";

const items = [
  { id: "kids", category: "Kids & Family" },
  { id: "children", category: "Children" },
  { id: "animation", category: "Animation" },
  { id: "news", category: "News" },
];

describe("Kids profile catalogue boundaries", () => {
  it("allows only explicitly Kids or Children categories", () => {
    expect(filterForViewer(items, true).map((item) => item.id)).toEqual(["kids", "children"]);
    expect(isChildrenCategory("Children's Stories")).toBe(true);
    expect(isChildrenCategory("Animation")).toBe(false);
  });

  it("denies direct playback for non-children categories", () => {
    expect(canOpenForViewer(items[0]!, true)).toBe(true);
    expect(canOpenForViewer(items[2]!, true)).toBe(false);
    expect(canOpenForViewer(items[3]!, false)).toBe(true);
  });

  it("blocks general catalogue and payment routes for Kids profiles", () => {
    expect(isKidsViewerPath("/movies/caught-up1")).toBe(true);
    expect(isKidsViewerPath("/games")).toBe(false);
    expect(isKidsViewerPath("/ppv/event")).toBe(false);
    expect(isKidsViewerPath("/collections/general")).toBe(false);
    expect(isKidsViewerPath("/profiles")).toBe(true);
  });
});
