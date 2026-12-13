import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarClock, Loader2, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BrandLoader } from "@/components/brand-loader";
import { supabase } from "@/integrations/supabase/client";
import { toProgrammeDateTimeLocal, validateProgrammeSchedule } from "@/lib/programme-schedule";

type Programme = {
  id: string;
  program_title: string;
  description: string | null;
  category: string | null;
  starts_at: string;
  ends_at: string;
  is_published: boolean;
};

type ProgrammeDraft = {
  id?: string;
  title: string;
  description: string;
  category: string;
  startsAt: string;
  endsAt: string;
  published: boolean;
};

function newDraft(): ProgrammeDraft {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 60 * 60_000);
  return {
    title: "",
    description: "",
    category: "",
    startsAt: toProgrammeDateTimeLocal(start.toISOString()),
    endsAt: toProgrammeDateTimeLocal(end.toISOString()),
    published: true,
  };
}

export function ProgrammeSchedulePanel({ channelId }: { channelId: string }) {
  const [rows, setRows] = useState<Programme[]>([]);
  const [draft, setDraft] = useState<ProgrammeDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const { data, error } = await supabase
      .from("cms_schedule")
      .select("id,program_title,description,category,starts_at,ends_at,is_published")
      .eq("channel_id", channelId)
      .is("deleted_at", null)
      .order("starts_at", { ascending: true });
    if (error) {
      setLoadError(true);
      toast.error(error.message);
    }
    setRows((data ?? []) as Programme[]);
    setLoading(false);
  }, [channelId]);

  useEffect(() => { void load(); }, [load]);

  const edit = (programme: Programme) => {
    setDraft({
      id: programme.id,
      title: programme.program_title,
      description: programme.description ?? "",
      category: programme.category ?? "",
      startsAt: toProgrammeDateTimeLocal(programme.starts_at),
      endsAt: toProgrammeDateTimeLocal(programme.ends_at),
      published: programme.is_published,
    });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const validation = validateProgrammeSchedule(draft);
    if (validation) return toast.error(validation);
    setBusy(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setBusy(false);
      return toast.error("Please sign in again");
    }
    const fields = {
      program_title: draft.title.trim(),
      description: draft.description.trim() || null,
      category: draft.category.trim() || null,
      starts_at: new Date(draft.startsAt).toISOString(),
      ends_at: new Date(draft.endsAt).toISOString(),
      is_published: draft.published,
      updated_by: auth.user.id,
    };
    const { error } = draft.id
      ? await supabase.from("cms_schedule").update(fields).eq("id", draft.id).eq("channel_id", channelId).select("id").single()
      : await supabase.from("cms_schedule").insert({ ...fields, channel_id: channelId, created_by: auth.user.id }).select("id").single();
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(draft.id ? "Programme updated" : "Programme added to the channel schedule");
    if (draft.id) {
      const { data: linked } = await supabase.from("hero_requests").select("id").eq("programme_id", draft.id).eq("status", "approved").limit(1);
      if (linked?.length) toast.warning("This programme has an approved homepage banner. Review its spotlight if the banner wording or airtime needs updating.");
    }
    setDraft(null);
    await load();
  };

  const remove = async (programme: Programme) => {
    if (!window.confirm(`Delete “${programme.program_title}” from the schedule?`)) return;
    const { data: linked, error: linkError } = await supabase.from("hero_requests").select("id").eq("programme_id", programme.id).limit(1);
    if (linkError) return toast.error(linkError.message);
    if (linked?.length) return toast.error("Remove this programme’s homepage spotlight request before deleting it. You can unpublish it instead.");
    const { error } = await supabase.from("cms_schedule").delete().eq("id", programme.id).eq("channel_id", channelId).select("id").single();
    if (error) return toast.error(error.message);
    toast.success("Programme deleted");
    if (draft?.id === programme.id) setDraft(null);
    await load();
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold flex items-center gap-2"><CalendarClock className="size-5 text-accent" /> Programme Schedule</h2>
          <p className="mt-1 text-sm text-muted-foreground">Create the programmes viewers see on this channel and in the Live Guide. Published current and upcoming programmes can be requested for a homepage spotlight.</p>
        </div>
        <Button onClick={() => setDraft(newDraft())} disabled={busy}><Plus className="size-4" /> New programme</Button>
      </div>

      {draft && (
        <form onSubmit={save} className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2" aria-label={draft.id ? "Edit programme" : "New programme"}>
          <label className="text-sm grid gap-1 sm:col-span-2">Programme title
            <Input autoFocus value={draft.title} maxLength={200} onChange={event => setDraft({ ...draft, title: event.target.value })} />
          </label>
          <label className="text-sm grid gap-1">Starts
            <Input type="datetime-local" value={draft.startsAt} onChange={event => setDraft({ ...draft, startsAt: event.target.value })} />
          </label>
          <label className="text-sm grid gap-1">Ends
            <Input type="datetime-local" value={draft.endsAt} onChange={event => setDraft({ ...draft, endsAt: event.target.value })} />
          </label>
          <label className="text-sm grid gap-1 sm:col-span-2">Category
            <Input value={draft.category} maxLength={100} placeholder="Movie Fest, Music, Talk…" onChange={event => setDraft({ ...draft, category: event.target.value })} />
          </label>
          <label className="text-sm grid gap-1 sm:col-span-2">Description
            <Textarea value={draft.description} maxLength={1000} onChange={event => setDraft({ ...draft, description: event.target.value })} />
          </label>
          <label className="flex items-center gap-3 text-sm sm:col-span-2">
            <input type="checkbox" className="size-4 accent-accent" checked={draft.published} onChange={event => setDraft({ ...draft, published: event.target.checked })} />
            Publish to the channel schedule and Live Guide
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}{draft.id ? "Save programme" : "Add programme"}</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setDraft(null)}>Cancel</Button>
          </div>
        </form>
      )}

      {loading ? <BrandLoader variant="section" label="Loading programme schedule" /> : loadError ? (
        <div className="rounded-xl border border-border p-6 text-center"><p className="text-sm text-muted-foreground">The schedule could not be loaded.</p><Button className="mt-3" variant="outline" onClick={() => void load()}>Try again</Button></div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center">
          <CalendarClock className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">No programmes scheduled yet.</p>
          <Button className="mt-4" variant="outline" onClick={() => setDraft(newDraft())}><Plus className="size-4" /> Add the first programme</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map(programme => (
            <article key={programme.id} className="flex flex-wrap items-start gap-3 rounded-xl border border-border bg-surface/50 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold break-words">{programme.program_title}</h3>
                  <span className={`rounded-full border px-2 py-0.5 text-xs ${programme.is_published ? "border-accent/40 text-accent" : "border-border text-muted-foreground"}`}>{programme.is_published ? "Published" : "Draft"}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{new Date(programme.starts_at).toLocaleString()} — {new Date(programme.ends_at).toLocaleString()}</p>
                {programme.category && <p className="mt-1 text-xs text-muted-foreground">{programme.category}</p>}
                {programme.description && <p className="mt-2 text-sm whitespace-pre-wrap break-words">{programme.description}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="icon" variant="ghost" aria-label={`Edit ${programme.program_title}`} onClick={() => edit(programme)}><Pencil className="size-4" /></Button>
                <Button size="icon" variant="ghost" aria-label={`Delete ${programme.program_title}`} onClick={() => void remove(programme)}><Trash2 className="size-4" /></Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Link to="/studio" search={previous => ({ ...previous, section: "spotlight" })} className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
        <Sparkles className="size-4" /> Request a homepage spotlight for a published programme
      </Link>
    </section>
  );
}
