import { pageHead } from "@/lib/music-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, AudioLines } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCmsTitles } from "@/lib/cms-catalog";
import { albumSongs, artistSongs, songsByIds, type MusicCatalog } from "@/lib/music-catalog";
import { musicHomeQuery, DEFAULT_MUSIC_HOME, musicHomeSections, musicPromoSlides, musicVideoSections, type MusicHome, type MusicRowKey } from "@/lib/music-home";
import { useFeature } from "@/lib/feature-flags";
import { StateMessage } from "@/components/page-parts";
import { TitleCard } from "@/components/title-card";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { AlbumTile, ArtistTile, PlaylistTile, PlayButtons, WithMusic } from "@/components/music/music-shell";
import { HomeShelf, HomeSongTile } from "@/components/music/home-shelves";

export const Route = createFileRoute("/music/")({
  head: () => pageHead("LETT Music — Gospel songs on Lettflix", "Stream songs from Loveworld Gospel Entertainers, included with Lettflix."),
  component: () => <WithMusic>{(catalog) => <MusicHomePage catalog={catalog} />}</WithMusic>,
});

function useRecentIds() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["music", "recent", user?.id ?? null], meta: { persist: false }, enabled: !!user, queryFn: async () => {
    const { data, error } = await supabase.from("music_plays").select("track_id").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return [...new Set(data.map((p) => p.track_id))];
  } }).data ?? [];
}

function Banner({ catalog, setting }: { catalog: MusicCatalog; setting: MusicHome["banner"] }) {
  if (setting.kind === "none") return null;
  const album = setting.kind === "album" ? catalog.albums.find((a) => a.id === setting.id) : undefined;
  const artist = setting.kind === "artist" ? catalog.artists.find((a) => a.id === setting.id) : setting.kind === "auto" ? catalog.artists.find((a) => a.is_featured) ?? catalog.artists[0] : undefined;
  const playlist = setting.kind === "playlist" ? catalog.playlists.find((p) => p.id === setting.id) : undefined;
  if (!album && !artist && !playlist) return null;
  const songs = album ? albumSongs(catalog, album.id) : artist ? artistSongs(catalog, artist.id) : songsByIds(catalog, playlist!.trackIds);
  const image = setting.image || album?.cover_url || artist?.banner_url || artist?.photo_url || playlist?.cover_url || null;
  const by = album?.artistIds.flatMap((id) => catalog.artists.find((a) => a.id === id)?.name ?? []).join(", ");
  const title = setting.title || album?.title || artist?.name || playlist?.title;
  return (
    <section aria-label={artist ? `Meet ${artist.name}` : "Featured"} className="relative isolate flex h-full min-h-[320px] items-center overflow-hidden rounded-xl bg-surface">
      {image && <img src={image} alt="" aria-hidden="true" fetchPriority="high" className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-50 blur-3xl" />}
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-8 sm:p-8">
        {image && <img src={image} alt="" width={208} height={208} fetchPriority="high" className={`size-40 object-cover sm:size-52 ${artist ? "rounded-full" : "rounded-md"}`} />}
        <div className="min-w-0"><h2 className="type-cinema break-words">{title}</h2><p className="mt-3 max-w-xl text-secondary-foreground">{setting.text || (album ? `${album.album_type === "ep" ? "EP" : album.album_type === "single" ? "Single" : "Album"} by ${by}` : artist ? "Featured artist" : playlist?.description)}</p>
          <div className="mt-5 flex flex-wrap items-center gap-2"><PlayButtons songs={songs} source={album ? "album" : artist ? "artist" : "playlist"} /><Button asChild variant="ghost" className="h-11">{album ? <Link to="/music/album/$slug" params={{ slug: album.slug }}>See the {album.album_type === "album" ? "album" : "release"}</Link> : artist ? <Link to="/music/artist/$slug" params={{ slug: artist.slug }}>Meet the artist</Link> : <Link to="/music/playlist/$id" params={{ id: playlist!.id }}>See the playlist</Link>}</Button></div></div>
      </div>
    </section>
  );
}

function ComingSoonCard() {
  return <section aria-label="LETT Music coming soon" className="music-coming-soon relative isolate flex h-full min-h-[320px] items-center overflow-hidden rounded-xl p-6 sm:p-8">
    <div aria-hidden="true" className="music-promo-art"><div className="music-promo-record"><span><AudioLines className="size-12" /></span></div><div className="music-promo-beats">{[35, 65, 45, 90, 55, 75, 40, 100, 60].map((height, i) => <i key={i} style={{ height: `${height}%` }} />)}</div></div>
    <div className="relative z-10 max-w-lg"><p className="music-promo-tag inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold"><AudioLines className="size-4" />A new rhythm is coming</p><h2 className="music-promo-title mt-5 font-display text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">LETT Music<span className="mt-3 block text-3xl sm:text-5xl">Coming soon.</span></h2><p className="mt-5 max-w-xs text-base leading-relaxed sm:max-w-sm">Your sound. Your favourites. Loveworld Gospel entertainment, all in one place.</p><Button asChild className="mt-6 h-11 rounded-full px-5"><Link to="/music/join">Become a LETT Music artist<ArrowRight className="size-4" /></Link></Button></div>
  </section>;
}

function PromoBanner({ catalog, setting }: { catalog: MusicCatalog; setting: MusicHome["banner"] }) {
  const live = useFeature("music");
  const slides = musicPromoSlides(catalog, setting, live);
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (!api) return;
    const select = () => setCurrent(api.selectedScrollSnap());
    select(); api.on("select", select); api.on("reInit", select);
    return () => { api.off("select", select); api.off("reInit", select); };
  }, [api]);
  if (!slides.length) return null;
  return <Carousel aria-label="Music highlights" opts={{ loop: true, align: "start" }} setApi={setApi}>
    <h1 className="sr-only">LETT Music</h1>
    <CarouselContent className="items-stretch">{slides.map((slide, index) => <CarouselItem key={slide.key} aria-label={`${index + 1} of ${slides.length}`} aria-hidden={index !== current} inert={index !== current}>{slide.promo ? <ComingSoonCard /> : <Banner catalog={catalog} setting={slide.banner} />}</CarouselItem>)}</CarouselContent>
    {slides.length > 1 && <div className="mt-3 flex min-h-11 items-center justify-between gap-3"><div role="group" aria-label="Choose music highlight" className="flex flex-wrap gap-1">{slides.map((slide, index) => <button key={slide.key} type="button" aria-label={slide.promo ? "Show LETT Music coming soon" : `Show highlight ${index + 1}`} aria-current={index === current ? "true" : undefined} className="group flex size-11 items-center justify-center rounded-full hover:bg-surface" onClick={() => api?.scrollTo(index, true)}><span className={`h-1.5 rounded-full transition-all motion-reduce:transition-none ${index === current ? "w-6 bg-foreground" : "w-1.5 bg-muted-foreground"}`} /></button>)}</div><div className="flex items-center gap-1"><span className="mr-2 text-xs tabular-nums text-muted-foreground">{current + 1} / {slides.length}</span><Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label="Previous music highlight" onClick={() => api?.scrollPrev(true)}><ArrowLeft className="size-5" /></Button><Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label="Next music highlight" onClick={() => api?.scrollNext(true)}><ArrowRight className="size-5" /></Button></div></div>}
  </Carousel>;
}

function MusicHomePage({ catalog }: { catalog: MusicCatalog }) {
  const home = useQuery(musicHomeQuery).data ?? DEFAULT_MUSIC_HOME;
  const { user } = useAuth();
  const recentIds = useRecentIds();
  const cms = useCmsTitles();
  const data = musicHomeSections(catalog, recentIds, new Date().toISOString().slice(0, 10), user?.id ?? "");
  const video = musicVideoSections(cms.titles);
  const songs = (key: "recent" | "popular" | "releases" | "daily", title: string, description: string, empty: string) => <HomeShelf title={title} description={description} {...(!data[key].length ? { empty } : {})}>{data[key].map((song, index) => <HomeSongTile key={song.id} song={song} songs={data[key]} index={index} ranked={key === "popular"} />)}</HomeShelf>;
  const videos = (key: "videos" | "performances", title: string, description: string) => <HomeShelf title={title} description={description} landscape {...(!video[key].length ? { empty: cms.loading ? "Loading videos…" : cms.error ? "Videos couldn't load. Reload to try again." : "Published videos will appear here when available." } : {})}>{video[key].map((t) => <TitleCard key={t.id} t={t} shape="landscape" />)}</HomeShelf>;
  const rows: Record<MusicRowKey, ReactNode> = {
    downloads: <HomeShelf title="Available for free downloads" description="Songs approved for you to keep." empty="No songs are available for file download yet. You can still stream published songs below." />,
    popular: songs("popular", "Trending songs", "Most played on LETT Music.", "Trending songs will appear as listeners play music."),
    artists: <HomeShelf title="Featured artists" description="Meet the voices of Loveworld Gospel entertainment." {...(!data.artists.length ? { empty: "Published artists will appear here." } : {})}>{data.artists.map((a) => <ArtistTile key={a.id} artist={a} />)}</HomeShelf>,
    recent: songs("recent", "Recently played", "Pick up where you left off.", user ? "Play a song to start your listening history." : "Sign in and play a song to start your listening history."),
    playlists: <HomeShelf title="Playlists for you" description={recentIds.length ? "Collections selected around your listening." : "Explore collections from LETT Music."} {...(!data.playlists.length ? { empty: "Published playlists and your own collections will appear here." } : {})}>{data.playlists.map((p) => <PlaylistTile key={p.id} playlist={p} catalog={catalog} />)}</HomeShelf>,
    releases: songs("releases", "New releases", "The latest songs, including new singles.", "New songs will appear here when published."),
    albums: <HomeShelf title="Featured albums" description="Releases selected by LETT Music." {...(!data.albums.length ? { empty: "Featured, published albums will appear here." } : {})}>{data.albums.map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</HomeShelf>,
    videos: videos("videos", "Music videos", "Watch the music come to life."),
    forYou: songs("daily", "Daily Discover", recentIds.length ? "A daily selection, favouring songs you haven't heard." : "A fresh way into the catalogue, selected each day.", "Your daily selection will appear when songs are published."),
    performances: videos("performances", "Live performances", "Concerts and performances, ready to watch."),
  };
  return <>
    <PromoBanner catalog={catalog} setting={home.banner} />
    {!catalog.songs.length && <StateMessage title="Songs are on the way" description="LETT Music has no published songs yet. Explore the shelves below." />}
    {home.rows.filter((r) => r.on).map((r) => <div key={r.key}>{rows[r.key]}</div>)}
    <p className="mt-14 text-sm text-secondary-foreground">Are you a Loveworld Gospel Entertainer? <Link to="/music/join" className="inline-flex min-h-11 items-center text-link underline underline-offset-4">Become a LETT Music artist</Link></p>
  </>;
}
