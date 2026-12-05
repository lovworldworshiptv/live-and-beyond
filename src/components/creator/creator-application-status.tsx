import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Clock, ShieldOff, Sparkles, XCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { BrandLoader } from "@/components/brand-loader";
import { validateCreatorApplication } from "@/lib/creator-application";
import { CreatorApplicationFields, useCreatorApplicationDraft } from "./creator-application-form";

type App = { id: string; status: string; channel_name: string | null; category: string | null; description: string | null; rejection_reason: string | null; created_at: string };

/** Shown in Creator Studio to signed-in accounts without creator access: apply, track or re-apply. */
export function CreatorApplicationStatus() {
  const { user, refreshRoles } = useAuth();
  const [app, setApp] = useState<App | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useCreatorApplicationDraft();

  async function load() {
    if (!user) return;
    setLoading(true); setFailed(false);
    const { data, error } = await supabase.from("creator_applications")
      .select("id, status, channel_name, category, description, rejection_reason, created_at")
      .eq("user_id", user.id).maybeSingle();
    if (error) setFailed(true);
    setApp((data as App | null) ?? null);
    if (data?.status === "approved") await refreshRoles();
    setLoading(false);
  }
  useEffect(() => { void load(); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const problem = validateCreatorApplication(draft);
    if (problem) return void toast.error(problem);
    setBusy(true);
    const details = { channel_name: draft.channel_name.trim(), category: draft.category, description: draft.description.trim() };
    const { error } = app
      ? await supabase.from("creator_applications").update({ ...details, status: "pending" }).eq("id", app.id)
      : await supabase.from("creator_applications").insert({ ...details, user_id: user.id });
    setBusy(false);
    if (error) return void toast.error("Your application could not be sent. Try again.");
    toast.success("Application sent for review");
    setEditing(false);
    void load();
  }

  if (loading) return <BrandLoader variant="section" label="Checking your creator status" />;
  if (failed) return <Shell icon={ShieldOff} title="Your creator status could not be loaded"><Button className="mt-6" onClick={() => void load()}>Try again</Button></Shell>;

  const showForm = !app || editing;
  if (showForm) {
    return (
      <Shell icon={Sparkles} title={app ? "Update your application" : "Apply to become a creator"}
        text="Tell us about the channel you want to run. An admin reviews every application; you can keep watching while you wait.">
        <form onSubmit={submit} className="mt-6 text-left space-y-5">
          <CreatorApplicationFields value={draft} onChange={setDraft} />
          <div className="grid gap-2 sm:grid-cols-2">
            {app && <Button type="button" variant="outline" className="h-11" onClick={() => setEditing(false)}>Cancel</Button>}
            <Button type="submit" disabled={busy} className={`h-11 ${app ? "" : "sm:col-span-2"}`}>{busy && <Loader2 className="animate-spin" />}{app ? "Re-apply" : "Send application"}</Button>
          </div>
        </form>
      </Shell>
    );
  }

  if (app?.status === "rejected") {
    return (
      <Shell icon={XCircle} title="Your application wasn't approved" text={app.rejection_reason ? `Reason from the review team: ${app.rejection_reason}` : "The review team didn't leave a reason. You can update your details and apply again."}>
        <Summary app={app} />
        <Button className="mt-6 h-11" onClick={() => { setDraft({ channel_name: app.channel_name ?? "", category: app.category ?? "", description: app.description ?? "" }); setEditing(true); }}>Update and re-apply</Button>
      </Shell>
    );
  }

  if (app?.status === "approved") {
    return <Shell icon={Sparkles} title="You're approved" text="Your creator access is being switched on."><Button className="mt-6" onClick={() => window.location.reload()}>Open Creator Studio</Button></Shell>;
  }

  return (
    <Shell icon={Clock} title="Your application is under review" text={`Sent on ${new Date(app!.created_at).toLocaleDateString()}. You'll get a notification as soon as an admin decides.`}>
      <Summary app={app!} />
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <Button variant="outline" className="h-11" onClick={() => { setDraft({ channel_name: app!.channel_name ?? "", category: app!.category ?? "", description: app!.description ?? "" }); setEditing(true); }}>Edit details</Button>
        <Button asChild className="h-11"><Link to="/">Keep watching</Link></Button>
      </div>
    </Shell>
  );
}

function Shell({ icon: Icon, title, text, children }: { icon: typeof Clock; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="w-full max-w-lg text-center py-16">
      <Icon className="size-12 text-primary mx-auto mb-4" aria-hidden="true" />
      <h1 className="text-2xl font-bold">{title}</h1>
      {text && <p className="text-sm text-[color:var(--muted-foreground)] mt-2">{text}</p>}
      {children}
    </div>
  );
}

function Summary({ app }: { app: App }) {
  return (
    <dl className="mt-6 text-left text-sm rounded-xl border border-border bg-surface p-4 space-y-3">
      <div><dt className="text-xs text-[color:var(--muted-foreground)]">Channel</dt><dd className="font-medium break-words">{app.channel_name ?? "Not provided"}</dd></div>
      <div><dt className="text-xs text-[color:var(--muted-foreground)]">Category</dt><dd>{app.category ?? "Not provided"}</dd></div>
      {app.description && <div><dt className="text-xs text-[color:var(--muted-foreground)]">About</dt><dd className="break-words">{app.description}</dd></div>}
    </dl>
  );
}
