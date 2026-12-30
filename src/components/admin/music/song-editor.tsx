import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRY_OPTIONS, countryName } from "@/lib/country-codes";
import { LANGUAGES } from "@/lib/languages";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useSongFiles } from "./song-uploads";
import { area, attempt, changedFields, MusicImage, isLocked, proposeChange, useArtistMode, useCanPublish, CreditsPicker, Editor, field, Group, Labelled, saveCredits, type Album, type Artist, type Credit, type Track } from "./shared";

export type SongDraft = Track & { people: Credit[]; before: Credit[] };

export async function loadSong(track: Track): Promise<SongDraft> {
  const people = await supabase.from("music_track_artists").select("artist_id, role").eq("track_id", track.id).order("position");
  if (people.error) throw new Error("Couldn't open this song. Try again.");
  return { ...track, people: people.data, before: people.data };
}

export function SongEditor({ song, artists, albums, onClose, onChanged }: { song: SongDraft; artists: Artist[]; albums: Album[]; onClose: () => void; onChanged: () => void }) {
  const mode = useArtistMode();
  const canPublish = useCanPublish();
  const locked = isLocked(canPublish, song.status);
  const [d, setD] = useState(song);
  const [start, setStart] = useState("30");
  const [upload, setUpload] = useState<string | null>(null);
  const uploadFiles = useSongFiles();
  const set = (values: Partial<SongDraft>) => setD((now) => ({ ...now, ...values }));
  const text = (key: "genre" | "credits" | "copyright_line") => d[key]?.trim() || null;

  async function save() {
    if (upload) { toast.error("Wait for the song file to finish."); return false; }
    const title = d.title.trim();
    if (locked) {
      const proposed = changedFields({ ...song, artists: song.before }, { title, cover_url: d.cover_url || null, genre: text("genre"), language: d.language || null, credits: text("credits"), copyright_line: text("copyright_line"), release_date: d.release_date || null, kids_safe: d.kids_safe, suggested_free: d.suggested_free, artists: d.people.filter((c) => c.artist_id !== d.primary_artist_id) });
      if (!Object.keys(proposed).length) { toast.error("Nothing has changed."); return false; }
      const sent = await attempt(() => proposeChange(song.primary_artist_id, "track", d.id, proposed), "Change sent for approval");
      if (sent) onChanged();
      return sent;
    }
    const ok = await attempt(async () => {
      const saved = await supabase.from("music_tracks").update({
        title, primary_artist_id: d.primary_artist_id, album_id: d.album_id || null, disc_number: d.disc_number, track_number: d.track_number, cover_url: d.cover_url || null,
        genre: text("genre"), language: d.language || null, credits: text("credits"), copyright_line: text("copyright_line"), release_date: d.release_date || null,
        kids_safe: d.kids_safe, blocked_countries: d.blocked_countries, suggested_free: d.suggested_free,
        ...(!canPublish ? {} : { access: d.access, rights_confirmed_at: d.rights_confirmed_at, access_confirmed_at: d.access_confirmed_at, is_featured: d.is_featured, free_download: d.free_download }),
      }).eq("id", d.id);
      if (saved.error) return saved;
      const credits = await saveCredits("track", d.id, d.before, d.people.filter((c) => c.artist_id !== d.primary_artist_id));
      return credits;
    }, `${title} saved`);
    if (ok) onChanged();
    return ok;
  }
  async function replace(file: File) {
    try {
      await uploadFiles(d.id, file, Math.max(0, Number(start) || 0), (percent, step) => setUpload(`${step} · ${Math.round(percent)}%`));
      toast.success("Song file and preview saved");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed. Try again."); }
    setUpload(null);
    onChanged();
  }

  return (
    <Editor title="Edit song" description={locked ? "This song is already submitted or live. A LETT Music admin reviews your change before anything is updated." : "A song needs its file, preview, cover and confirmed rights before it can be published."} onClose={onClose} onSave={save}>
      <Labelled label="Title"><input required maxLength={200} className={field} value={d.title} onChange={(e) => set({ title: e.target.value })} /></Labelled>
      <Labelled label="Main artist"><select required disabled={!!mode || locked} className={field} value={d.primary_artist_id} onChange={(e) => set({ primary_artist_id: e.target.value, album_id: null })}>{artists.filter((a) => !a.deleted_at || a.id === d.primary_artist_id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Labelled>
      <Labelled label="Album"><select disabled={locked} className={field} value={d.album_id ?? ""} onChange={(e) => set({ album_id: e.target.value || null })}><option value="">No album</option>{albums.filter((a) => a.id === d.album_id || (!a.deleted_at && a.primary_artist_id === d.primary_artist_id)).map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></Labelled>
      <div className="grid grid-cols-2 gap-3"><Labelled label="Disc"><input type="number" min={1} required disabled={locked} className={field} value={d.disc_number} onChange={(e) => set({ disc_number: Number(e.target.value) })} /></Labelled><Labelled label="Track number"><input type="number" min={1} disabled={locked} className={field} value={d.track_number ?? ""} onChange={(e) => set({ track_number: e.target.value ? Number(e.target.value) : null })} /></Labelled></div>
      <div className="md:col-span-2"><Group label="Song cover (uses the album cover when empty)"><MusicImage label="Song cover" folder="music/covers" value={d.cover_url} onChange={(cover_url) => set({ cover_url })} /></Group></div>
      <Labelled label="Genre"><input className={field} value={d.genre ?? ""} onChange={(e) => set({ genre: e.target.value })} /></Labelled>
      <Labelled label="Language"><select className={field} value={d.language ?? ""} onChange={(e) => set({ language: e.target.value })}><option value="">Not set</option>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></Labelled>
      {canPublish && <Labelled label="Who can hear it"><select className={field} value={d.access} onChange={(e) => set({ access: e.target.value, access_confirmed_at: null })}><option value="premium">Premium: preview without a plan</option><option value="free">Free: full song when signed in</option></select></Labelled>}
      {canPublish && <label className="flex min-h-11 items-center justify-between gap-3 text-sm">Free download for signed-in listeners<Switch checked={d.free_download} onCheckedChange={(free_download) => set({ free_download })} /></label>}
      <Labelled label="Release date" hint="A future date keeps it hidden until then"><input type="date" className={field} value={d.release_date ?? ""} onChange={(e) => set({ release_date: e.target.value })} /></Labelled>
      <div className="md:col-span-2"><Group label="Other artists"><CreditsPicker artists={artists} exclude={d.primary_artist_id} value={d.people} onChange={(people) => set({ people })} /></Group></div>
      {!locked && <div className="md:col-span-2"><Group label="Replace song file">
        <div className="flex flex-wrap items-end gap-3"><div className="w-40"><Labelled label="Preview starts at (sec)"><input type="number" min={0} className={field} value={start} onChange={(e) => setStart(e.target.value)} /></Labelled></div>
          <input type="file" accept=".mp3,.m4a,.aac" aria-label="Replacement song file" disabled={!!upload} className="min-h-11 max-w-full text-sm file:mr-3 file:h-11 file:rounded-md file:border file:border-border file:bg-elevated file:px-3 file:text-foreground" onChange={(e) => { const file = e.target.files?.[0]; if (file) void replace(file); }} /></div>
        {upload && <p role="status" className="mt-2 text-xs text-muted-foreground">{upload}</p>}
      </Group></div>}
      <Labelled label="Credits"><input className={field} value={d.credits ?? ""} onChange={(e) => set({ credits: e.target.value })} /></Labelled>
      <Labelled label="Copyright line"><input className={field} value={d.copyright_line ?? ""} onChange={(e) => set({ copyright_line: e.target.value })} /></Labelled>
      {!locked && <div className="md:col-span-2"><Group label="Blocked countries">
        <select aria-label="Add blocked country" className={field} value="" onChange={(e) => { if (e.target.value) set({ blocked_countries: [...d.blocked_countries, e.target.value] }); }}><option value="">{d.blocked_countries.length ? "Block another country" : "None: available everywhere"}</option>{COUNTRY_OPTIONS.filter((c) => !d.blocked_countries.includes(c.code)).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
        {d.blocked_countries.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{d.blocked_countries.map((code) => <Button key={code} type="button" variant="outline" className="h-11 rounded-full" aria-label={`Unblock ${countryName(code)}`} onClick={() => set({ blocked_countries: d.blocked_countries.filter((c) => c !== code) })}>{countryName(code)} ×</Button>)}</div>}
      </Group></div>}
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">Safe for Kids<Switch checked={d.kids_safe} onCheckedChange={(kids_safe) => set({ kids_safe })} /></label>
      {mode ? <label className="flex min-h-11 items-center justify-between gap-3 text-sm">Suggest this as a free song<Switch checked={d.suggested_free} onCheckedChange={(suggested_free) => set({ suggested_free })} /></label> : canPublish && <label className="flex min-h-11 items-center justify-between gap-3 text-sm">Feature this song<Switch checked={d.is_featured} onCheckedChange={(is_featured) => set({ is_featured })} /></label>}
      {!mode && d.suggested_free && <p className="text-sm text-secondary-foreground md:col-span-2">The artist suggests making this song free.</p>}
      {canPublish && <label className="flex min-h-11 items-center gap-3 text-sm md:col-span-2"><Checkbox checked={!!d.access_confirmed_at} onCheckedChange={(on) => set({ access_confirmed_at: on === true ? new Date().toISOString() : null })} />{d.access === "free" ? "Free" : "Premium"} is confirmed for this song</label>}
      {canPublish && <label className="flex min-h-11 items-center gap-3 text-sm md:col-span-2"><Checkbox checked={!!d.rights_confirmed_at} onCheckedChange={(on) => set({ rights_confirmed_at: on === true ? new Date().toISOString() : null })} />Rights confirmed: Lettflix may stream this song</label>}
    </Editor>
  );
}
