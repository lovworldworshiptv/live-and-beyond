import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MediaPicker } from "@/components/media-picker";
import { Textarea } from "@/components/ui/textarea";
import { HERO_REQUEST_KINDS, type HeroRequest, type HeroRequestKind } from "@/lib/hero-requests";

type TitleOpt = { slug: string; title: string; kind: string; backdrop_url: string | null; poster_url: string | null; synopsis: string | null };
type ProgrammeOpt = { id: string; program_title: string; description: string | null; starts_at: string; ends_at: string };
const STATUS: Record<HeroRequest["status"], string> = { pending: "Awaiting review", approved: "Approved — on the homepage", rejected: "Not approved" };

export function HeroRequestPanel({ channelId }: { channelId: string }) {
  const [rows, setRows] = useState<HeroRequest[]>([]);
  const [titles, setTitles] = useState<TitleOpt[]>([]);
  const [programmes, setProgrammes] = useState<ProgrammeOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [kind, setKind] = useState<HeroRequestKind>("movie");
  const [slug, setSlug] = useState("");
  const [programmeId, setProgrammeId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const { isLettflixAdmin: isAdmin } = useAuth();
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: req }, { data: t }, { data: p }] = await Promise.all([
      supabase.from("hero_requests").select("*").eq("channel_id", channelId).order("created_at", { ascending: false }),
      supabase.from("cms_titles").select("slug,title,kind,backdrop_url,poster_url,synopsis").eq("channel_id", channelId).eq("is_published", true).is("deleted_at", null).order("title"),
      supabase.from("cms_schedule").select("id,program_title,description,starts_at,ends_at").eq("channel_id", channelId).eq("is_published", true).is("deleted_at", null).gt("ends_at", new Date().toISOString()).order("starts_at"),
    ]);
    setRows((req ?? []) as HeroRequest[]);
    setTitles((t ?? []) as TitleOpt[]);
    setProgrammes((p ?? []) as ProgrammeOpt[]);
    setLoading(false);
  }, [channelId]);
  useEffect(() => { void load(); }, [load]);

  const pickTitle = (s: string) => {
    setSlug(s);
    const t = titles.find(x => x.slug === s);
    if (t) { setTitle(t.title); setDescription(t.synopsis ?? ""); setImageUrl(t.backdrop_url ?? t.poster_url ?? ""); }
  };

  const pickProgramme = (id: string) => {
    setProgrammeId(id);
    const p = programmes.find(x => x.id === id);
    if (p) {
      setTitle(p.program_title);
      setDescription(p.description ?? "");
      const d = new Date(p.starts_at);
      setStartsAt(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return toast.error("Add a title");
    if (kind === "programme" && !programmeId) return toast.error("Choose the published programme to feature");
    if (kind !== "upcoming" && kind !== "programme" && !slug) return toast.error("Choose the published title to feature");
    if (kind === "upcoming" && !startsAt) return toast.error("Add when the show starts");
    setBusy(true);
    const fields = {
      content_kind: kind, title: title.trim(),
      description: description.trim() || null,
      content_slug: kind === "upcoming" || kind === "programme" ? null : slug,
      programme_id: kind === "programme" ? programmeId : null,
      image_url: imageUrl.trim() || null, starts_at: startsAt ? new Date(startsAt).toISOString() : null,
    };
    let error;
    if (editingId) {
      ({ error } = await supabase.from("hero_requests").update(isAdmin ? fields : { ...fields, status: "pending" }).eq("id", editingId));
    } else {
      const { data: u } = await supabase.auth.getUser();
      ({ error } = await supabase.from("hero_requests").insert({ ...fields, channel_id: channelId, requested_by: u.user!.id }));
    }
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(editingId ? "Request updated and sent for review" : "Request sent to the Lettflix team");
    resetForm();
    void load();
  };

  const resetForm = () => { setEditingId(null); setKind("movie"); setSlug(""); setProgrammeId(""); setTitle(""); setDescription(""); setImageUrl(""); setStartsAt(""); };
  const startEdit = (r: HeroRequest) => {
    setEditingId(r.id); setKind(r.content_kind); setSlug(r.content_slug ?? ""); setProgrammeId(r.programme_id ?? ""); setTitle(r.title);
    setDescription(r.description ?? ""); setImageUrl(r.image_url ?? "");
    if (r.starts_at) { const d = new Date(r.starts_at); setStartsAt(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)); } else setStartsAt("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const kindTitles = titles.filter(t => t.kind === kind || (kind === "show" && !["movie","series","podcast","music"].includes(t.kind)));

  const withdraw = async (id: string) => {
    if (!window.confirm("Delete this spotlight request?")) return;
    const { error } = await supabase.from("hero_requests").delete().eq("id", id);
    if (error) return toast.error(error.message);
    if (editingId === id) resetForm();
    toast.success("Request deleted");
    void load();
  };

  const field = "w-full h-11 rounded-md border border-border bg-surface px-3 text-sm";
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Sparkles className="size-5 text-accent" /> Homepage spotlight</h2>
        <p className="text-sm text-muted-foreground">Apply to feature a movie, series, show, podcast, scheduled programme or upcoming show on the Lettflix homepage banner. The Lettflix team reviews every request.</p>
      </div>
      <form onSubmit={submit} className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
        <label className="text-sm grid gap-1">What to feature
          <select className={field} value={kind} onChange={e => { setKind(e.target.value as HeroRequestKind); setSlug(""); setProgrammeId(""); }}>
            {HERO_REQUEST_KINDS.filter(k => k.value !== "ppv").map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </label>
        {kind === "upcoming" ? (
          <label className="text-sm grid gap-1">Starts
            <Input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} />
          </label>
        ) : kind === "programme" ? (
          <label className="text-sm grid gap-1">Published programme
            <select className={field} value={programmeId} onChange={e => pickProgramme(e.target.value)}>
              <option value="">{programmes.length ? "Choose…" : "No current or upcoming published programmes yet"}</option>
              {programmes.map(p => <option key={p.id} value={p.id}>{p.program_title} — {new Date(p.starts_at).toLocaleString()}</option>)}
            </select>
            <span className="text-xs text-muted-foreground">Only programmes already published on this channel’s schedule can be spotlighted.</span>
            <Link to="/studio" search={(prev) => ({ ...prev, section: "schedule" })} className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><Plus className="size-3" /> Add or manage programmes in Programme Schedule</Link>
          </label>
        ) : (
          <label className="text-sm grid gap-1">Published title
            <select className={field} value={slug} onChange={e => pickTitle(e.target.value)}>
              <option value="">{kindTitles.length ? "Choose…" : "No published titles of this type yet"}</option>
              {kindTitles.map(t => <option key={t.slug} value={t.slug}>{t.title}</option>)}
            </select>
            <Link to="/studio" search={(prev) => ({ ...prev, section: "content" })} className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><Plus className="size-3" /> Add a new title in Library</Link>
          </label>
        )}
        <label className="text-sm grid gap-1 sm:col-span-2">Banner title<Input value={title} maxLength={160} onChange={e => setTitle(e.target.value)} /></label>
        <label className="text-sm grid gap-1 sm:col-span-2">Short description<Textarea value={description} maxLength={600} onChange={e => setDescription(e.target.value)} /></label>
        <div className="text-sm grid gap-1 sm:col-span-2"><span>Banner image (wide image) — upload or paste a link</span><MediaPicker value={imageUrl} onChange={u => setImageUrl(u ?? "")} folder={`spotlight/${channelId}`} label="Banner image" previewAspect="video" onUploadingChange={setUploading} /></div>
        <div className="sm:col-span-2"><Button type="submit" disabled={busy || uploading}>{busy && <Loader2 className="size-4 animate-spin" />} {editingId ? "Save changes" : "Send request"}</Button>
          {editingId && <Button type="button" variant="ghost" className="ml-2" onClick={resetForm}>Cancel editing</Button>}</div>
      </form>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Your requests</h3>
        {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : rows.length === 0 ? <p className="text-sm text-muted-foreground">No requests yet.</p> : rows.map(r => (
          <div key={r.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
            {r.image_url && <img src={r.image_url} alt="" className="h-12 w-20 shrink-0 rounded object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="font-medium truncate">{r.title}</p>
              <p className="text-xs text-muted-foreground">{r.ppv_event_id ? "Pay-Per-View event" : HERO_REQUEST_KINDS.find(k => k.value === r.content_kind)?.label} · {STATUS[r.status]}</p>
              {r.admin_note && <p className="text-xs mt-1">Note: {r.admin_note}</p>}
            </div>
            {(isAdmin || r.status !== "approved") && !r.ppv_event_id && <Button size="icon" variant="ghost" aria-label={`Edit ${r.title}`} onClick={() => startEdit(r)}><Pencil className="size-4" /></Button>}
            {(isAdmin || r.status !== "approved") && <Button size="icon" variant="ghost" aria-label={`Delete ${r.title}`} onClick={() => withdraw(r.id)}><Trash2 className="size-4" /></Button>}
          </div>
        ))}
      </div>
    </section>
  );
}
