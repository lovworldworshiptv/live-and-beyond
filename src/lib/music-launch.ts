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

type LaunchFacts = {
  artists: { id: string; is_published: boolean; deleted_at: string | null; photo_url: string | null; biography: string | null }[];
  songs: { primary_artist_id: string; rights_confirmed_at: string | null; access_confirmed_at: string | null }[];
  percent: number | null; paymentPassed: boolean; androidReady: boolean;
};
/** Everything that must be true before LETT Music opens to visitors. */
export function launchChecks({ artists, songs, percent, paymentPassed, androidReady }: LaunchFacts): { label: string; ok: boolean }[] {
  const ready = artists.filter((a) => a.is_published && !a.deleted_at && a.photo_url && a.biography && songs.filter((s) => s.primary_artist_id === a.id).length >= 2).length;
  const all = (done: (s: LaunchFacts["songs"][number]) => unknown) => songs.length > 0 && songs.every(done);
  const count = (done: (s: LaunchFacts["songs"][number]) => unknown) => `${songs.filter(done).length} of ${songs.length} published songs`;
  return [
    { label: `4 published artists with a photo, biography and 2 songs (${ready} ready)`, ok: ready >= 4 },
    { label: `Rights confirmed for every song (${count((s) => s.rights_confirmed_at)})`, ok: all((s) => s.rights_confirmed_at) },
    { label: `Free or Premium confirmed for every song (${count((s) => s.access_confirmed_at)})`, ok: all((s) => s.access_confirmed_at) },
    { label: `Artist percentage set${percent ? ` (${percent}%)` : ""}`, ok: percent !== null && percent > 0 && percent <= 100 },
    { label: `A real subscription payment confirmed on the website${paymentPassed ? "" : " (not done: no approved Espees payment yet)"}`, ok: paymentPassed },
    { label: "Android app ready", ok: androidReady },
  ];
}
