import { describe, expect, it } from "vitest";
import { androidIntentUrl, appDeepLink } from "./app-open";
const links = { playStoreUrl: "https://play.google.com/store/apps/details?id=com.lettflix.app", loveworldAppStoreUrl: "", androidPackage: "com.lettflix.app", appScheme: "lettflix" };
describe("app open links", () => {
  it("opens the exact shared account inside the app", () => {
    expect(appDeepLink(links, "channel", "abc")).toBe("lettflix://open/channel/abc");
  });
  it("falls back to the Play Store when the app is missing", () => {
    const url = androidIntentUrl(links, "creator", "u1", "https://lettflix.com/channels");
    expect(url).toContain("package=com.lettflix.app");
    expect(url).toContain(`S.browser_fallback_url=${encodeURIComponent(links.playStoreUrl)}`);
  });
  it("falls back to Loveworld AppStore when it is the configured store", () => {
    const store = "https://web.lwappstore.com/single/app/lW-APP-Y26-YN4356";
    const url = androidIntentUrl({ ...links, playStoreUrl: "", loveworldAppStoreUrl: store, androidPackage: "tv.lettflix.app" }, "channel", "lettflix-movies", "https://lettflix.com/channels/lettflix-movies");
    expect(url).toContain("package=tv.lettflix.app");
    expect(url).toContain(`S.browser_fallback_url=${encodeURIComponent(store)}`);
  });
});
