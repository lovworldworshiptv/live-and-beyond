import { expect, it } from "vitest";
import { launchMenus } from "./music-launch";

it("puts Music in place of Games and straight before Pricing, keeping every other menu item", () => {
  const out = launchMenus(
    { items: [{ label: "Home", to: "/" }, { label: "Pricing", to: "/pricing" }] },
    { items: ["/", "/channels", "/movies", "/series", "/games"].map((to) => ({ to, label: to, icon: "x" })) },
    { tagline: "", copyright: "", note: "", columns: [{ title: "Platform", items: [] }] },
  );
  expect(out.nav.items.map((i) => i.to)).toEqual(["/", "/music", "/pricing"]);
  expect(out.bottomNav.items.map((i) => i.to)).toEqual(["/", "/channels", "/movies", "/series", "/music"]);
  expect(out.footer.columns[0]?.items).toEqual([{ label: "LETT Music", href: "/music" }]);
});
