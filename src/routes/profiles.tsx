import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Pencil, Trash2, Check, ArrowLeft, X } from "lucide-react";
import logoHorizontal from "@/assets/lettflix-horizontal.png.asset.json";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth } from "@/hooks/use-auth";
import { useAccountProfile } from "@/lib/account-profile";
import { MAX_PROFILES, useViewerProfiles, type ViewerProfile } from "@/lib/viewer-profiles";

export const Route = createFileRoute("/profiles")({
  head: () => ({
    meta: [
      { title: "Who's watching? — Lettflix" },
      { name: "description", content: "Choose who's watching on this device, or add a profile for someone in your home." },
      { property: "og:title", content: "Who's watching? — Lettflix" },
      { property: "og:description", content: "Pick a viewing profile on Lettflix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilesPage,
});

function ProfileAvatar({ profile, className }: { profile: ViewerProfile; className: string }) {
  return <div className={`${className} grid place-items-center text-5xl font-bold text-primary-foreground`} style={{ background: profile.color }}>
    {profile.kids ? <span className="text-2xl sm:text-3xl font-black drop-shadow">Kids</span> : profile.name.charAt(0).toUpperCase()}
  </div>;
}

function ProfilesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile: account, avatarSrc } = useAccountProfile();
  const { profiles, active, select, add, rename, remove } = useViewerProfiles();
  const [manage, setManage] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [kids, setKids] = useState(false);
  const owner = account?.display_name || user?.email?.split("@")[0] || "You";
  const atLimit = profiles.length >= MAX_PROFILES;

  const pick = (id: string | null) => {
    if (manage) return;
    select(id);
    navigate({ to: "/" });
  };

  const tile = "size-28 sm:size-36 rounded-lg overflow-hidden transition ring-offset-4 ring-offset-background group-hover:ring-2 group-hover:ring-foreground group-focus-visible:ring-2 group-focus-visible:ring-foreground";

  return (
    <div className="min-h-screen text-foreground" style={{ background: "radial-gradient(120% 80% at 50% 0%, color-mix(in oklab, var(--primary) 45%, var(--background)) 0%, var(--background) 70%)" }}>
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-12">
        <Link to="/" aria-label="Lettflix home"><img src={logoHorizontal.url} alt="Lettflix" className="h-8 w-auto" /></Link>
        <Link to="/" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-border bg-background/60 px-4 text-sm font-semibold hover:bg-elevated"><ArrowLeft className="size-4" />Back to browsing</Link>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10 text-center sm:px-6 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{active ? `${active.name} is currently watching` : `${owner} is currently watching`}</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">{manage ? "Manage profiles" : "Who's watching?"}</h1>
        <p className="mx-auto mt-3 max-w-lg text-sm text-muted-foreground">Each profile keeps its own recommendations, likes, list and viewing progress on this device.</p>
        <ul className="mt-10 flex flex-wrap justify-center gap-6 sm:gap-8">
          <li>
            <button type="button" onClick={() => pick(null)} className="group grid justify-items-center gap-3 focus:outline-none" aria-label={`Watch as ${owner}`}>
              <div className={tile}><UserAvatar src={avatarSrc} name={owner} className="size-full rounded-none text-5xl" /></div>
              <span className="text-muted-foreground group-hover:text-foreground">{owner}</span>
              {!active && <span className="-mt-2 text-xs font-semibold text-accent">Current profile</span>}
            </button>
          </li>
          {profiles.map((profile) => (
            <li key={profile.id} className="relative">
              <button type="button" onClick={() => pick(profile.id)} className="group grid justify-items-center gap-3 focus:outline-none" aria-label={`Watch as ${profile.name}`}>
                <ProfileAvatar profile={profile} className={tile} />
                <span className="text-muted-foreground group-hover:text-foreground">{profile.name}</span>
                {active?.id === profile.id && <span className="-mt-2 text-xs font-semibold text-accent">Current profile</span>}
              </button>
              {manage && <div className="mt-2 grid justify-items-center gap-2">
                <input aria-label={`Rename ${profile.name}`} defaultValue={profile.name} maxLength={24} onBlur={(event) => rename(profile.id, event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} className="w-32 rounded border border-border bg-elevated px-2 py-2 text-center text-sm" />
                <button type="button" aria-label={`Delete ${profile.name}`} onClick={() => remove(profile.id)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" />Delete</button>
              </div>}
            </li>
          ))}
          {!atLimit && !manage && (
            <li>
              <button type="button" onClick={() => setAdding(true)} className="group grid justify-items-center gap-3 focus:outline-none">
                <div className={`${tile} grid place-items-center bg-foreground/10`}><Plus className="size-12 text-muted-foreground group-hover:text-foreground" /></div>
                <span className="text-muted-foreground group-hover:text-foreground">Add profile</span>
              </button>
            </li>
          )}
        </ul>
        <p className="mt-6 text-xs text-muted-foreground">{profiles.length} of {MAX_PROFILES} additional profiles created{atLimit ? " · Delete a profile to add another." : "."}</p>

        {adding && !atLimit && (
          <form className="relative mx-auto mt-8 grid max-w-sm gap-4 rounded-2xl border border-border bg-elevated/90 p-5 text-left shadow-[var(--shadow-card)]" onSubmit={(event) => {
            event.preventDefault();
            const created = add(name, kids);
            if (created) { select(created.id); setName(""); setKids(false); setAdding(false); navigate({ to: "/" }); }
          }}>
            <button type="button" aria-label="Close add profile" onClick={() => setAdding(false)} className="absolute right-3 top-3 grid size-9 place-items-center rounded-full hover:bg-background"><X className="size-4" /></button>
            <div className="pr-8"><h2 className="text-lg font-semibold">Create a profile</h2><p className="mt-1 text-xs text-muted-foreground">Start with a fresh list and viewing history.</p></div>
            <label className="text-sm font-medium" htmlFor="pname">Profile name</label>
            <input id="pname" autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={24} required className="h-11 rounded-md border border-border bg-background px-3" />
            <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={kids} onChange={(event) => setKids(event.target.checked)} className="size-4" /><span><span className="block font-medium">Kids profile</span><span className="text-xs text-muted-foreground">Only Kids or Children categorized content</span></span></label>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setAdding(false)} className="h-11 rounded-md border border-border px-4">Cancel</button><button disabled={!name.trim()} className="h-11 rounded-md bg-foreground px-4 font-semibold text-background disabled:opacity-40">Create & watch</button></div>
          </form>
        )}

        <button type="button" onClick={() => { setManage((current) => !current); setAdding(false); }} className="mt-8 inline-flex h-11 items-center gap-2 rounded-full border border-foreground/40 bg-background/60 px-5 font-semibold hover:border-foreground">
          {manage ? <><Check className="size-4" />Done</> : <><Pencil className="size-4" />Manage profiles</>}
        </button>
        <p className="mt-4 text-xs text-muted-foreground">Profiles and viewing activity are saved on this device.</p>
      </main>
    </div>
  );
}
