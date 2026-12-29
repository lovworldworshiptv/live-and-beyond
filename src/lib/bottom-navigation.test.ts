import { describe, expect, it } from "vitest";
import { activeBottomNavIndex, usableBottomNavItems } from "./bottom-navigation";

const items = [
  { label: "Home", to: "/", icon: "home" },
  { label: "Channels", to: "/channels", icon: "tv" },
  { label: "Movies", to: "/movies", icon: "film" },
];

describe("bottom navigation", () => {
  it("keeps Games distinct from Home even with an old saved icon", () => {
    const configured = usableBottomNavItems([
      { label: "Home", to: "/", icon: "home" },
      { label: "Games", to: "/games", icon: "home" },
    ]);
    expect(configured[1]?.icon).toBe("gamepad");
    expect(configured[0]?.icon).toBe("home");
    expect(activeBottomNavIndex(configured, "/games")).toBe(1);
    expect(activeBottomNavIndex(configured, "/")).toBe(0);
  });

  it("gives Series its own icon in place of the old sparkle, keeping an admin's choice", () => {
    const icon = (saved: string) => usableBottomNavItems([{ label: "Series", to: "/series", icon: saved }])[0]?.icon;
    expect(icon("sparkles")).toBe("series");
    expect(icon("tv")).toBe("tv");
  });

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
