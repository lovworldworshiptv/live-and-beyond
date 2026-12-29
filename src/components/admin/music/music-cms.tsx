import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { EyeOff } from "lucide-react";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFeature } from "@/lib/feature-flags";
import { albumsQuery, artistsQuery } from "./shared";
import { ArtistsPanel } from "./artists-panel";
import { AlbumsPanel } from "./albums-panel";
import { SongsPanel } from "./songs-panel";
import { PlaylistsPanel } from "./playlists-panel";
import { ApprovalsPanel, approvalsCount, approvalsQuery } from "./approvals-panel";
import { HomePanel } from "./home-panel";
import { LaunchPanel } from "./launch-panel";
import { InsightsPanel, RoyaltiesPanel } from "./insights-panel";

export function MusicCms() {
  const [tab, setTab] = useState<string | null>(null);
  const artists = useQuery(artistsQuery);
  const albums = useQuery(albumsQuery);
  const waiting = approvalsCount(useQuery(approvalsQuery).data);
  const live = useFeature("music");
  if (artists.isPending || albums.isPending) return <BrandLoader variant="section" label="Loading LETT Music" />;
  if (artists.isError || albums.isError) return <div className="rounded-xl border border-border p-8 text-center"><p>LETT Music could not be loaded.</p><Button className="mt-4 h-11" onClick={() => { void artists.refetch(); void albums.refetch(); }}>Try again</Button></div>;
  const shared = { artists: artists.data, albums: albums.data };
  return (
    <div className="space-y-5">
      <div><h2 className="text-lg font-semibold">LETT Music</h2><p className="text-sm text-muted-foreground">Artists, releases, songs and Lettflix playlists.</p></div>
      {!live && <p className="flex items-start gap-2 rounded-lg border border-border bg-elevated/40 px-4 py-3 text-sm"><EyeOff className="mt-0.5 size-4 shrink-0" />LETT Music is hidden. Publishing here prepares music for launch, but only admins can see or play it.</p>}
      <Tabs value={tab ?? (waiting ? "approvals" : "artists")} onValueChange={setTab}>
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start">
          {["Approvals", "Artists", "Albums", "Songs", "Playlists", "Home", "Insights", "Royalties", "Launch"].map((name) => <TabsTrigger key={name} value={name.toLowerCase()} className="min-h-11 px-3">{name}{name === "Approvals" && waiting > 0 && ` (${waiting})`}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="approvals"><ApprovalsPanel artists={artists.data} /></TabsContent>
        <TabsContent value="artists"><ArtistsPanel {...shared} /></TabsContent>
        <TabsContent value="albums"><AlbumsPanel {...shared} /></TabsContent>
        {/* Kept mounted so switching tabs never cancels an upload in progress. */}
        <TabsContent value="songs" forceMount className="data-[state=inactive]:hidden"><SongsPanel {...shared} /></TabsContent>
        <TabsContent value="playlists"><PlaylistsPanel /></TabsContent>
        <TabsContent value="home"><HomePanel {...shared} /></TabsContent>
        <TabsContent value="insights"><InsightsPanel artists={artists.data} /></TabsContent>
        <TabsContent value="royalties"><RoyaltiesPanel artists={artists.data} /></TabsContent>
        <TabsContent value="launch"><LaunchPanel artists={artists.data} /></TabsContent>
      </Tabs>
    </div>
  );
}
