import { describe, expect, it } from "vitest";
import { activeBottomNavIndex, usableBottomNavItems } from "./bottom-navigation";

const items = [
  { label: "Home", to: "/", icon: "home" },
  { label: "Channels", to: "/channels", icon: "tv" },
  { label: "Movies", to: "/movies", icon: "film" },
];

describe("bottom navigation", () => {
  it("marks nested destinations without marking Home", () => {
    expect(activeBottomNavIndex(items, "/movies/caught-up1")).toBe(2);
    expect(activeBottomNavIndex(items, "/profile")).toBe(-1);
    expect(activeBottomNavIndex(items, "/")).toBe(0);
  });

  it("keeps at most five valid internal destinations", () => {
    const configured = [...items, { label: "Bad", to: "https://example.com", icon: "home" }, { label: "Profile", to: "/profile", icon: "user" }, { label: "Games", to: "/games", icon: "gamepad" }, { label: "Extra", to: "/guide", icon: "home" }];
    expect(usableBottomNavItems(configured).map((item) => item.label)).toEqual(["Home", "Channels", "Movies", "Profile", "Games"]);
  });
});
