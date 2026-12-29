import { describe, expect, it } from "vitest";
import { activeBottomNavIndex, isMusicPath, MUSIC_NAV, usableBottomNavItems, leftMusic, showsMusicMenu } from "./bottom-navigation";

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

  it("switches to the music menu only inside LETT Music, with a way back to Lettflix", () => {
    expect(["/music", "/music/album/x"].every(isMusicPath)).toBe(true);
    expect(["/", "/movies", "/musicals"].some(isMusicPath)).toBe(false);
    expect(MUSIC_NAV.at(-1)?.to).toBe("/");
    expect(MUSIC_NAV[activeBottomNavIndex(MUSIC_NAV, "/music/library")]?.label).toBe("Library");
    expect(MUSIC_NAV[activeBottomNavIndex(MUSIC_NAV, "/music/album/x")]?.label).toBe("Home");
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

describe("moving between LETT Music and Lettflix", () => {
  it("announces only a real move to Lettflix", () => {
    expect([leftMusic("/music", "/"), leftMusic("/music/new", "/movies"), leftMusic("/music", "/music/new"), leftMusic("/", "/movies"), leftMusic("/", "/music"), leftMusic("/music", "/auth")]).toEqual([true, true, false, false, false, false]);
  });
});

describe("the music menu before launch", () => {
  it("never shows on the artist sign-up pages until music is open", () => {
    for (const path of ["/music/join", "/music/artist-admin", "/music/join/"]) {
      expect([showsMusicMenu(path, false, false), showsMusicMenu(path, false, true), showsMusicMenu(path, true, true)]).toEqual([false, false, true]);
    }
    expect([showsMusicMenu("/music", false, true), showsMusicMenu("/movies", true, true)]).toEqual([false, false]);
  });
});
