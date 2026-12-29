import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCmsSetting } from "@/lib/cms-catalog";
import { defaultBottomNav, defaultFooter, defaultNav, type BottomNavConfig, type FooterConfig, type NavConfig } from "@/lib/homepage-defaults";
import { usableBottomNavItems } from "@/lib/bottom-navigation";
import { bottomNavIcon } from "@/lib/bottom-nav-icons";
import { launchChecks, launchMenus } from "@/lib/music-launch";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { attempt, musicMeta, type Artist } from "./shared";

export function LaunchPanel({ artists }: { artists: Artist[] }) {
  const { value: nav } = useCmsSetting<NavConfig>("nav", defaultNav);
  const { value: bottom } = useCmsSetting<BottomNavConfig>("bottomNav", defaultBottomNav);
  const { value: footer } = useCmsSetting<FooterConfig>("footer", defaultFooter);
  const client = useQueryClient();
  const facts = useQuery({ queryKey: ["admin-music", "launch"], meta: musicMeta, queryFn: async () => {
    const [songs, settings, payment] = await Promise.all([
      supabase.from("music_tracks").select("primary_artist_id, rights_confirmed_at, access_confirmed_at").eq("status", "approved").is("deleted_at", null).limit(1000),
      supabase.from("cms_settings").select("key, value").in("key", ["musicRoyalties", "musicLaunch"]), supabase.rpc("music_payment_passed"),
    ]);
    if (songs.error || settings.error || payment.error) throw new Error("launch checklist");
    const setting = (key: string) => settings.data.find((s) => s.key === key)?.value as { percent?: number; androidReady?: boolean } | undefined;
    return { songs: songs.data, percent: setting("musicRoyalties")?.percent ?? null, androidReady: setting("musicLaunch")?.androidReady === true, paymentPassed: payment.data === true };
  } });
  const menus = launchMenus(nav, bottom, footer);
  const checks = facts.data ? launchChecks({ ...facts.data, artists }) : [];
  const setAndroid = async (androidReady: boolean) => { if (await attempt(() => supabase.from("cms_settings").upsert({ key: "musicLaunch", value: { androidReady } }, { onConflict: "key" }), androidReady ? "Android app marked ready" : "Android app marked not ready")) await client.invalidateQueries({ queryKey: ["admin-music", "launch"] }); };
  return (
    <div className="max-w-4xl space-y-8">
      <section><h3 className="font-semibold">Before launch</h3>{facts.isError ? <p className="mt-2 text-sm">The checklist didn't load. Try again later.</p> : <ul className="mt-3 space-y-2">{checks.map(({ label, ok }) => <li key={label} className="flex items-start gap-3 text-sm">{ok ? <Check className="size-5 shrink-0 text-link" aria-label="Done" /> : <X className="size-5 shrink-0 text-muted-foreground" aria-label="Not done" />}{label}</li>)}</ul>}{facts.data && <label className="mt-4 flex min-h-11 items-center gap-3 text-sm"><Switch checked={facts.data.androidReady} onCheckedChange={(on) => void setAndroid(on)} />The Android app has been tested and is ready for LETT Music</label>}<Button asChild variant="secondary" className="mt-3 h-11"><Link to="/music">Open LETT Music as listeners will see it</Link></Button></section>
      <section><h3 className="font-semibold">Menus at launch</h3><p className="mt-1 text-sm text-muted-foreground">Preview only. Your live menus have not changed.</p>
        <p className="mb-2 mt-4 text-xs text-muted-foreground">Computer, top menu</p><div aria-label="Top menu preview" className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-border bg-background px-5 py-4 text-sm">{menus.nav.items.map((i) => <span key={i.label} className={i.to === "/music" ? "font-semibold text-live-bright" : ""}>{i.label}</span>)}</div>
        <p className="mb-2 mt-4 text-xs text-muted-foreground">Phone and tablet, bottom menu</p><div aria-label="Bottom menu preview" className="grid max-w-md grid-cols-5 rounded-lg border border-border bg-background py-3">{usableBottomNavItems(menus.bottomNav.items).map((i) => { const Icon = bottomNavIcon(i.icon); return <span key={i.to} className={`flex min-w-0 flex-col items-center gap-1 text-[11px] ${i.to === "/music" ? "font-semibold text-live-bright" : "text-secondary-foreground"}`}><Icon className="size-6" />{i.label}</span>; })}</div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><p className="mb-2 text-xs text-muted-foreground">Profile menu</p><ul aria-label="Profile menu preview" className="rounded-lg border border-border bg-background px-5 py-3 text-sm">{["My Profile", "Switch profile", "LETT Music", "Games", "Account & Settings"].map((label) => <li key={label} className={`py-2 ${label === "LETT Music" ? "font-semibold text-live-bright" : ""}`}>{label}</li>)}</ul></div>
          <div><p className="mb-2 text-xs text-muted-foreground">Page footer, Platform links</p><ul aria-label="Footer preview" className="rounded-lg border border-border bg-background px-5 py-3 text-sm">{(menus.footer.columns.find((c) => c.items.some((x) => x.href === "/music"))?.items ?? []).map((x) => <li key={x.label} className={`py-2 ${x.href === "/music" ? "font-semibold text-live-bright" : ""}`}>{x.label}</li>)}</ul></div></div></section>
    </div>
  );
}
