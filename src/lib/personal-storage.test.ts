import { describe, expect, it } from "vitest";
import { personalStorageKey } from "./personal";

describe("profile activity storage", () => {
  it("uses separate keys for each viewing profile", () => {
    expect(personalStorageKey("lettflix.progress", "child")).toBe("lettflix.progress.child");
    expect(personalStorageKey("lettflix.progress", "adult")).toBe("lettflix.progress.adult");
    expect(personalStorageKey("lettflix.progress", "child")).not.toBe(personalStorageKey("lettflix.progress", "adult"));
  });

  it("preserves existing account activity on its original key", () => {
    expect(personalStorageKey("lettflix.mylist", null)).toBe("lettflix.mylist");
  });
});
