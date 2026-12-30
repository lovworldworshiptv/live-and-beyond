import { LANGUAGES } from "@/lib/languages";
import { AudienceCms } from "@/components/admin/audience-cms";
import { BarChart3 as AudienceIcon } from "lucide-react";
import { COUNTRIES } from "@/lib/countries";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { MediaPicker } from "@/components/media-picker";
import { Loader2, Plus, Pencil, Trash2, ShieldCheck, ShieldOff, Video, Radio, Layers, Users as UsersIcon, LayoutDashboard, CalendarClock, Sparkles, Megaphone, Building2, KeyRound, UserPlus, Check, X, Home, Bell, Lock, CreditCard, ToggleRight, Music } from "lucide-react";
import { FeaturesCms } from "@/components/admin/features-cms";
import { AccessCms } from "@/components/admin/access-cms";
import { SubscriptionsCms } from "@/components/admin/subscriptions-cms";
import { PpvCms } from "@/components/admin/ppv-cms";
import { NotificationsCms } from "@/components/admin/notifications-cms";
import { HeroRequestsCms } from "@/components/admin/hero-requests-cms";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { listAdminUsers, updateAdminUser, setUserSuspended, adminDeleteUser, setStaffAccess } from "@/lib/admin-users.functions";
import { STAFF_AREAS, staffLevel, type StaffArea, type StaffLevel } from "@/lib/staff-access";
import { defaultNav, defaultHero, defaultFooter, defaultBottomNav } from "@/lib/homepage-defaults";
import { bottomNavIconComponents, bottomNavIcons } from "@/lib/bottom-nav-icons";
import { SERVICE_CATALOG, fetchChannelServices, saveChannelServices, type ServiceKey } from "@/lib/channel-services";
import { fetchRadioSettings, saveRadioSettings } from "@/lib/radio";
import { saveChannelConfiguration } from "@/lib/channel-configuration";
import { Button } from "@/components/ui/button";
import { BrandLoader } from "@/components/brand-loader";

export const Route = createFileRoute("/admin")({
  // Alerts open the screen they are about.
  validateSearch: (s: Record<string, unknown>): { tab?: string } => (typeof s["tab"] === "string" ? { tab: s["tab"] } : {}),
  // LETT Music has its own admin; earlier alerts still point here.
  beforeLoad: ({ search }) => { if (search.tab === "music") throw redirect({ to: "/music/admin", search: { tab: "approvals" } }); },
  head: () => ({
    meta: [
      { property: "og:title", content: "Lettflix Admin \u2014 Lettflix" },
      { property: "og:description", content: "Manage channels, on-demand titles, collections, and user roles." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Lettflix Admin — Lettflix" },
      { name: "description", content: "Manage channels, on-demand titles, collections, and user roles." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

/** Who sees each section: any Lettflix editor, Lettflix admins, or only the overall admin. */
const ADMIN_SECTIONS: { key: string; label: string; icon: ComponentType<{ className?: string }>; needs: "editor" | "admin" | "overall"; view: () => ReactNode }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard, needs: "admin", view: () => <OverviewCms /> },
  { key: "homepage", label: "Homepage", icon: Home, needs: "admin", view: () => <HomepageCms /> },
  { key: "channels", label: "Channels", icon: Radio, needs: "admin", view: () => <ChannelsCms /> },
  { key: "titles", label: "Titles", icon: Video, needs: "editor", view: () => <TitlesCms /> },
  { key: "access", label: "Free & Premium", icon: Lock, needs: "admin", view: () => <AccessCms /> },
  { key: "schedule", label: "Schedule", icon: CalendarClock, needs: "editor", view: () => <ScheduleCms /> },
  { key: "events", label: "Events", icon: Sparkles, needs: "editor", view: () => <EventsCms /> },
  { key: "collections", label: "Collections", icon: Layers, needs: "editor", view: () => <CollectionsCms /> },
  { key: "sponsors", label: "Sponsors", icon: Megaphone, needs: "admin", view: () => <SponsorsCms /> },
  { key: "leads", label: "Leads", icon: Building2, needs: "admin", view: () => <LeadsCms /> },
  { key: "users", label: "Users", icon: UsersIcon, needs: "overall", view: () => <UsersCms /> },
  { key: "applications", label: "Applications", icon: UserPlus, needs: "admin", view: () => <ApplicationsCms /> },
  { key: "audience", label: "Audience", icon: AudienceIcon, needs: "admin", view: () => <AudienceCms /> },
  { key: "notifications", label: "Notifications", icon: Bell, needs: "admin", view: () => <LettflixNotifications /> },
  { key: "features", label: "Features", icon: ToggleRight, needs: "overall", view: () => <FeaturesCms /> },
  { key: "subscriptions", label: "Subscriptions", icon: CreditCard, needs: "overall", view: () => <SubscriptionsCms /> },
  { key: "ppv", label: "Pay-Per-View", icon: Sparkles, needs: "overall", view: () => <PpvCms /> },
  { key: "security", label: "Security", icon: KeyRound, needs: "overall", view: () => <SecurityCms /> },
];
function LettflixNotifications() { return useAuth().isAdmin ? <NotificationsCms /> : <NotificationsCms area="lettflix" />; }

function AdminPage() {
  const { tab } = Route.useSearch();
  const { user, isAdmin, isLettflixAdmin, isLettflixStaff, isMusicStaff, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/auth", search: { redirect: "/admin" }, replace: true });
  }, [user, loading, navigate]);

  if (loading || !user) return <BrandLoader label="Opening the control room" />;

  if (!isLettflixStaff) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <main className="flex-1 grid place-items-center px-6">
          <div className="max-w-md text-center py-24">
            <ShieldOff className="size-12 text-primary mx-auto mb-4" />
            <h1 className="text-2xl font-bold">Lettflix Admin access required</h1>
            <p className="text-sm text-[color:var(--muted-foreground)] mt-2">{isMusicStaff ? "Your access covers LETT Music only. Ask the overall admin if you also need Lettflix." : "Ask the overall admin to give you access, or return home."}</p>
            {isMusicStaff ? <Button asChild className="mt-6 h-11"><Link to="/music/admin">Open LETT Music Admin</Link></Button> : <Button asChild className="mt-6 h-11"><Link to="/">Back to Home</Link></Button>}
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const sections = ADMIN_SECTIONS.filter(({ needs }) => needs === "editor" || (needs === "admin" ? isLettflixAdmin : isAdmin));
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-[1480px] w-full px-6 lg:px-10 py-10">
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <div className="size-10 rounded-lg bg-primary/10 grid place-items-center">
            <ShieldCheck className="size-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1 basis-52">
            <h1 className="text-2xl font-bold tracking-tight">Lettflix Admin</h1>
            <p className="text-sm text-[color:var(--muted-foreground)]">{isAdmin ? "Everything on Lettflix, plus who can manage each side." : isLettflixAdmin ? "Channels, catalogue, homepage and applications." : "Titles, schedule, events and collections."}</p>
          </div>
          {isMusicStaff && <Button asChild variant="outline" className="h-11"><Link to="/music/admin"><Music className="size-4" />LETT Music Admin</Link></Button>}
        </div>

        <Tabs value={sections.find((s) => s.key === tab)?.key ?? sections[0]!.key} onValueChange={(next) => void navigate({ to: "/admin", search: { tab: next }, replace: true })} className="w-full">
          <TabsList className="mb-6 flex flex-wrap h-auto">
            {sections.map(({ key, label, icon: Icon }) => <TabsTrigger key={key} value={key}><Icon className="size-4" /> {label}</TabsTrigger>)}
          </TabsList>
          {sections.map(({ key, view }) => <TabsContent key={key} value={key}>{view()}</TabsContent>)}
        </Tabs>
      </main>
      <SiteFooter />
    </div>
  );
}

/** Editors add and change content; only admins delete it. */
function DeleteButton({ onClick }: { onClick: () => void }) {
  return useAuth().isLettflixAdmin ? <button onClick={onClick} aria-label="Delete" className="size-8 grid place-items-center rounded-md hover:bg-elevated text-destructive"><Trash2 className="size-4" /></button> : null;
}

// ---------- Generic CRUD hook ----------
type OrderSpec = string | { col: string; ascending?: boolean } | Array<{ col: string; ascending?: boolean }>;

function useCrud<T extends { id: string }>(table: string, order: OrderSpec = "created_at") {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    let q = supabase.from(table as never).select("*");
    const specs = typeof order === "string"
      ? [{ col: order, ascending: false }]
      : Array.isArray(order) ? order : [order];
    for (const s of specs) q = q.order(s.col, { ascending: s.ascending ?? false });
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setRows((data ?? []) as T[]);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(payload: Partial<T> & { id?: string }) {
    if (payload.id) {
      const { error } = await supabase.from(table as never).update(payload as never).eq("id", payload.id);
      if (error) return toast.error(error.message);
      toast.success("Updated");
    } else {
      const { error } = await supabase.from(table as never).insert(payload as never);
      if (error) return toast.error(error.message);
      toast.success("Created");
    }
    await refresh();
  }

  async function remove(id: string) {
    if (!confirm("Delete this item? This cannot be undone.")) return;
    const { data, error } = await supabase.from(table as never).delete().eq("id", id).select("id");
    if (error) return toast.error(error.message);
    if (!data?.length) return toast.error("Your access doesn't let you delete this.");
    toast.success("Deleted");
    await refresh();
  }

  return { rows, loading, save, remove, refresh };
}

// ---------- Shared form primitives ----------
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="text-xs font-medium text-[color:var(--muted-foreground)] mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full h-10 px-3 rounded-md bg-elevated border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/50";
export const textareaClass =
  "w-full min-h-24 px-3 py-2 rounded-md bg-elevated border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/50";

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-border bg-surface/50 p-6">{children}</div>;
}


function EmptyState({ label, onNew }: { label: string; onNew: () => void }) {
  return (
    <div className="rounded-xl border border-dashed border-border py-16 text-center">
      <p className="text-sm text-[color:var(--muted-foreground)]">No {label} yet.</p>
      <button onClick={onNew} className="mt-4 inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground font-semibold text-sm">
        <Plus className="size-4" /> New {label.slice(0, -1)}
      </button>
    </div>
  );
}

// ---------- Channels CMS ----------
export type Channel = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category: string | null;
  library_filter_mode?: "categories" | "genres";
  language: string | null;
  country: string | null;
  region: string | null;
  viewers: string | null;
  popularity: number | null;
  is_trending: boolean | null;
  stream_url: string | null;
  logo_url: string | null;
  banner_url: string | null;
  kind: string;
  is_live: boolean;
  is_published: boolean;
  access?: string;
  tv_source?: string | null;
  creator_id?: string | null;
  now_playing: { title?: string; startsAt?: string; endsAt?: string; description?: string } | null;
  video_library: string[] | null;
  podcast_library: string[] | null;
  featured_content: string[] | null;
  display_order: number | null;
};



function ChannelsCms() {
  const { rows, loading, refresh, remove } = useCrud<Channel>("cms_channels", [
    { col: "display_order", ascending: true },
    { col: "created_at", ascending: false },
  ]);
  const [editing, setEditing] = useState<Partial<Channel> | null>(null);
  const [creators, setCreators] = useState<Record<string, { display_name: string | null; handle: string | null }>>({});

  useEffect(() => {
    const ids = Array.from(new Set(rows.map((r) => r.creator_id).filter((x): x is string => !!x)));
    if (!ids.length) return;
    supabase.from("profiles").select("id, display_name, handle").in("id", ids).then(({ data }) => {
      const map: Record<string, { display_name: string | null; handle: string | null }> = {};
      (data ?? []).forEach((p) => { map[p.id] = { display_name: p.display_name, handle: p.handle }; });
      setCreators(map);
    });
  }, [rows]);

  function openNew() {
    setEditing({ kind: "tv", is_published: true, is_live: false, popularity: 0, is_trending: false, display_order: 0 });
  }

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Channels</h2>
          <p className="text-xs text-[color:var(--muted-foreground)]">Live TV, radio, and event feeds.</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground font-semibold text-sm">
          <Plus className="size-4" /> New Channel
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState label="channels" onNew={openNew} />
      ) : (
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-[color:var(--muted-foreground)] uppercase tracking-wide">
                <tr className="border-b border-border">
                  <th className="pb-3 pr-4 w-12">#</th>
                  <th className="pb-3 pr-4">Name</th>
                  <th className="pb-3 pr-4">Creator</th>
                  <th className="pb-3 pr-4">Category</th>
                  <th className="pb-3 pr-4">Kind</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Language</th>
                  <th className="pb-3 pr-4 w-24"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const c = r.creator_id ? creators[r.creator_id] : null;
                  return (
                  <tr key={r.id} className="border-b border-border/60 last:border-0">
                    <td className="py-3 pr-4 text-[color:var(--muted-foreground)]">{r.display_order ?? 0}</td>
                    <td className="py-3 pr-4">
                      <div className="font-medium">{r.name}</div>
                      <div className="text-xs text-[color:var(--muted-foreground)]">{r.slug}</div>
                    </td>
                    <td className="py-3 pr-4">
                      {r.creator_id ? (
                        <>
                          <div>{c?.display_name ?? "—"}</div>
                          <div className="text-xs text-[color:var(--muted-foreground)]">{c?.handle ?? ""}</div>
                        </>
                      ) : (
                        <span className="text-xs text-[color:var(--muted-foreground)]">Platform</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">{r.category ?? "—"}</td>
                    <td className="py-3 pr-4 capitalize">{r.kind}</td>
                    <td className="py-3 pr-4">
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${r.is_published ? "bg-emerald-500/15 text-emerald-400" : "bg-elevated text-[color:var(--muted-foreground)]"}`}>
                        {r.is_published ? "Published" : "Draft"}
                      </span>
                      {r.is_live && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary">
                          Live
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4">{r.language ?? "—"}</td>
                    <td className="py-3 pr-4">
                      <div className="flex justify-end gap-1">
                        <Link to="/studio" search={{ channel: r.id }} className="h-8 px-2 inline-flex items-center rounded-md text-xs font-medium hover:bg-elevated whitespace-nowrap">Open Studio</Link>
                        <button onClick={() => setEditing(r)} className="size-8 grid place-items-center rounded-md hover:bg-elevated"><Pencil className="size-4" /></button>
                        <DeleteButton onClick={() => remove(r.id)} />
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {editing && (
        <ChannelEditor
          value={editing}
          onClose={() => setEditing(null)}
          onSave={async (v) => {
            const result = v.id
              ? await supabase.from("cms_channels").update(v as never).eq("id", v.id).select("id").single()
              : await supabase.from("cms_channels").insert(v as never).select("id").single();
            if (result.error) throw result.error;
            return result.data.id;
          }}
          onSaved={() => { setEditing(null); void refresh(); }}
        />
      )}
    </div>
  );
}

export function ChannelEditor({ value, onClose, onSave, onSaved }: { value: Partial<Channel>; onClose: () => void; onSave: (v: Partial<Channel>) => Promise<string>; onSaved: () => void }) {
  const [form, setForm] = useState<Partial<Channel>>(value);
  const set = <K extends keyof Channel>(k: K, v: Channel[K]) => setForm((f) => ({ ...f, [k]: v }));
  const np = form.now_playing ?? {};
  const setNp = (patch: Partial<NonNullable<Channel["now_playing"]>>) =>
    setForm((f) => ({ ...f, now_playing: { ...(f.now_playing ?? {}), ...patch } }));
  const listToStr = (a?: string[] | null) => (a ?? []).join(", ");
  const strToList = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
  const [services, setServices] = useState<ServiceKey[]>(value.kind === "radio" ? ["radio"] : ["tv"]);
  const [radioUrl, setRadioUrl] = useState("");
  const [radioArtwork, setRadioArtwork] = useState<string | null>(null);
  const [servicesLoading, setServicesLoading] = useState(Boolean(value.id));
  const [servicesError, setServicesError] = useState(false);
  useEffect(() => {
    if (!value.id) return;
    let active = true;
    void Promise.all([fetchChannelServices(value.id), fetchRadioSettings(value.id)]).then(([rows, radio]) => {
      if (!active) return;
      setServices(rows.length ? rows.filter((r) => r.enabled).map((r) => r.service) : value.kind === "radio" ? ["radio"] : ["tv"]);
      setRadioArtwork(radio?.artwork_url ?? null);
      setRadioUrl(radio?.stream_url ?? (value.kind === "radio" ? value.stream_url ?? "" : ""));
    }).catch(() => { if (active) { setServicesError(true); toast.error("Could not load channel services. Reopen the editor to try again."); } }).finally(() => { if (active) setServicesLoading(false); });
    return () => { active = false; };
  }, [value.id, value.kind, value.stream_url]);
  const toggleService = (k: ServiceKey) => setServices((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  async function saveAll() {
    if (servicesLoading || servicesError) { toast.error("Channel services must finish loading before saving"); return; }
    const kind = services.includes("tv") || !services.includes("radio") ? "tv" : "radio";
    try {
      const id = await saveChannelConfiguration(services, radioUrl, {
        saveChannel: () => onSave({ ...form, kind }),
        saveServices: saveChannelServices,
        saveRadio: saveRadioSettings,
      }, radioArtwork);
      setForm((current) => ({ ...current, id }));
      toast.success("Channel and services saved");
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not finish saving this channel. Please try again.");
    }
  }

  return (
    <ModalShell title={form.id ? "Edit channel" : "New channel"} onClose={onClose} onSave={saveAll}>
      <div className="mb-5 rounded-lg border border-border p-4">
        <h4 className="text-sm font-semibold">Services on this channel</h4>
        <p className="text-xs text-[color:var(--muted-foreground)] mt-1">Turn on any combination — one channel can run live TV, live radio and on-demand videos together.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {SERVICE_CATALOG.map((s) => (
            <Button variant="ghost" key={s.key} type="button" disabled={servicesLoading || servicesError} onClick={() => toggleService(s.key)} aria-pressed={services.includes(s.key)}
              className={`h-9 px-3 rounded-md border text-sm ${services.includes(s.key) ? "border-primary bg-primary/15 text-primary" : "border-border hover:bg-elevated"}`}>
              {services.includes(s.key) ? "✓ " : ""}{s.label}
            </Button>
          ))}
        </div>
        {services.includes("radio") && (
          <div className="mt-3"><Field label="Live radio stream URL"><input className={inputClass} value={radioUrl} onChange={(e) => setRadioUrl(e.target.value)} placeholder="https://…/stream.mp3" /></Field>
            <div className="mt-3"><Field label="Radio artwork (uses the channel image if empty)"><MediaPicker value={radioArtwork} onChange={(url) => setRadioArtwork(url)} folder="radio/artwork" /></Field></div></div>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Name"><input className={inputClass} value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Slug"><input className={inputClass} value={form.slug ?? ""} onChange={(e) => set("slug", e.target.value)} placeholder="loveworld-plus" /></Field>
        <Field label="Category">
          <select className={inputClass} value={form.category ?? ""} onChange={(e) => set("category", e.target.value)}>
            <option value="">—</option>
            {["Sports","News","Entertainment","Christian Living","Music","LoveWorld","Radio","Audio","Video","Education","Lifestyle","Kids & Family"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Language"><select className={inputClass} value={form.language ?? ""} onChange={(e) => set("language", e.target.value)}><option value="">Choose a language…</option>{form.language && !(LANGUAGES as readonly string[]).includes(form.language) && <option value={form.language}>{form.language}</option>}{LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}</select></Field>
        <Field label="Library browsing filters">
          <select className={inputClass} value={form.library_filter_mode ?? "categories"} onChange={(e) => set("library_filter_mode", e.target.value === "genres" ? "genres" : "categories")}>
            <option value="categories">Categories — films, series, podcasts, music</option>
            <option value="genres">Genres — music styles</option>
          </select>
        </Field>
        <Field label="Country">
          <select className={inputClass} value={form.country ?? ""} onChange={(e) => set("country", e.target.value)}>
            <option value="">Choose a country</option>
            {form.country && !(COUNTRIES as readonly string[]).includes(form.country) && <option value={form.country}>{form.country}</option>}
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Region"><input className={inputClass} value={form.region ?? ""} onChange={(e) => set("region", e.target.value)} placeholder="Global" /></Field>
        <Field label="Viewers (display)"><input className={inputClass} value={form.viewers ?? ""} onChange={(e) => set("viewers", e.target.value)} placeholder="12.4K" /></Field>
        <Field label="Popularity (0-100)"><input type="number" min={0} max={100} className={inputClass} value={form.popularity ?? 0} onChange={(e) => set("popularity", Number(e.target.value))} /></Field>
        <Field label="Display order (lower = first)"><input type="number" className={inputClass} value={form.display_order ?? 0} onChange={(e) => set("display_order", Number(e.target.value))} /></Field>
        <Field label="Live TV stream URL (HLS / MP4)"><input className={inputClass} value={form.stream_url ?? ""} onChange={(e) => set("stream_url", e.target.value)} placeholder="https://…/index.m3u8" /></Field>
        <Field label="Who can watch live TV">
          <select className={inputClass} value={form.access ?? "free"} onChange={(e) => set("access", e.target.value)}>
            <option value="free">Free — everyone</option>
            <option value="premium">Premium: plan or free trial</option>
          </select>
          {form.access === "premium" && <p className="mt-1 text-xs text-muted-foreground">{form.tv_source === "playout" ? "Only people with a plan or free trial can watch this automated channel once paid plans are open. Its video addresses are hidden from visitors." : "Only people with a plan or free trial can watch this channel's live TV, starting as soon as you save. It needs an .m3u8 stream address, which is hidden from visitors."}</p>}
        </Field>
      </div>

      <div className="grid gap-4 mt-4 md:grid-cols-2">
        <Field label="Logo">
          <MediaPicker value={form.logo_url} onChange={(url) => set("logo_url", url)} folder="channels/logos" />
        </Field>
        <Field label="Banner">
          <MediaPicker value={form.banner_url} onChange={(url) => set("banner_url", url)} folder="channels/banners" />
        </Field>
      </div>

      <div className="grid gap-4 mt-4">
        <Field label="Tagline"><input className={inputClass} value={form.tagline ?? ""} onChange={(e) => set("tagline", e.target.value)} /></Field>
        <Field label="Description"><textarea className={textareaClass} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} /></Field>
      </div>

      <div className="mt-6">
        <h4 className="text-sm font-semibold mb-2">Now Playing</h4>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Program title"><input className={inputClass} value={np.title ?? ""} onChange={(e) => setNp({ title: e.target.value })} /></Field>
          <Field label="Description"><input className={inputClass} value={np.description ?? ""} onChange={(e) => setNp({ description: e.target.value })} /></Field>
          <Field label="Starts at (label)"><input className={inputClass} value={np.startsAt ?? ""} onChange={(e) => setNp({ startsAt: e.target.value })} placeholder="10:00" /></Field>
          <Field label="Ends at (label)"><input className={inputClass} value={np.endsAt ?? ""} onChange={(e) => setNp({ endsAt: e.target.value })} placeholder="12:00" /></Field>
        </div>
      </div>

      <div className="mt-6 grid gap-4">
        <Field label="Video library (title slugs, comma-separated)">
          <input className={inputClass} value={listToStr(form.video_library)} onChange={(e) => set("video_library", strToList(e.target.value))} />
        </Field>
        <Field label="Podcast library (title slugs, comma-separated)">
          <input className={inputClass} value={listToStr(form.podcast_library)} onChange={(e) => set("podcast_library", strToList(e.target.value))} />
        </Field>
        <Field label="Featured content (title slugs, comma-separated)">
          <input className={inputClass} value={listToStr(form.featured_content)} onChange={(e) => set("featured_content", strToList(e.target.value))} />
        </Field>
      </div>

      <div className="flex gap-6 mt-6 flex-wrap">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_published ?? true} onChange={(e) => set("is_published", e.target.checked)} /> Published</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_live ?? false} onChange={(e) => set("is_live", e.target.checked)} /> Live now</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_trending ?? false} onChange={(e) => set("is_trending", e.target.checked)} /> Trending</label>
      </div>
    </ModalShell>
  );
}


// ---------- Titles CMS ----------
type Title = {
  id: string;
  slug: string;
  title: string;
  synopsis: string | null;
  kind: string;
  genre: string | null;
  year: number | null;
  rating: string | null;
  duration_minutes: number | null;
  duration_label: string | null;
  seasons: number | null;
  episodes: number | null;
  cast_list: string[] | null;
  is_featured: boolean | null;
  fresh_override?: "auto" | "on" | "off";
  access: string;
  stream_url: string | null;
  trailer_url: string | null;
  poster_url: string | null;
  backdrop_url: string | null;
  is_published: boolean;
  display_order: number | null;
};

function TitlesCms() {
  const { rows, loading, save, remove } = useCrud<Title>("cms_titles", [
    { col: "display_order", ascending: true },
    { col: "created_at", ascending: false },
  ]);
  const [editing, setEditing] = useState<Partial<Title> | null>(null);
  const openNew = () => setEditing({ kind: "movie", is_published: true, display_order: 0 });

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">On-Demand Titles</h2>
          <p className="text-xs text-[color:var(--muted-foreground)]">Movies, series, and podcasts library.</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground font-semibold text-sm">
          <Plus className="size-4" /> New Title
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState label="titles" onNew={openNew} />
      ) : (
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-[color:var(--muted-foreground)] uppercase tracking-wide">
                <tr className="border-b border-border">
                  <th className="pb-3 pr-4 w-12">#</th>
                  <th className="pb-3 pr-4">Title</th>
                  <th className="pb-3 pr-4">Kind</th>
                  <th className="pb-3 pr-4">Genre</th>
                  <th className="pb-3 pr-4">Year</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4 w-24"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-border/60 last:border-0">
                    <td className="py-3 pr-4 text-[color:var(--muted-foreground)]">{r.display_order ?? 0}</td>
                    <td className="py-3 pr-4">
                      <div className="font-medium">{r.title}</div>
                      <div className="text-xs text-[color:var(--muted-foreground)]">{r.slug}</div>
                    </td>
                    <td className="py-3 pr-4 capitalize">{r.kind}</td>
                    <td className="py-3 pr-4">{r.genre ?? "—"}</td>
                    <td className="py-3 pr-4">{r.year ?? "—"}</td>
                    <td className="py-3 pr-4">
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${r.is_published ? "bg-emerald-500/15 text-emerald-400" : "bg-elevated text-[color:var(--muted-foreground)]"}`}>
                        {r.is_published ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setEditing(r)} className="size-8 grid place-items-center rounded-md hover:bg-elevated"><Pencil className="size-4" /></button>
                        <DeleteButton onClick={() => remove(r.id)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {editing && (
        <TitleEditor value={editing} onClose={() => setEditing(null)} onSave={async (v) => { await save(v); setEditing(null); }} />
      )}
    </div>
  );
}

function TitleEditor({ value, onClose, onSave }: { value: Partial<Title>; onClose: () => void; onSave: (v: Partial<Title>) => void | Promise<void> }) {
  const [form, setForm] = useState<Partial<Title>>(value);
  const { isLettflixAdmin } = useAuth();
  const set = <K extends keyof Title>(k: K, v: Title[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <ModalShell title={form.id ? "Edit title" : "New title"} onClose={onClose} onSave={() => onSave(form)}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Title"><input className={inputClass} value={form.title ?? ""} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Slug"><input className={inputClass} value={form.slug ?? ""} onChange={(e) => set("slug", e.target.value)} /></Field>
        <Field label="Kind">
          <select className={inputClass} value={form.kind ?? "movie"} onChange={(e) => set("kind", e.target.value)}>
            <option value="movie">Movie → /movies</option>
            <option value="series">Series → /series</option>
            <option value="podcast">Podcast → /podcasts</option>
            <option value="documentary">Documentary → /documentaries</option>
            <option value="music">Music</option>
            <option value="music">Music</option>
          </select>
        </Field>
        {isLettflixAdmin && <Field label="Who can watch"><select className={inputClass} value={form.access ?? "premium"} onChange={(e) => set("access", e.target.value)}><option value="premium">Premium: plan or free trial</option><option value="free">Free: everyone</option></select></Field>}
        <Field label="Genre"><input className={inputClass} value={form.genre ?? ""} onChange={(e) => set("genre", e.target.value)} /></Field>
        <Field label="Year"><input type="number" className={inputClass} value={form.year ?? ""} onChange={(e) => set("year", e.target.value ? Number(e.target.value) : null)} /></Field>
        <Field label="Rating"><input className={inputClass} value={form.rating ?? ""} onChange={(e) => set("rating", e.target.value)} placeholder="TV-PG" /></Field>
        <Field label="Duration label"><input className={inputClass} value={form.duration_label ?? ""} onChange={(e) => set("duration_label", e.target.value)} placeholder="2h 14m" /></Field>
        <Field label="Duration (minutes)"><input type="number" className={inputClass} value={form.duration_minutes ?? ""} onChange={(e) => set("duration_minutes", e.target.value ? Number(e.target.value) : null)} /></Field>
        <Field label="Seasons"><input type="number" className={inputClass} value={form.seasons ?? ""} onChange={(e) => set("seasons", e.target.value ? Number(e.target.value) : null)} /></Field>
        <Field label="Episodes"><input type="number" className={inputClass} value={form.episodes ?? ""} onChange={(e) => set("episodes", e.target.value ? Number(e.target.value) : null)} /></Field>
        <Field label="Display order (lower = first)"><input type="number" className={inputClass} value={form.display_order ?? 0} onChange={(e) => set("display_order", Number(e.target.value))} /></Field>
      </div>

      <div className="grid gap-4 mt-4 md:grid-cols-2">
        <Field label="Poster">
          <MediaPicker value={form.poster_url} onChange={(url) => set("poster_url", url)} folder="titles/posters" />
        </Field>
        <Field label="Backdrop">
          <MediaPicker value={form.backdrop_url} onChange={(url) => set("backdrop_url", url)} folder="titles/backdrops" />
        </Field>
      </div>

      <div className="grid gap-4 mt-4 md:grid-cols-2">
        <Field label="Video / stream file">
          <MediaPicker value={form.stream_url} onChange={(url) => set("stream_url", url)} folder="titles/video" kind="video" />
        </Field>
        <Field label="Trailer">
          <MediaPicker value={form.trailer_url} onChange={(url) => set("trailer_url", url)} folder="titles/trailers" kind="video" />
        </Field>
      </div>

      <div className="mt-4">
        <Field label="Cast (comma-separated)">
          <input className={inputClass} value={(form.cast_list ?? []).join(", ")} onChange={(e) => set("cast_list", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
        </Field>
      </div>

      <div className="mt-4">
        <Field label="Synopsis"><textarea className={textareaClass} value={form.synopsis ?? ""} onChange={(e) => set("synopsis", e.target.value)} /></Field>
      </div>
      <div className="flex gap-6 mt-4">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_published ?? true} onChange={(e) => set("is_published", e.target.checked)} /> Published</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_featured ?? false} onChange={(e) => set("is_featured", e.target.checked)} /> Featured</label>
        <label className="flex items-center gap-2 text-sm">Fresh tag <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={form.fresh_override ?? "auto"} onChange={(e) => set("fresh_override", e.target.value as "auto" | "on" | "off")}><option value="auto">Automatic (music, 14 days)</option><option value="on">Always show</option><option value="off">Hide</option></select></label>
      </div>
    </ModalShell>
  );
}

// ---------- Collections CMS ----------
type Collection = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  cover_url: string | null;
  is_featured: boolean;
  is_published: boolean;
};

function CollectionsCms() {
  const { rows, loading, save, remove } = useCrud<Collection>("cms_collections");
  const [editing, setEditing] = useState<Partial<Collection> | null>(null);
  const openNew = () => setEditing({ is_published: true, is_featured: false });

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Collections</h2>
          <p className="text-xs text-[color:var(--muted-foreground)]">Curated bundles across channels and titles.</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground font-semibold text-sm">
          <Plus className="size-4" /> New Collection
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState label="collections" onNew={openNew} />
      ) : (
        <Panel>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => (
              <div key={r.id} className="rounded-lg border border-border bg-elevated/40 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-xs text-[color:var(--muted-foreground)]">{r.slug}</div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => setEditing(r)} className="size-8 grid place-items-center rounded-md hover:bg-elevated"><Pencil className="size-4" /></button>
                    <DeleteButton onClick={() => remove(r.id)} />
                  </div>
                </div>
                {r.description && <p className="text-sm text-[color:var(--muted-foreground)] mt-2 line-clamp-2">{r.description}</p>}
                <div className="flex gap-2 mt-3">
                  {r.is_featured && <span className="text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary">Featured</span>}
                  <span className={`text-xs px-2 py-0.5 rounded-full ${r.is_published ? "bg-emerald-500/15 text-emerald-400" : "bg-elevated text-[color:var(--muted-foreground)]"}`}>
                    {r.is_published ? "Published" : "Draft"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {editing && (
        <ModalShell title={editing.id ? "Edit collection" : "New collection"} onClose={() => setEditing(null)} onSave={async () => { await save(editing); setEditing(null); }}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name"><input className={inputClass} value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Slug"><input className={inputClass} value={editing.slug ?? ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} /></Field>
            <Field label="Cover URL"><input className={inputClass} value={editing.cover_url ?? ""} onChange={(e) => setEditing({ ...editing, cover_url: e.target.value })} /></Field>
          </div>
          <div className="mt-4">
            <Field label="Description"><textarea className={textareaClass} value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
          </div>
          <div className="flex gap-6 mt-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.is_published ?? true} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} /> Published</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.is_featured ?? false} onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })} /> Featured</label>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

// ---------- Users CMS ----------
type UserRow = Awaited<ReturnType<typeof listAdminUsers>>[number];

function UsersCms() {
  const { user } = useAuth();
  const [rows, setRows] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const listFn = useServerFn(listAdminUsers);
  const updateFn = useServerFn(updateAdminUser);
  const suspendFn = useServerFn(setUserSuspended);
  const deleteFn = useServerFn(adminDeleteUser);
  const accessFn = useServerFn(setStaffAccess);

  async function refresh() {
    try { setRows(await listFn()); } catch { toast.error("Couldn't load users."); }
    setLoading(false);
  }

  useEffect(() => { refresh(); }, []);

  async function toggleRole(userId: string, role: "creator" | "admin", enabled: boolean) {
    if (enabled) {
      const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role);
      if (error) return toast.error(error.message);
    }
    toast.success("Role updated");
    refresh();
  }

  async function changeAccess(r: UserRow, area: StaffArea, level: StaffLevel) {
    setBusy(true);
    try {
      const res = await accessFn({ data: { userId: r.id, area, level } });
      if (res.ok) toast.success("Access updated"); else toast.error(res.message);
    } catch { toast.error("Couldn't change this person's access. Try again."); }
    await refresh();
    setBusy(false);
  }

  async function toggleSuspend(r: UserRow) {
    const res = await suspendFn({ data: { userId: r.id, suspended: !r.suspended } });
    if (!res.ok) return toast.error(res.message);
    toast.success(r.suspended ? "Access restored" : "User removed from the platform");
    refresh();
  }

  async function saveEdit() {
    if (!editing) return;
    setBusy(true);
    try {
      const res = await updateFn({ data: { userId: editing.id, displayName: editing.display_name ?? "", handle: editing.handle ?? "" } });
      if (!res.ok) { toast.error(res.message); return; }
      toast.success("User updated"); setEditing(null); refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save changes."); }
    finally { setBusy(false); }
  }

  async function confirmDelete() {
    if (!deleting || confirmText !== "DELETE") return;
    setBusy(true);
    try {
      const res = await deleteFn({ data: { userId: deleting.id, confirm: "DELETE" } });
      if (!res.ok) { toast.error(res.message); return; }
      toast.success("User deleted"); setDeleting(null); setConfirmText(""); refresh();
    } catch { toast.error("Couldn't delete this user."); }
    finally { setBusy(false); }
  }

  const filtered = useMemo(() => {
    const q = filter.toLowerCase();
    return rows.filter((r) => !q || [r.display_name, r.handle, r.email].some((v) => (v ?? "").toLowerCase().includes(q)));
  }, [rows, filter]);

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:flex sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Users & Roles</h2>
          <p className="text-xs text-[color:var(--muted-foreground)]">Give someone Lettflix, LETT Music or both, as an admin or an editor. Lettflix editors add and change titles, schedules, events and collections. LETT Music editors prepare music for an admin to approve. An overall admin has everything.</p>
        </div>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search name, handle or email…" className={`${inputClass} sm:max-w-xs`} />
      </div>

      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-[color:var(--muted-foreground)] uppercase tracking-wide">
              <tr className="border-b border-border">
                <th className="pb-3 pr-4">User</th>
                <th className="pb-3 pr-4">Joined</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 pr-4">Creator</th>
                {STAFF_AREAS.map(({ area, label }) => <th key={area} className="pb-3 pr-4">{label}</th>)}
                <th className="pb-3 pr-4">Overall admin</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const self = r.id === user?.id;
                return (
                <tr key={r.id} className="border-b border-border/60 last:border-0">
                  <td className="py-3 pr-4 min-w-[180px]">
                    <div className="font-medium">{r.display_name ?? "—"}{self && <span className="ml-2 text-xs text-[color:var(--muted-foreground)]">(you)</span>}</div>
                    <div className="text-xs text-[color:var(--muted-foreground)]" data-allow-copy>{r.email ?? r.handle ?? r.id.slice(0, 8)}</div>
                  </td>
                  <td className="py-3 pr-4 text-[color:var(--muted-foreground)] whitespace-nowrap">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td className="py-3 pr-4">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${r.suspended ? "bg-destructive/15 text-destructive" : "bg-elevated"}`}>{r.suspended ? "Removed" : "Active"}</span>
                  </td>
                  <td className="py-3 pr-4">
                    <input type="checkbox" aria-label="Creator" checked={r.roles.includes("creator")} onChange={(e) => toggleRole(r.id, "creator", e.target.checked)} className="size-4 accent-primary" />
                  </td>
                  {STAFF_AREAS.map(({ area, label }) => { const overall = r.roles.includes("admin"); return (
                    <td key={area} className="py-3 pr-4">
                      <select aria-label={`${label} access for ${r.display_name ?? r.email ?? "user"}`} disabled={busy || overall} value={staffLevel(r.roles, area)} onChange={(e) => void changeAccess(r, area, e.target.value as StaffLevel)} className={`${inputClass} w-28 disabled:opacity-60`}>
                        <option value="none">None</option><option value="editor">Editor</option><option value="admin">Admin</option>
                      </select>
                    </td>); })}
                  <td className="py-3 pr-4">
                    <input type="checkbox" aria-label="Overall admin" checked={r.roles.includes("admin")} disabled={self} onChange={(e) => toggleRole(r.id, "admin", e.target.checked)} className="size-4 accent-primary" />
                  </td>
                  <td className="py-3">
                    <div className="flex justify-end gap-1.5">
                      <button onClick={() => setEditing({ ...r })} aria-label="Edit user" title="Edit" className="size-8 grid place-items-center rounded-md bg-elevated hover:bg-elevated/70"><Pencil className="size-4" /></button>
                      <button onClick={() => toggleSuspend(r)} disabled={self} aria-label={r.suspended ? "Restore access" : "Remove access"} title={r.suspended ? "Restore access" : "Remove access"} className="size-8 grid place-items-center rounded-md bg-elevated hover:bg-elevated/70 disabled:opacity-40">{r.suspended ? <ShieldCheck className="size-4" /> : <ShieldOff className="size-4" />}</button>
                      <button onClick={() => { setDeleting(r); setConfirmText(""); }} disabled={self} aria-label="Delete user" title="Delete" className="size-8 grid place-items-center rounded-md bg-destructive/15 text-destructive hover:bg-destructive/25 disabled:opacity-40"><Trash2 className="size-4" /></button>
                    </div>
                  </td>
                </tr>
              );})}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="py-8 text-center text-sm text-[color:var(--muted-foreground)]">No users match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {editing && (
        <ModalShell title="Edit user" onClose={() => setEditing(null)} onSave={saveEdit}>
          <div className="grid gap-4">
            <label className="grid gap-1 text-sm">Display name
              <input value={editing.display_name ?? ""} onChange={(e) => setEditing({ ...editing, display_name: e.target.value })} className={inputClass} />
            </label>
            <label className="grid gap-1 text-sm">Handle
              <input value={editing.handle ?? ""} onChange={(e) => setEditing({ ...editing, handle: e.target.value })} className={inputClass} />
            </label>
            <p className="text-xs text-[color:var(--muted-foreground)]">Email: {editing.email ?? "—"}</p>
          </div>
        </ModalShell>
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setDeleting(null)}>
          <div role="dialog" aria-label="Delete user" className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold">Delete {deleting.display_name ?? deleting.email ?? "user"}?</h3>
            <p className="text-sm text-[color:var(--muted-foreground)]">This permanently deletes the account, profile, follows, roles and notifications. It cannot be undone. To block sign-in but keep data, use Remove access instead.</p>
            <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="Type DELETE to confirm" aria-label="Type DELETE to confirm" className={inputClass} />
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleting(null)} className="h-9 px-4 rounded-md bg-elevated text-sm">Cancel</button>
              <button onClick={confirmDelete} disabled={confirmText !== "DELETE" || busy} className="h-9 px-4 rounded-md bg-destructive text-destructive-foreground font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-50">
                {busy && <Loader2 className="size-4 animate-spin" />} Delete user
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Modal shell ----------
export function ModalShell({ title, onClose, onSave, children }: { title: string; onClose: () => void; onSave: () => void | Promise<void>; children: React.ReactNode }) {
  const [saving, setSaving] = useState(false);
  async function handleSave() {
    setSaving(true);
    try { await onSave(); } finally { setSaving(false); }
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-border bg-surface/95 backdrop-blur">
          <h3 className="font-semibold">{title}</h3>
          <div className="flex gap-2">
            <button onClick={onClose} className="h-9 px-4 rounded-md bg-elevated hover:bg-elevated/70 text-sm">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="h-9 px-4 rounded-md bg-primary text-primary-foreground font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-60">
              {saving && <Loader2 className="size-4 animate-spin" />} Save
            </button>
          </div>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ---------- Overview ----------
function OverviewCms() {
  const [stats, setStats] = useState<{ label: string; value: number; icon: React.ComponentType<{ className?: string }> }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const tables: { key: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
        { key: "cms_channels", label: "Channels", icon: Radio },
        { key: "cms_titles", label: "Titles", icon: Video },
        { key: "cms_schedule", label: "Scheduled programs", icon: CalendarClock },
        { key: "cms_events", label: "Events", icon: Sparkles },
        { key: "cms_collections", label: "Collections", icon: Layers },
        { key: "cms_sponsors", label: "Sponsors", icon: Megaphone },
        { key: "enterprise_leads", label: "Enterprise leads", icon: Building2 },
        { key: "profiles", label: "Users", icon: UsersIcon },
      ];
      const results = await Promise.all(
        tables.map((t) => supabase.from(t.key as never).select("*", { count: "exact", head: true }))
      );
      setStats(tables.map((t, i) => ({ label: t.label, icon: t.icon, value: (results[i] as { count: number | null }).count ?? 0 })));
      setLoading(false);
    })();
  }, []);

  if (loading) return <BrandLoader variant="section" label="Loading" />;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Platform overview</h2>
        <p className="text-xs text-[color:var(--muted-foreground)]">Live counts across the Lettflix catalog.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-xl border border-border bg-surface/60 p-5">
              <div className="flex items-center justify-between">
                <div className="text-xs uppercase tracking-wide text-[color:var(--muted-foreground)]">{s.label}</div>
                <Icon className="size-4 text-primary" />
              </div>
              <div className="mt-2 text-3xl font-bold">{s.value.toLocaleString()}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Schedule (EPG) CMS ----------
type ScheduleRow = {
  id: string;
  channel_id: string;
  program_title: string;
  description: string | null;
  category: string | null;
  starts_at: string;
  ends_at: string;
};

function ScheduleCms() {
  const { rows, loading, save, remove } = useCrud<ScheduleRow>("cms_schedule", "starts_at");
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]);
  const [editing, setEditing] = useState<Partial<ScheduleRow> | null>(null);
  const [channelFilter, setChannelFilter] = useState("");

  useEffect(() => {
    supabase.from("cms_channels").select("id, name").order("name").then(({ data }) => setChannels(data ?? []));
  }, []);

  const openNew = () => setEditing({ starts_at: new Date().toISOString().slice(0, 16), ends_at: "" });
  const channelName = (id: string) => channels.find((c) => c.id === id)?.name ?? "—";

  const filtered = useMemo(
    () => (channelFilter ? rows.filter((r) => r.channel_id === channelFilter) : rows),
    [rows, channelFilter]
  );

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold">Program Schedule</h2>
          <p className="text-xs text-[color:var(--muted-foreground)]">EPG entries powering the Live Guide.</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)} className={`${inputClass} max-w-xs`}>
            <option value="">All channels</option>
            {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground font-semibold text-sm">
            <Plus className="size-4" /> New Program
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState label="programs" onNew={openNew} />
      ) : (
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-[color:var(--muted-foreground)] uppercase tracking-wide">
                <tr className="border-b border-border">
                  <th className="pb-3 pr-4">Program</th>
                  <th className="pb-3 pr-4">Channel</th>
                  <th className="pb-3 pr-4">Starts</th>
                  <th className="pb-3 pr-4">Ends</th>
                  <th className="pb-3 pr-4 w-24"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b border-border/60 last:border-0">
                    <td className="py-3 pr-4">
                      <div className="font-medium">{r.program_title}</div>
                      {r.category && <div className="text-xs text-[color:var(--muted-foreground)]">{r.category}</div>}
                    </td>
                    <td className="py-3 pr-4">{channelName(r.channel_id)}</td>
                    <td className="py-3 pr-4 text-[color:var(--muted-foreground)]">{new Date(r.starts_at).toLocaleString()}</td>
                    <td className="py-3 pr-4 text-[color:var(--muted-foreground)]">{new Date(r.ends_at).toLocaleString()}</td>
                    <td className="py-3 pr-4">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setEditing(r)} className="size-8 grid place-items-center rounded-md hover:bg-elevated"><Pencil className="size-4" /></button>
                        <DeleteButton onClick={() => remove(r.id)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {editing && (
        <ModalShell
          title={editing.id ? "Edit program" : "New program"}
          onClose={() => setEditing(null)}
          onSave={async () => {
            const payload = {
              ...editing,
              starts_at: editing.starts_at ? new Date(editing.starts_at).toISOString() : "",
              ends_at: editing.ends_at ? new Date(editing.ends_at).toISOString() : "",
            };
            await save(payload as Partial<ScheduleRow>);
            setEditing(null);
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Channel">
              <select className={inputClass} value={editing.channel_id ?? ""} onChange={(e) => setEditing({ ...editing, channel_id: e.target.value })}>
                <option value="">Select channel…</option>
                {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Program title"><input className={inputClass} value={editing.program_title ?? ""} onChange={(e) => setEditing({ ...editing, program_title: e.target.value })} /></Field>
            <Field label="Starts at"><input type="datetime-local" className={inputClass} value={toLocal(editing.starts_at)} onChange={(e) => setEditing({ ...editing, starts_at: e.target.value })} /></Field>
            <Field label="Ends at"><input type="datetime-local" className={inputClass} value={toLocal(editing.ends_at)} onChange={(e) => setEditing({ ...editing, ends_at: e.target.value })} /></Field>
            <Field label="Category"><input className={inputClass} value={editing.category ?? ""} onChange={(e) => setEditing({ ...editing, category: e.target.value })} /></Field>
          </div>
          <div className="mt-4">
            <Field label="Description"><textarea className={textareaClass} value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

function toLocal(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso.slice(0, 16);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

// ---------- Events CMS ----------
type EventRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string | null;
  starts_at: string;
  ends_at: string | null;
  cover_url: string | null;
  channel_id: string | null;
  is_published: boolean;
  is_sponsored: boolean;
};

function EventsCms() {
  const { rows, loading, save, remove } = useCrud<EventRow>("cms_events", "starts_at");
  const [editing, setEditing] = useState<Partial<EventRow> | null>(null);
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { supabase.from("cms_channels").select("id, name").order("name").then(({ data }) => setChannels(data ?? [])); }, []);

  const openNew = () => setEditing({ is_published: true });

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Upcoming Events</h2>
          <p className="text-xs text-[color:var(--muted-foreground)]">Conferences, concerts, sports and broadcast specials.</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground font-semibold text-sm">
          <Plus className="size-4" /> New Event
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState label="events" onNew={openNew} />
      ) : (
        <Panel>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => (
              <div key={r.id} className="rounded-lg border border-border bg-elevated/40 overflow-hidden">
                {r.cover_url && <img src={r.cover_url} alt="" className="w-full h-32 object-cover" />}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{r.name}</div>
                      <div className="text-xs text-[color:var(--muted-foreground)]">{new Date(r.starts_at).toLocaleString()}</div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => setEditing(r)} className="size-8 grid place-items-center rounded-md hover:bg-elevated"><Pencil className="size-4" /></button>
                      <DeleteButton onClick={() => remove(r.id)} />
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {r.category && <span className="text-xs px-2 py-0.5 rounded-full bg-accent/20 text-accent">{r.category}</span>}
                    <span className={`text-xs px-2 py-0.5 rounded-full ${r.is_published ? "bg-emerald-500/15 text-emerald-400" : "bg-elevated text-[color:var(--muted-foreground)]"}`}>
                      {r.is_published ? "Published" : "Draft"}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {editing && (
        <ModalShell
          title={editing.id ? "Edit event" : "New event"}
          onClose={() => setEditing(null)}
          onSave={async () => {
            const payload = {
              ...editing,
              starts_at: editing.starts_at ? new Date(editing.starts_at).toISOString() : "",
              ends_at: editing.ends_at ? new Date(editing.ends_at).toISOString() : null,
              channel_id: editing.channel_id || null,
            };
            await save(payload as Partial<EventRow>);
            setEditing(null);
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name"><input className={inputClass} value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Slug"><input className={inputClass} value={editing.slug ?? ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} /></Field>
            <Field label="Starts at"><input type="datetime-local" className={inputClass} value={toLocal(editing.starts_at)} onChange={(e) => setEditing({ ...editing, starts_at: e.target.value })} /></Field>
            <Field label="Ends at"><input type="datetime-local" className={inputClass} value={toLocal(editing.ends_at)} onChange={(e) => setEditing({ ...editing, ends_at: e.target.value })} /></Field>
            <Field label="Category"><input className={inputClass} value={editing.category ?? ""} onChange={(e) => setEditing({ ...editing, category: e.target.value })} /></Field>
            <Field label="Channel (optional)">
              <select className={inputClass} value={editing.channel_id ?? ""} onChange={(e) => setEditing({ ...editing, channel_id: e.target.value || null })}>
                <option value="">None</option>
                {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Cover URL"><input className={inputClass} value={editing.cover_url ?? ""} onChange={(e) => setEditing({ ...editing, cover_url: e.target.value })} /></Field>
          </div>
          <div className="mt-4">
            <Field label="Description"><textarea className={textareaClass} value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
          </div>
          <div className="flex flex-wrap items-center gap-6 mt-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.is_published ?? true} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} /> Published</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.is_sponsored ?? false} onChange={(e) => setEditing({ ...editing, is_sponsored: e.target.checked })} /> Sponsored (feature in homepage sponsor banner rotation)</label>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

// ---------- Sponsors CMS ----------
type SponsorRow = {
  id: string;
  name: string;
  headline: string | null;
  description: string | null;
  cta_label: string | null;
  cta_url: string | null;
  image_url: string | null;
  placement: string;
  placements: string[];
  home_sections: string[];
  channel_ids: string[];
  event_ids: string[];
  starts_at: string | null;
  ends_at: string | null;
  priority: number;
  is_active: boolean;
};

const PLACEMENT_OPTIONS: { value: string; label: string }[] = [
  { value: "home", label: "Home page" },
  { value: "channels", label: "Channels index" },
  { value: "channel_page", label: "Channel pages" },
  { value: "on-demand", label: "On-Demand" },
  { value: "guide", label: "Guide (EPG)" },
  { value: "event_banner", label: "Event banners" },
];

const HOME_SECTION_OPTIONS: { value: string; label: string }[] = [
  { value: "hero", label: "Hero showcase" },
  { value: "live_now", label: "Live Right Now" },
  { value: "featured_channels", label: "Featured Channels" },
  { value: "trending", label: "Trending" },
  { value: "continue_watching", label: "Continue Watching" },
  { value: "upcoming_events", label: "Upcoming Events" },
  { value: "collections", label: "Collections" },
];

function isSponsorLive(s: SponsorRow, now = new Date()) {
  if (!s.is_active) return false;
  if (s.starts_at && new Date(s.starts_at) > now) return false;
  if (s.ends_at && new Date(s.ends_at) < now) return false;
  return true;
}

function CheckGrid({ options, value, onChange }: { options: { value: string; label: string }[]; value: string[]; onChange: (next: string[]) => void }) {
  const set = new Set(value ?? []);
  return (
    <div className="grid gap-2 sm:grid-cols-2 rounded-md border border-border bg-elevated/40 p-3">
      {options.map((o) => (
        <label key={o.value} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={set.has(o.value)}
            onChange={(e) => {
              const next = new Set(set);
              if (e.target.checked) next.add(o.value); else next.delete(o.value);
              onChange(Array.from(next));
            }}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

function SponsorsCms() {
  const { rows, loading, save, remove } = useCrud<SponsorRow>("cms_sponsors", "priority");
  const [editing, setEditing] = useState<Partial<SponsorRow> | null>(null);
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]);
  const [events, setEvents] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    supabase.from("cms_channels").select("id, name").order("name").then(({ data }) => setChannels(data ?? []));
    supabase.from("cms_events").select("id, name").order("starts_at", { ascending: false }).then(({ data }) => setEvents(data ?? []));
  }, []);

  const openNew = () => setEditing({
    placement: "home",
    placements: ["home"],
    home_sections: [],
    channel_ids: [],
    event_ids: [],
    priority: 0,
    is_active: true,
  });

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Sponsors & Ads</h2>
          <p className="text-xs text-[color:var(--muted-foreground)]">Target placements across the app and set publish windows.</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground font-semibold text-sm">
          <Plus className="size-4" /> New Sponsor
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState label="sponsors" onNew={openNew} />
      ) : (
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-[color:var(--muted-foreground)] uppercase tracking-wide">
                <tr className="border-b border-border">
                  <th className="pb-3 pr-4">Sponsor</th>
                  <th className="pb-3 pr-4">Placements</th>
                  <th className="pb-3 pr-4">Window</th>
                  <th className="pb-3 pr-4">Priority</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4 w-24"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const live = isSponsorLive(r);
                  const labels = (r.placements?.length ? r.placements : [r.placement]).map(
                    (p) => PLACEMENT_OPTIONS.find((o) => o.value === p)?.label ?? p
                  );
                  return (
                    <tr key={r.id} className="border-b border-border/60 last:border-0 align-top">
                      <td className="py-3 pr-4">
                        <div className="font-medium">{r.name}</div>
                        {r.headline && <div className="text-xs text-[color:var(--muted-foreground)] line-clamp-1">{r.headline}</div>}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {labels.map((l) => (
                            <span key={l} className="text-[10px] px-1.5 py-0.5 rounded-full bg-elevated border border-border">{l}</span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[color:var(--muted-foreground)]">
                        {r.starts_at ? new Date(r.starts_at).toLocaleDateString() : "Any"}
                        {" → "}
                        {r.ends_at ? new Date(r.ends_at).toLocaleDateString() : "Any"}
                      </td>
                      <td className="py-3 pr-4">{r.priority}</td>
                      <td className="py-3 pr-4">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${live ? "bg-emerald-500/15 text-emerald-400" : r.is_active ? "bg-amber-500/15 text-amber-400" : "bg-elevated text-[color:var(--muted-foreground)]"}`}>
                          {live ? "Live" : r.is_active ? "Scheduled" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setEditing(r)} className="size-8 grid place-items-center rounded-md hover:bg-elevated"><Pencil className="size-4" /></button>
                          <DeleteButton onClick={() => remove(r.id)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {editing && (
        <ModalShell
          title={editing.id ? "Edit sponsor" : "New sponsor"}
          onClose={() => setEditing(null)}
          onSave={async () => {
            const placements = editing.placements?.length ? editing.placements : [editing.placement ?? "home"];
            const payload: Partial<SponsorRow> = {
              ...editing,
              placements,
              placement: placements[0],
              home_sections: placements.includes("home") ? (editing.home_sections ?? []) : [],
              channel_ids: placements.includes("channel_page") ? (editing.channel_ids ?? []) : [],
              event_ids: placements.includes("event_banner") ? (editing.event_ids ?? []) : [],
              starts_at: editing.starts_at ? new Date(editing.starts_at).toISOString() : null,
              ends_at: editing.ends_at ? new Date(editing.ends_at).toISOString() : null,
            };
            await save(payload);
            setEditing(null);
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Sponsor name"><input className={inputClass} value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Priority (higher shows first)"><input type="number" className={inputClass} value={editing.priority ?? 0} onChange={(e) => setEditing({ ...editing, priority: Number(e.target.value) })} /></Field>
            <Field label="Headline"><input className={inputClass} value={editing.headline ?? ""} onChange={(e) => setEditing({ ...editing, headline: e.target.value })} /></Field>
            <Field label="Image URL"><MediaPicker value={editing.image_url ?? null} onChange={(url) => setEditing({ ...editing, image_url: url })} folder="sponsors" /></Field>
            <Field label="CTA label"><input className={inputClass} value={editing.cta_label ?? ""} onChange={(e) => setEditing({ ...editing, cta_label: e.target.value })} /></Field>
            <Field label="CTA URL"><input className={inputClass} value={editing.cta_url ?? ""} onChange={(e) => setEditing({ ...editing, cta_url: e.target.value })} /></Field>
          </div>
          <div className="mt-4">
            <Field label="Description"><textarea className={textareaClass} value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
          </div>

          <div className="mt-6">
            <Field label="Placements — pick every surface where this ad should appear">
              <CheckGrid
                options={PLACEMENT_OPTIONS}
                value={editing.placements ?? (editing.placement ? [editing.placement] : [])}
                onChange={(next) => setEditing({ ...editing, placements: next })}
              />
            </Field>
          </div>

          {(editing.placements ?? []).includes("home") && (
            <div className="mt-4">
              <Field label="Home sections">
                <CheckGrid
                  options={HOME_SECTION_OPTIONS}
                  value={editing.home_sections ?? []}
                  onChange={(next) => setEditing({ ...editing, home_sections: next })}
                />
              </Field>
            </div>
          )}

          {(editing.placements ?? []).includes("channel_page") && (
            <div className="mt-4">
              <Field label="Target specific channels (leave empty for all)">
                <CheckGrid
                  options={channels.map((c) => ({ value: c.id, label: c.name }))}
                  value={editing.channel_ids ?? []}
                  onChange={(next) => setEditing({ ...editing, channel_ids: next })}
                />
              </Field>
            </div>
          )}

          {(editing.placements ?? []).includes("event_banner") && (
            <div className="mt-4">
              <Field label="Target specific events (leave empty for all)">
                <CheckGrid
                  options={events.map((e) => ({ value: e.id, label: e.name }))}
                  value={editing.event_ids ?? []}
                  onChange={(next) => setEditing({ ...editing, event_ids: next })}
                />
              </Field>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 mt-6">
            <Field label="Publish from (optional)">
              <input type="datetime-local" className={inputClass} value={toLocal(editing.starts_at)} onChange={(e) => setEditing({ ...editing, starts_at: e.target.value || null })} />
            </Field>
            <Field label="Publish until (optional)">
              <input type="datetime-local" className={inputClass} value={toLocal(editing.ends_at)} onChange={(e) => setEditing({ ...editing, ends_at: e.target.value || null })} />
            </Field>
          </div>

          <label className="flex items-center gap-2 text-sm mt-4">
            <input type="checkbox" checked={editing.is_active ?? true} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} /> Active (turn off to unpublish immediately)
          </label>
        </ModalShell>
      )}
    </div>
  );
}

// ---------- Enterprise Leads CMS ----------
type LeadRow = {
  id: string;
  name: string;
  org: string | null;
  email: string;
  plan: string | null;
  message: string | null;
  status: string;
  created_at: string;
};

function LeadsCms() {
  const [rows, setRows] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    const { data, error } = await supabase.from("enterprise_leads").select("*").order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data ?? []) as LeadRow[]);
    setLoading(false);
  }
  useEffect(() => { refresh(); }, []);

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("enterprise_leads").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Updated");
    refresh();
  }
  async function remove(id: string) {
    if (!confirm("Delete this lead?")) return;
    const { error } = await supabase.from("enterprise_leads").delete().eq("id", id);
    if (error) return toast.error(error.message);
    refresh();
  }

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Enterprise Leads</h2>
        <p className="text-xs text-[color:var(--muted-foreground)]">Contact-sales submissions from the Enterprise page.</p>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-[color:var(--muted-foreground)]">
          No leads yet. Submissions from the Enterprise page will appear here.
        </div>
      ) : (
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-[color:var(--muted-foreground)] uppercase tracking-wide">
                <tr className="border-b border-border">
                  <th className="pb-3 pr-4">Contact</th>
                  <th className="pb-3 pr-4">Organization</th>
                  <th className="pb-3 pr-4">Plan</th>
                  <th className="pb-3 pr-4">Received</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4 w-16"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-border/60 last:border-0 align-top">
                    <td className="py-3 pr-4">
                      <div className="font-medium">{r.name}</div>
                      <a href={`mailto:${r.email}`} className="text-xs text-accent hover:underline">{r.email}</a>
                      {r.message && <div className="text-xs text-[color:var(--muted-foreground)] mt-1 line-clamp-2 max-w-sm">{r.message}</div>}
                    </td>
                    <td className="py-3 pr-4">{r.org ?? "—"}</td>
                    <td className="py-3 pr-4">{r.plan ?? "—"}</td>
                    <td className="py-3 pr-4 text-[color:var(--muted-foreground)]">{new Date(r.created_at).toLocaleDateString()}</td>
                    <td className="py-3 pr-4">
                      <select value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} className="h-8 rounded-md bg-elevated border border-border text-xs px-2">
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="qualified">Qualified</option>
                        <option value="won">Won</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <DeleteButton onClick={() => remove(r.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}

type LoginRow = { id: string; user_id: string; event: string; success: boolean; provider: string | null; ip_address: string | null; user_agent: string | null; created_at: string };
type AuditRow = { id: string; actor_id: string | null; action: string; resource_type: string; resource_id: string | null; metadata: unknown; created_at: string };

function SecurityCms() {
  const [logins, setLogins] = useState<LoginRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [l, a] = await Promise.all([
        supabase.from("login_history").select("*").order("created_at", { ascending: false }).limit(50),
        supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(50),
      ]);
      setLogins((l.data ?? []) as LoginRow[]);
      setAudits((a.data ?? []) as AuditRow[]);
      setLoading(false);
    })();
  }, []);

  if (loading) return <BrandLoader variant="section" label="Loading" />;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-lg font-semibold mb-3">Recent sign-ins</h2>
        <div className="rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-elevated text-xs uppercase tracking-wide text-[color:var(--muted-foreground)]">
              <tr><th className="text-left px-3 py-2">When</th><th className="text-left px-3 py-2">User</th><th className="text-left px-3 py-2">Event</th><th className="text-left px-3 py-2">Provider</th><th className="text-left px-3 py-2">IP</th><th className="text-left px-3 py-2">Agent</th></tr>
            </thead>
            <tbody>
              {logins.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-[color:var(--muted-foreground)]">No sign-ins recorded.</td></tr>}
              {logins.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2 font-mono text-xs">{r.user_id.slice(0, 8)}…</td>
                  <td className="px-3 py-2"><span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${r.success ? "bg-emerald-500/10 text-emerald-500" : "bg-primary/15 text-primary"}`}>{r.event}</span></td>
                  <td className="px-3 py-2 text-xs">{r.provider ?? "—"}</td>
                  <td className="px-3 py-2 text-xs">{r.ip_address ?? "—"}</td>
                  <td className="px-3 py-2 text-xs text-[color:var(--muted-foreground)] truncate max-w-[240px]" title={r.user_agent ?? ""}>{r.user_agent?.slice(0, 60) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Audit log</h2>
        <div className="rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-elevated text-xs uppercase tracking-wide text-[color:var(--muted-foreground)]">
              <tr><th className="text-left px-3 py-2">When</th><th className="text-left px-3 py-2">Actor</th><th className="text-left px-3 py-2">Action</th><th className="text-left px-3 py-2">Resource</th><th className="text-left px-3 py-2">Metadata</th></tr>
            </thead>
            <tbody>
              {audits.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-[color:var(--muted-foreground)]">No audit events yet.</td></tr>}
              {audits.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2 font-mono text-xs">{r.actor_id?.slice(0, 8) ?? "system"}…</td>
                  <td className="px-3 py-2 text-xs">{r.action}</td>
                  <td className="px-3 py-2 text-xs">{r.resource_type}{r.resource_id ? ` · ${r.resource_id.slice(0, 8)}…` : ""}</td>
                  <td className="px-3 py-2 text-xs font-mono text-[color:var(--muted-foreground)] truncate max-w-[280px]">{r.metadata ? JSON.stringify(r.metadata).slice(0, 80) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ---------- Applications CMS ----------
type CreatorApp = {
  id: string;
  user_id: string;
  channel_name: string | null;
  category: string | null;
  description: string | null;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
};

function ApplicationsCms() {
  const [rows, setRows] = useState<CreatorApp[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { display_name: string | null; handle: string | null }>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("creator_applications")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    const list = (data ?? []) as CreatorApp[];
    setRows(list);
    const ids = Array.from(new Set(list.map((r) => r.user_id)));
    if (ids.length) {
      const { data: prof } = await supabase.from("profiles").select("id, display_name, handle").in("id", ids);
      const map: Record<string, { display_name: string | null; handle: string | null }> = {};
      (prof ?? []).forEach((p) => { map[p.id] = { display_name: p.display_name, handle: p.handle }; });
      setProfiles(map);
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function approve(app: CreatorApp) {
    const { error } = await supabase
      .from("creator_applications")
      .update({ status: "approved", rejection_reason: null })
      .eq("id", app.id);
    if (error) return toast.error(error.message);
    toast.success(`${app.channel_name ?? "Creator"} approved — they can now create their first channel`);
    load();
  }

  async function reject(app: CreatorApp) {
    const reason = window.prompt("Reason for rejection (optional)") ?? "";
    const { error } = await supabase
      .from("creator_applications")
      .update({ status: "rejected", rejection_reason: reason || null, reviewed_at: new Date().toISOString() })
      .eq("id", app.id);
    if (error) return toast.error(error.message);
    toast.success("Application rejected");
    load();
  }

  const visible = rows.filter((r) => filter === "all" || r.status === filter);

  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-semibold">Creator Applications</h2>
          <p className="text-xs text-[color:var(--muted-foreground)]">Review and approve creator signups. Approving grants the creator role so they can create their first channel.</p>
        </div>
        <div className="flex gap-1 p-1 bg-elevated rounded-md">
          {(["pending", "approved", "rejected", "all"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 h-8 text-xs rounded font-medium capitalize ${filter === f ? "bg-background shadow" : "text-[color:var(--muted-foreground)]"}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12"><BrandLoader variant="section" label="Loading" /></div>
      ) : visible.length === 0 ? (
        <div className="py-12 text-center text-sm text-[color:var(--muted-foreground)]">No applications.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-[color:var(--muted-foreground)] uppercase tracking-wider">
              <tr className="border-b border-border">
                <th className="py-2 pr-4">Channel</th>
                <th className="py-2 pr-4">Applicant</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Submitted</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const p = profiles[r.user_id];
                return (
                  <tr key={r.id} className="border-b border-border/50 align-top">
                    <td className="py-3 pr-4">
                      <div className="font-medium">{r.channel_name ?? <span className="text-[color:var(--muted-foreground)] italic">Pending channel</span>}</div>
                      {r.description && <div className="text-xs text-[color:var(--muted-foreground)] max-w-xs mt-1">{r.description}</div>}
                    </td>
                    <td className="py-3 pr-4">
                      <div>{p?.display_name ?? "—"}</div>
                      <div className="text-xs text-[color:var(--muted-foreground)]">{p?.handle ?? ""}</div>
                    </td>
                    <td className="py-3 pr-4">{r.category ?? "—"}</td>
                    <td className="py-3 pr-4 text-xs text-[color:var(--muted-foreground)]">{new Date(r.created_at).toLocaleDateString()}</td>
                    <td className="py-3 pr-4">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                        r.status === "approved" ? "bg-emerald-500/15 text-emerald-400"
                        : r.status === "rejected" ? "bg-red-500/15 text-red-400"
                        : "bg-amber-500/15 text-amber-400"
                      }`}>{r.status}</span>
                      {r.rejection_reason && <div className="text-xs text-[color:var(--muted-foreground)] mt-1">{r.rejection_reason}</div>}
                    </td>
                    <td className="py-3 pr-4 text-right whitespace-nowrap">
                      {r.status === "pending" && (
                        <div className="inline-flex gap-2">
                          <button onClick={() => approve(r)} className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-emerald-500/90 hover:bg-emerald-500 text-white text-xs font-medium">
                            <Check className="size-3.5" /> Approve
                          </button>
                          <button onClick={() => reject(r)} className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-border hover:bg-elevated text-xs font-medium">
                            <X className="size-3.5" /> Reject
                          </button>
                        </div>
                      )}
                      {r.status === "approved" && (
                        <button onClick={() => reject(r)} className="text-xs text-[color:var(--muted-foreground)] hover:text-foreground">Revoke</button>
                      )}
                      {r.status === "rejected" && (
                        <button onClick={() => approve(r)} className="text-xs text-primary hover:underline">Approve now</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}


// ============ Homepage CMS ============
type SettingKey = "nav" | "hero" | "footer" | "bottomNav";

function HomepageCms() {
  const [heroVersion, setHeroVersion] = useState(0);
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold">Homepage & Chrome</h2>
        <p className="text-sm text-[color:var(--muted-foreground)]">
          Control the top navigation, hero showcase, bottom navigation, and site footer. Changes publish immediately.
        </p>
      </div>
      <SettingCard settingKey="nav" title="Top Navigation" description="Primary links shown in the header. Add sub-links to reveal a hover dropdown.">
        {(value, setValue) => <NavForm value={value} onChange={setValue} />}
      </SettingCard>
      <HeroRequestsCms onApproved={() => setHeroVersion(v => v + 1)} />
      <SettingCard key={heroVersion} settingKey="hero" title="Hero Showcase" description="Rounded hero banner carousel — image, text, and per-slide CTAs.">
        {(value, setValue) => <HeroForm value={value} onChange={setValue} />}
      </SettingCard>
      <SettingCard settingKey="bottomNav" title="Bottom Navigation (tablet & mobile)" description="Up to 5 tabs shown in the mobile bottom bar.">
        {(value, setValue) => <BottomNavForm value={value} onChange={setValue} />}
      </SettingCard>
      <SettingCard settingKey="footer" title="Footer" description="Tagline, link columns, and legal notes.">
        {(value, setValue) => <FooterForm value={value} onChange={setValue} />}
      </SettingCard>
    </div>
  );
}


function SettingCard({
  settingKey,
  title,
  description,
  children,
}: {
  settingKey: SettingKey;
  title: string;
  description: string;
  children: (value: any, setValue: (v: any) => void) => React.ReactNode;
}) {
  const [value, setValue] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("cms_settings")
        .select("value")
        .eq("key", settingKey)
        .maybeSingle();
      if (cancelled) return;
      setValue(data?.value ?? defaultFor(settingKey));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [settingKey]);

  async function save() {
    setSaving(true);
    const { error } = await supabase
      .from("cms_settings")
      .upsert({ key: settingKey, value: value as never }, { onConflict: "key" });
    setSaving(false);
    if (error) toast.error(`Failed to save ${title}`);
    else toast.success(`${title} updated`);
  }

  return (
    <section className="rounded-xl border border-border bg-elevated/40 p-5">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-xs text-[color:var(--muted-foreground)] mt-0.5">{description}</p>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={loading || saving}
          className="h-9 px-4 text-xs font-semibold rounded-md bg-primary text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
      {loading ? (
          <div className="h-40"><BrandLoader variant="section" label="Loading preview" /></div>
      ) : (
        children(value, setValue)
      )}
    </section>
  );
}

function defaultFor(key: SettingKey): any {
  if (key === "nav") return defaultNav;
  if (key === "hero") return defaultHero;
  if (key === "bottomNav") return defaultBottomNav;
  return defaultFooter;
}

type AdminNavItem = { label: string; to: string; children?: { label: string; to: string }[] };

function NavForm({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const items: AdminNavItem[] = value?.items ?? [];
  const set = (next: AdminNavItem[]) => onChange({ ...value, items: next });
  const patch = (i: number, p: Partial<AdminNavItem>) => set(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="space-y-4">
      {items.map((item, i) => {
        const children = item.children ?? [];
        return (
          <div key={i} className="rounded-lg border border-border bg-background/40 p-3 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 items-center">
              <input className={inputClass} placeholder="Label" value={item.label} onChange={(e) => patch(i, { label: e.target.value })} />
              <input className={inputClass} placeholder="/path" value={item.to} onChange={(e) => patch(i, { to: e.target.value })} />
              <button onClick={() => set(items.filter((_, j) => j !== i))} className="h-10 px-3 rounded-md hover:bg-elevated text-destructive"><Trash2 className="size-4" /></button>
            </div>

            <div className="pl-3 border-l border-border space-y-2">
              <p className="text-[11px] uppercase tracking-wide text-[color:var(--muted-foreground)]">
                Sub-navigation {children.length > 0 && `(${children.length})`}
              </p>
              {children.map((c, ci) => (
                <div key={ci} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 items-center">
                  <input className={inputClass} placeholder="Sub label" value={c.label} onChange={(e) => patch(i, { children: children.map((x, k) => (k === ci ? { ...x, label: e.target.value } : x)) })} />
                  <input className={inputClass} placeholder="/path" value={c.to} onChange={(e) => patch(i, { children: children.map((x, k) => (k === ci ? { ...x, to: e.target.value } : x)) })} />
                  <button onClick={() => patch(i, { children: children.filter((_, k) => k !== ci) })} className="h-10 px-3 rounded-md hover:bg-elevated text-destructive"><Trash2 className="size-4" /></button>
                </div>
              ))}
              <button onClick={() => patch(i, { children: [...children, { label: "New", to: "/" }] })} className="inline-flex items-center gap-2 h-8 px-3 rounded-md border border-border hover:bg-elevated text-xs"><Plus className="size-3.5" /> Add sub-link</button>
            </div>
          </div>
        );
      })}
      <button onClick={() => set([...items, { label: "New", to: "/" }])} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-border hover:bg-elevated text-sm"><Plus className="size-4" /> Add link</button>
    </div>
  );
}

function BottomNavIconPicker({ value, onChange }: { value: string; onChange: (icon: string) => void }) {
  return (
    <div className="max-h-40 overflow-y-auto rounded-md border border-border bg-background/40 p-2">
      <div className="grid grid-cols-8 sm:grid-cols-12 gap-1">
        {bottomNavIcons.map((key) => {
          const Icon = bottomNavIconComponents[key];
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              title={key}
              aria-label={`Use ${key} icon`}
              aria-pressed={active}
              onClick={() => onChange(key)}
              className={`grid place-items-center h-9 rounded-md border transition-colors ${
                active
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-transparent text-[color:var(--muted-foreground)] hover:bg-elevated hover:text-foreground"
              }`}
            >
              <Icon className="size-4" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BottomNavForm({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const items: { label: string; to: string; icon: string }[] = value?.items ?? [];
  const set = (next: typeof items) => onChange({ ...value, items: next });
  const patch = (i: number, p: Partial<{ label: string; to: string; icon: string }>) =>
    set(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="rounded-lg border border-border bg-background/40 p-3 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 items-center">
            <input className={inputClass} placeholder="Label" value={item.label} onChange={(e) => patch(i, { label: e.target.value })} />
            <input className={inputClass} placeholder="/path" value={item.to} onChange={(e) => patch(i, { to: e.target.value })} />
            <button onClick={() => set(items.filter((_, j) => j !== i))} className="h-10 px-3 rounded-md hover:bg-elevated text-destructive"><Trash2 className="size-4" /></button>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-[color:var(--muted-foreground)] mb-1">
              Icon — {item.icon}
            </p>
            <BottomNavIconPicker value={item.icon} onChange={(icon) => patch(i, { icon })} />
          </div>
        </div>
      ))}
      {items.length < 5 && (
        <button onClick={() => set([...items, { label: "New", to: "/", icon: "home" }])} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-border hover:bg-elevated text-sm"><Plus className="size-4" /> Add tab</button>
      )}
      <p className="text-xs text-[color:var(--muted-foreground)]">Maximum 5 tabs. Shown only on tablet and mobile.</p>
    </div>
  );
}


function HeroForm({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const set = (patch: any) => onChange({ ...value, ...patch });
  const setCta = (key: "primaryCta" | "secondaryCta" | "tertiaryCta", patch: any) => onChange({ ...value, [key]: { ...(value[key] ?? {}), ...patch } });
  const stats: { k: string; v: string }[] = value?.stats ?? [];
  const setStats = (next: { k: string; v: string }[]) => onChange({ ...value, stats: next });
  return (
    <div className="space-y-4">
      <details className="rounded-md border border-border bg-background/40 p-3 space-y-3 group">
      <summary className="cursor-pointer list-none text-xs font-semibold flex items-center gap-2 select-none">
        <span className="transition-transform group-open:rotate-90">▶</span>
        <span>Main banner{value.title ? ` — ${value.title}` : ""}</span>
        {value.visible === false && <span className="text-[color:var(--muted-foreground)] font-normal">(hidden)</span>}
      </summary>
      <label className="inline-flex items-center gap-2 text-xs text-[color:var(--muted-foreground)]">
        <input
          type="checkbox"
          checked={value.visible !== false}
          onChange={(e) => set({ visible: e.target.checked })}
        />
        Main banner visible (included in the auto-slide carousel)
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Badge label"><input className={inputClass} value={value.badge ?? ""} onChange={(e) => set({ badge: e.target.value })} /></Field>
        <Field label="Badge meta"><input className={inputClass} value={value.badgeMeta ?? ""} onChange={(e) => set({ badgeMeta: e.target.value })} /></Field>
        <Field label="Title"><input className={inputClass} value={value.title ?? ""} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Title accent (colored)"><input className={inputClass} value={value.titleAccent ?? ""} onChange={(e) => set({ titleAccent: e.target.value })} /></Field>
      </div>
      <Field label="Description"><textarea className={textareaClass} value={value.description ?? ""} onChange={(e) => set({ description: e.target.value })} /></Field>
      <Field label="Hero banner image">
        <MediaPicker value={value.imageUrl ?? null} onChange={(url) => set({ imageUrl: url })} folder="hero" />
      </Field>
      <Field label="Phone banner image (optional)">
        <MediaPicker label="Main phone banner image" value={value.mobileImageUrl ?? null} onChange={(url) => set({ mobileImageUrl: url })} folder="hero" />
      </Field>
      {(["primaryCta", "secondaryCta", "tertiaryCta"] as const).map((k) => (
        <div key={k} className="grid gap-4 md:grid-cols-2">
          <Field label={`${k} label`}><input className={inputClass} value={value[k]?.label ?? ""} onChange={(e) => setCta(k, { label: e.target.value })} /></Field>
          <Field label={`${k} link`}><input className={inputClass} value={value[k]?.to ?? ""} onChange={(e) => setCta(k, { to: e.target.value })} /></Field>
        </div>
      ))}
      <div>
        <div className="text-xs font-medium mb-2 text-[color:var(--muted-foreground)]">Stats</div>
        <div className="space-y-2">
          {stats.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
              <input className={inputClass} placeholder="184" value={s.k} onChange={(e) => setStats(stats.map((x, j) => j === i ? { ...x, k: e.target.value } : x))} />
              <input className={inputClass} placeholder="Live channels" value={s.v} onChange={(e) => setStats(stats.map((x, j) => j === i ? { ...x, v: e.target.value } : x))} />
              <button onClick={() => setStats(stats.filter((_, j) => j !== i))} className="h-10 px-3 rounded-md hover:bg-elevated text-destructive"><Trash2 className="size-4" /></button>
            </div>
          ))}
          <button onClick={() => setStats([...stats, { k: "", v: "" }])} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-border hover:bg-elevated text-sm"><Plus className="size-4" /> Add stat</button>
        </div>
      </div>
      </details>
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-medium text-[color:var(--muted-foreground)]">Auto-slide banners</div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-[color:var(--muted-foreground)]">Interval (ms)</label>
            <input
              type="number"
              className={`${inputClass} w-24`}
              value={value.intervalMs ?? 6000}
              onChange={(e) => set({ intervalMs: Number(e.target.value) || 6000 })}
            />
          </div>
        </div>
        <div className="space-y-3">
          {(value.slides ?? []).map((s: any, i: number) => (
            <details key={i} className="rounded-md border border-border bg-background/40 p-3 space-y-2 group">
              <summary className="cursor-pointer list-none text-xs font-semibold flex items-center gap-2 select-none">
                <span className="transition-transform group-open:rotate-90">▶</span>
                <span>Slide {i + 1}{s.title ? ` — ${s.title}` : ""}</span>
                {s.visible === false && <span className="text-[color:var(--muted-foreground)] font-normal">(hidden)</span>}
              </summary>
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold">Slide {i + 1}</div>

                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-[color:var(--muted-foreground)]">
                    <input
                      type="checkbox"
                      checked={s.visible !== false}
                      onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, visible: e.target.checked } : x) })}
                    />
                    Visible
                  </label>
                  <button
                    onClick={() => set({ slides: (value.slides ?? []).filter((_: any, j: number) => j !== i) })}
                    className="h-8 px-2 rounded-md hover:bg-elevated text-destructive"
                  ><Trash2 className="size-4" /></button>
                </div>
              </div>
              <MediaPicker
                value={s.imageUrl ?? null}
                onChange={(url) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, imageUrl: url } : x) })}
                folder="hero"
              />
              <MediaPicker
                label={`Slide ${i + 1} phone banner image (optional)`}
                value={s.mobileImageUrl ?? null}
                onChange={(url) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, mobileImageUrl: url } : x) })}
                folder="hero"
              />
              <div className="grid gap-2 md:grid-cols-2">
                <input className={inputClass} placeholder="Badge (e.g. LIVE NOW)" value={s.badge ?? ""} onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, badge: e.target.value } : x) })} />
                <input className={inputClass} placeholder="Badge meta" value={s.badgeMeta ?? ""} onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, badgeMeta: e.target.value } : x) })} />
                <input className={inputClass} placeholder="Title" value={s.title ?? ""} onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, title: e.target.value } : x) })} />
                <input className={inputClass} placeholder="Title accent" value={s.titleAccent ?? ""} onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, titleAccent: e.target.value } : x) })} />
              </div>
              <textarea className={textareaClass} placeholder="Description" value={s.description ?? ""} onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, description: e.target.value } : x) })} />
              <div className="grid gap-2 md:grid-cols-2">
                <input
                  className={inputClass}
                  placeholder="Meta line (e.g. Action · Series · 2026)"
                  value={s.meta ?? ""}
                  onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, meta: e.target.value } : x) })}
                />
                <input
                  className={inputClass}
                  placeholder="Linked content slug (powers Watch Now / More Info)"
                  value={s.contentId ?? ""}
                  onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, contentId: e.target.value } : x) })}
                />
              </div>
              <div className="text-xs font-medium text-[color:var(--muted-foreground)] pt-1">Slide CTAs (leave a label blank to turn that CTA off)</div>

              {(["primaryCta", "secondaryCta", "tertiaryCta"] as const).map((k) => (
                <div key={k} className="grid gap-2 md:grid-cols-2">
                  <input
                    className={inputClass}
                    placeholder={`${k === "primaryCta" ? "Primary" : k === "secondaryCta" ? "Secondary" : "Tertiary"} label`}
                    value={s[k]?.label ?? ""}
                    onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, [k]: { ...(x[k] ?? {}), label: e.target.value } } : x) })}
                  />
                  <input
                    className={inputClass}
                    placeholder="Link (e.g. /channels)"
                    value={s[k]?.to ?? ""}
                    onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, [k]: { ...(x[k] ?? {}), to: e.target.value } } : x) })}
                  />
                  <input className={inputClass} placeholder="Anchor (watch or schedule)" aria-label={`${k} anchor for slide ${i + 1}`} value={s[k]?.hash ?? ""} onChange={(e) => set({ slides: (value.slides ?? []).map((x: any, j: number) => j === i ? { ...x, [k]: { ...(x[k] ?? {}), hash: e.target.value } } : x) })} />
                </div>
              ))}
            </details>
          ))}
          <button
            onClick={() => set({ slides: [...(value.slides ?? []), { imageUrl: null, visible: true }] })}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-border hover:bg-elevated text-sm"
          ><Plus className="size-4" /> Add slide</button>

          {(!value.slides || value.slides.length === 0) && (
            <p className="text-xs text-[color:var(--muted-foreground)]">No slides added — the hero shows the main banner above. Every visible banner (main banner included) rotates in the carousel.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function FooterForm({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const set = (patch: any) => onChange({ ...value, ...patch });
  const columns: { title: string; items: { label: string; href: string }[] }[] = value?.columns ?? [];
  const setColumns = (next: typeof columns) => onChange({ ...value, columns: next });
  return (
    <div className="space-y-4">
      <div className="grid gap-4">
        <Field label="Tagline"><textarea className={textareaClass} value={value.tagline ?? ""} onChange={(e) => set({ tagline: e.target.value })} /></Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Copyright"><input className={inputClass} value={value.copyright ?? ""} onChange={(e) => set({ copyright: e.target.value })} /></Field>
          <Field label="Note"><input className={inputClass} value={value.note ?? ""} onChange={(e) => set({ note: e.target.value })} /></Field>
        </div>
      </div>
      <div className="space-y-4">
        {columns.map((col, ci) => (
          <div key={ci} className="rounded-md border border-border bg-background/40 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <input className={inputClass} placeholder="Column title" value={col.title} onChange={(e) => setColumns(columns.map((x, j) => j === ci ? { ...x, title: e.target.value } : x))} />
              <button onClick={() => setColumns(columns.filter((_, j) => j !== ci))} className="h-10 px-3 rounded-md hover:bg-elevated text-destructive shrink-0"><Trash2 className="size-4" /></button>
            </div>
            {col.items.map((it, ii) => (
              <div key={ii} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                <input className={inputClass} placeholder="Label" value={it.label} onChange={(e) => setColumns(columns.map((x, j) => j === ci ? { ...x, items: x.items.map((y, k) => k === ii ? { ...y, label: e.target.value } : y) } : x))} />
                <input className={inputClass} placeholder="/path or https://" value={it.href} onChange={(e) => setColumns(columns.map((x, j) => j === ci ? { ...x, items: x.items.map((y, k) => k === ii ? { ...y, href: e.target.value } : y) } : x))} />
                <button onClick={() => setColumns(columns.map((x, j) => j === ci ? { ...x, items: x.items.filter((_, k) => k !== ii) } : x))} className="h-10 px-3 rounded-md hover:bg-elevated text-destructive"><Trash2 className="size-4" /></button>
              </div>
            ))}
            <button onClick={() => setColumns(columns.map((x, j) => j === ci ? { ...x, items: [...x.items, { label: "", href: "" }] } : x))} className="inline-flex items-center gap-2 h-8 px-3 rounded-md border border-border hover:bg-elevated text-xs"><Plus className="size-3" /> Add link</button>
          </div>
        ))}
        <button onClick={() => setColumns([...columns, { title: "New Column", items: [] }])} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-border hover:bg-elevated text-sm"><Plus className="size-4" /> Add column</button>
      </div>
    </div>
  );
}

