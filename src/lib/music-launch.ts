import type { BottomNavConfig, FooterConfig, NavConfig } from "./homepage-defaults";

/** The menus as they will be saved at launch. Nothing uses them before that except the admin preview. */
export function launchMenus(nav: NavConfig, bottom: BottomNavConfig, footer: FooterConfig) {
  const music = { label: "Music", to: "/music" };
  const items = nav.items.filter((i) => i.to !== "/music");
  const pricing = items.findIndex((i) => i.to === "/pricing");
  const tabs = bottom.items.filter((i) => i.to !== "/music");
  const games = tabs.findIndex((i) => i.to === "/games");
  const tab = { ...music, icon: "music" };
  const platform = footer.columns.findIndex((c) => c.title === "Platform");
  return {
    nav: { ...nav, items: pricing < 0 ? [...items, music] : [...items.slice(0, pricing), music, ...items.slice(pricing)] },
    bottomNav: { ...bottom, items: games < 0 ? [...tabs.slice(0, 4), tab] : tabs.map((t, i) => (i === games ? tab : t)) },
    footer: { ...footer, columns: footer.columns.map((c, i) => (i === Math.max(platform, 0) ? { ...c, items: [...c.items.filter((x) => x.href !== "/music"), { label: "LETT Music", href: "/music" }] } : c)) },
  };
}
