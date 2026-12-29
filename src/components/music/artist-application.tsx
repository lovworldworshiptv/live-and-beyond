import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { applyAsArtist, beginIdentityUpload } from "@/lib/music.functions";
import { sendFile } from "@/lib/music-upload";
import { BrandLoader } from "@/components/brand-loader";
import { LoadFailed, StateMessage } from "@/components/page-parts";
import { Button } from "@/components/ui/button";

const input = "mt-2 min-h-11 w-full rounded-md bg-surface px-3 py-2 text-base md:text-sm";
const LINKS = [["website", "Website"], ["instagram", "Instagram"], ["youtube", "YouTube"], ["facebook", "Facebook"]] as const;

export function useArtistMembership() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["music", "membership", user?.id ?? null], meta: { persist: false }, enabled: !!user, queryFn: async () => {
    const [member, application, invites] = await Promise.all([
      supabase.from("music_artist_members").select("role, artist_id, music_artists(*)").eq("user_id", user!.id).maybeSingle(),
      supabase.from("music_artist_applications").select("status, rejection_reason, artist_name").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.rpc("music_my_invites"),
    ]);
    if (member.error || application.error || invites.error) throw new Error("membership");
    return { member: member.data, application: application.data, invites: invites.data };
  } });
}

export function ArtistApplication() {
  const { user, loading } = useAuth();
  const membership = useArtistMembership();
  const client = useQueryClient();
  const begin = useServerFn(beginIdentityUpload);
  const apply = useServerFn(applyAsArtist);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [links, setLinks] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const heading = <><h1 className="type-display">Become a LETT Music artist</h1><p className="mt-3 max-w-2xl text-secondary-foreground">For Loveworld Gospel Entertainers. Once approved, you can add your profile, upload songs and see how they do.</p></>;
  if (loading || (user && membership.isPending)) return <BrandLoader variant="section" label="Loading" />;
  if (!user) return <>{heading}<div className="mt-6"><Button asChild className="h-11"><Link to="/auth" search={{ redirect: "/music/join" }}>Sign in or create an account</Link></Button></div></>;
  if (membership.isError) return <LoadFailed what="Your application" />;
  const { member, application, invites } = membership.data!;
  if (member) return <StateMessage title={`You manage ${member.music_artists?.name ?? "an artist page"}`} action={<Button asChild className="h-11"><Link to="/music/artist-admin">Open artist dashboard</Link></Button>} />;
  const invited = <Invitations invites={invites} />;
  if (application?.status === "submitted") return <>{invited}<StateMessage role="status" title="Your application is being reviewed" description={`We'll notify you when a decision is made about ${application.artist_name}.`} /></>;
  async function submit() {
    if (!file) { toast.error("Add your proof of identity."); return; }
    const type = file.type;
    if (type !== "image/jpeg" && type !== "image/png" && type !== "image/webp" && type !== "application/pdf") { toast.error("Use a JPG, PNG, WebP or PDF."); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("The document can be up to 10 MB."); return; }
    setBusy(true);
    try {
      const { path, url } = await begin({ data: { type } });
      await sendFile(url, file, type, () => undefined);
      const result = await apply({ data: { artistName: name, message, socialLinks: Object.fromEntries(Object.entries(links).filter(([, v]) => v.trim())), identityPath: path } });
      if (result.ok) { toast.success("Application sent"); await client.invalidateQueries({ queryKey: ["music", "membership"] }); } else toast.error(result.message);
    } catch { toast.error("Your application was not sent. Check the details and try again."); }
    setBusy(false);
  }
  return (
    <>{invited}{heading}
      {application?.status === "rejected" && <p role="status" className="mt-5 max-w-2xl rounded-md bg-surface p-4 text-sm">Your last application was not approved. Reason: {application.rejection_reason}</p>}
      <form className="mt-7 grid max-w-2xl gap-5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <label className="text-sm font-medium">Artist name<input required maxLength={120} className={input} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="text-sm font-medium">Tell us about your music<textarea maxLength={1000} rows={4} className={input} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-1 text-sm font-medium">Where can we hear you?</legend>{LINKS.map(([k, label]) => <label key={k} className="text-sm text-secondary-foreground">{label}<input type="url" placeholder="https://" className={input} value={links[k] ?? ""} onChange={(e) => setLinks({ ...links, [k]: e.target.value })} /></label>)}</fieldset>
        <label className="text-sm font-medium">Proof of identity<input type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className={input} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><span className="mt-2 block text-xs font-normal text-muted-foreground">Only Lettflix admins can see it. It is deleted 30 days after a decision.</span></label>
        <Button className="h-12 sm:justify-self-start sm:px-8" disabled={busy}>{busy ? "Sending…" : "Send application"}</Button>
      </form>
    </>
  );
}

function Invitations({ invites }: { invites: { id: string; artist_name: string; role: string }[] }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  if (!invites.length) return null;
  const can: Record<string, string> = { admin: "manage everything, including the team", editor: "edit the profile and music", viewer: "see the numbers" };
  async function answer(id: string, accept: boolean) {
    setBusy(true);
    const { error } = await supabase.rpc("music_answer_invite", { _id: id, _accept: accept });
    if (error) toast.error(error.message); else toast.success(accept ? "You joined the team" : "Invitation declined");
    await client.invalidateQueries({ queryKey: ["music", "membership"] });
    setBusy(false);
  }
  return <section aria-label="Team invitations" className="mb-10 max-w-2xl space-y-3">{invites.map((i) => <div key={i.id} className="rounded-lg bg-surface p-5"><h2 className="type-section">Join the team for {i.artist_name}?</h2><p className="mt-1 text-sm text-secondary-foreground">You'll be able to {can[i.role]}.</p><div className="mt-4 flex flex-wrap gap-2"><Button className="h-11" disabled={busy} onClick={() => void answer(i.id, true)}>Accept</Button><Button variant="secondary" className="h-11" disabled={busy} onClick={() => void answer(i.id, false)}>Decline</Button></div></div>)}</section>;
}
