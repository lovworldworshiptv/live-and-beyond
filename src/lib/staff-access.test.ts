import { describe, expect, it } from "vitest";
import { staffLevel } from "./staff-access";

describe("staff access", () => {
  it.each([
    [["admin"], "admin", "admin"],
    [["viewer", "lettflix_admin"], "admin", "none"],
    [["viewer", "music_admin"], "none", "admin"],
    [["lettflix_editor"], "editor", "none"],
    [["music_editor"], "none", "editor"],
    [["lettflix_editor", "music_editor"], "editor", "editor"],
    [["lettflix_editor", "music_admin"], "editor", "admin"],
    [["viewer", "creator"], "none", "none"],
  ])("%j", (roles, lettflix, music) => {
    expect([staffLevel(roles, "lettflix"), staffLevel(roles, "music")]).toEqual([lettflix, music]);
  });
});
