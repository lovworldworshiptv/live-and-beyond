import { describe, expect, it } from "vitest";
import { adminsOnly, placesFor, notificationActionLabel, notificationPath, notificationTarget } from "./notification-target";

describe("notification destinations", () => {
  it("keeps the Movie Fest notification inside the channel", () => {
    expect(notificationTarget("https://lettflix.com/channels/lettflix-movies")).toEqual({
      internal: true, path: "/channels/lettflix-movies", hash: "", href: "/channels/lettflix-movies",
    });
  });
  it("preserves live playback and schedule destinations across both domains", () => {
    expect(notificationTarget("https://www.lettflix.com/channels/lettflix-movies#watch")).toMatchObject({ internal: true, hash: "watch" });
    expect(notificationPath("https://lettflix.com/channels/lettflix-movies#schedule")).toBe("/channels/lettflix-movies#schedule");
  });
  it("preserves local routes and queries for native notification taps", () => {
    expect(notificationPath("/channels/lettflix-movies?service=tv#watch")).toBe("/channels/lettflix-movies?service=tv#watch");
  });
  it("does not disguise external sites as app destinations", () => {
    expect(notificationTarget("https://lettflix.com.evil.example/channels/a")).toMatchObject({ internal: false });
  });
  it("rejects unsafe schemes and protocol-relative links", () => {
    for (const url of ["javascript:alert(1)", "data:text/html,test", "//evil.example", "/\\evil.example"]) {
      expect(notificationTarget(url)).toBeNull();
    }
  });
  it("labels the Loveworld AppStore destination as an app update", () => {
    expect(notificationActionLabel("https://web.lwappstore.com/single/app/lW-APP-Y26-YN4356")).toBe("Update app");
    expect(notificationActionLabel("https://lettflix.com/channels/lettflix-gospel#watch")).toBe("Watch Now");
  });
});

describe("where a notification shows", () => {
  it("keeps Lettflix-only and LETT Music-only messages apart, and shows shared ones in both", () => {
    expect(placesFor(false)).toEqual(["both", "lettflix"]);
    expect(placesFor(true)).toEqual(["both", "music"]);
  });
  it("sends music-only messages to admins alone while LETT Music is hidden", () => {
    expect([adminsOnly("music", false), adminsOnly("music", true), adminsOnly("both", false), adminsOnly("lettflix", false)]).toEqual([true, false, false, false]);
  });
});
