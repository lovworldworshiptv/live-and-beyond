import { describe, expect, it } from "vitest";
import { appInstallPlatform, safeAppDownloadUrl } from "./app-install";

describe("visitor app access", () => {
  it("provides Safari guidance for iPhones and desktop-mode iPads", () => {
    expect(appInstallPlatform("iPhone Safari")).toBe("ios");
    expect(appInstallPlatform("Macintosh Safari", 5)).toBe("ios");
  });
  it("provides Android guidance without misidentifying desktop Macs", () => {
    expect(appInstallPlatform("Android Chrome")).toBe("android");
    expect(appInstallPlatform("Macintosh Safari", 0)).toBe("desktop");
  });
  it("offers only configured secure download destinations", () => {
    expect(safeAppDownloadUrl("")).toBeNull();
    expect(safeAppDownloadUrl("#")).toBeNull();
    expect(safeAppDownloadUrl("javascript:alert(1)")).toBeNull();
    expect(safeAppDownloadUrl("https://play.google.com/store/apps/details?id=com.lettflix.app")).toBe("https://play.google.com/store/apps/details?id=com.lettflix.app");
  });
});