import { pageHead } from "@/lib/music-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, AudioLines } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { albumSongs, artistSongs, songsByIds, type MusicCatalog } from "@/lib/music-catalog";
import { musicHomeQuery, DEFAULT_MUSIC_HOME, MUSIC_ROWS, musicPromoSlides, rowPath, slideArtist, type MusicSlide } from "@/lib/music-home";
import { useFeature } from "@/lib/feature-flags";
import { personName, useAccountProfile } from "@/lib/account-profile";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { NotificationLink } from "@/components/notification-link";
import { StateMessage } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { PlayButtons, WithMusic } from "@/components/music/music-shell";
import { HomeShelf } from "@/components/music/home-shelves";
import { useMusicSections } from "@/components/music/music-sections";

export const Route = createFileRoute("/music/")({
  head: () => pageHead("LETT Music — Gospel songs on Lettflix", "Stream songs from Loveworld Gospel Entertainers, included with Lettflix."),
  component: () => <WithMusic>{(catalog) => <MusicHomePage catalog={catalog} />}</WithMusic>,
});

/** The same friendly greeting as Loveworld Music Karaoke+. */
function Welcome() {
  const { user, loading: signingIn } = useAuth();
  const { active } = useViewerProfiles();
  const { profile, loading } = useAccountProfile();
  const ready = !signingIn && (!user || !loading);
  return <header className="mb-5 min-h-[4.25rem]">{ready && <><p className="text-base font-semibold text-live-bright">{user ? "Welcome Esteemed" : "Welcome to"}</p><h1 className="type-display truncate pb-1">{user ? personName(active?.name, profile?.display_name, user) : "LETT Music"}</h1></>}</header>;
}

function Banner({ catalog, slide }: { catalog: MusicCatalog; slide: MusicSlide }) {
  const album = slide.kind === "album" ? catalog.albums.find((a) => a.id === slide.ref) : undefined;
  const artist = slide.kind === "artist" ? slideArtist(catalog.artists, slide.ref) : undefined;
  const playlist = slide.kind === "playlist" ? catalog.playlists.find((p) => p.id === slide.ref) : undefined;
  const songs = album ? albumSongs(catalog, album.id) : artist ? artistSongs(catalog, artist.id) : playlist ? songsByIds(catalog, playlist.trackIds) : [];
  const image = slide.image || album?.cover_url || artist?.banner_url || artist?.photo_url || playlist?.cover_url || null;
  const by = album?.artistIds.flatMap((id) => catalog.artists.find((a) => a.id === id)?.name ?? []).join(", ");
  const title = slide.title || album?.title || artist?.name || playlist?.title;
  const text = slide.text || (album ? `${album.album_type === "ep" ? "EP" : album.album_type === "single" ? "Single" : "Album"} by ${by}` : artist ? "Featured artist" : playlist?.description);
  const custom = slide.kind === "custom";
  return (
    <section aria-label={artist ? `Meet ${artist.name}` : title || "Featured"} className="relative isolate flex h-full min-h-[320px] items-center overflow-hidden rounded-xl bg-surface">
      {image && <img src={image} alt="" aria-hidden="true" fetchPriority="high" className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-50 blur-3xl" />}
      <div className={`flex w-full flex-col gap-5 p-5 sm:items-center sm:gap-8 sm:p-8 ${custom && image ? "sm:flex-row-reverse sm:justify-between" : "sm:flex-row"}`}>
        {image && <img src={image} alt="" width={custom ? 480 : 208} height={custom ? 270 : 208} fetchPriority="high" className={custom ? "max-h-72 w-full rounded-md object-contain sm:w-1/2" : `size-40 object-cover sm:size-52 ${artist ? "rounded-full" : "rounded-md"}`} />}
        <div className="min-w-0">{title && <h2 className="type-cinema break-words">{title}</h2>}{text && <p className="mt-3 max-w-xl text-secondary-foreground">{text}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-2">{!custom && <PlayButtons songs={songs} source={album ? "album" : artist ? "artist" : "playlist"} />}
            {custom ? slide.button && slide.link && <Button asChild className="h-11 rounded-full px-5"><NotificationLink href={slide.link}>{slide.button}</NotificationLink></Button>
              : <Button asChild variant="ghost" className="h-11">{album ? <Link to="/music/album/$slug" params={{ slug: album.slug }}>See the {album.album_type === "album" ? "album" : "release"}</Link> : artist ? <Link to="/music/artist/$slug" params={{ slug: artist.slug }}>Meet the artist</Link> : <Link to="/music/playlist/$id" params={{ id: playlist!.id }}>See the playlist</Link>}</Button>}</div></div>
      </div>
    </section>
  );
}

function ComingSoonCard({ slide }: { slide: MusicSlide }) {
  return <section aria-label="LETT Music coming soon" className="music-coming-soon relative isolate flex h-full min-h-[320px] items-center overflow-hidden rounded-xl p-6 sm:p-8">
    <div aria-hidden="true" className="music-promo-art"><div className="music-promo-record"><span><AudioLines className="size-12" /></span></div><div className="music-promo-beats">{[35, 65, 45, 90, 55, 75, 40, 100, 60].map((height, i) => <i key={i} style={{ height: `${height}%` }} />)}</div></div>
    <div className="relative z-10 max-w-lg"><p className="music-promo-tag inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold"><AudioLines className="size-4" />A new rhythm is coming</p><h2 className="music-promo-title mt-5 font-display text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">{slide.title || "LETT Music"}<span className="mt-3 block text-3xl sm:text-5xl">Coming soon.</span></h2><p className="mt-5 max-w-xs text-base leading-relaxed sm:max-w-sm">{slide.text || "Your sound. Your favourites. Loveworld Gospel entertainment, all in one place."}</p><Button asChild className="mt-6 h-11 rounded-full px-5"><Link to="/music/join">Become a LETT Music artist<ArrowRight className="size-4" /></Link></Button></div>
  </section>;
}

function PromoBanner({ catalog, saved }: { catalog: MusicCatalog; saved: MusicSlide[] }) {
  const live = useFeature("music");
  const slides = musicPromoSlides(catalog, saved, live);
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
    <CarouselContent className="ml-0 items-stretch">{slides.map((slide, index) => <CarouselItem key={slide.id} className="pl-0" aria-label={`${index + 1} of ${slides.length}`} aria-hidden={index !== current} inert={index !== current}>{slide.kind === "soon" ? <ComingSoonCard slide={slide} /> : <Banner catalog={catalog} slide={slide} />}</CarouselItem>)}</CarouselContent>
    {slides.length > 1 && <div className="mt-2 flex justify-end gap-1"><Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label="Previous music highlight" onClick={() => api?.scrollPrev(true)}><ArrowLeft className="size-5" /></Button><Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label="Next music highlight" onClick={() => api?.scrollNext(true)}><ArrowRight className="size-5" /></Button></div>}
  </Carousel>;
}

function MusicHomePage({ catalog }: { catalog: MusicCatalog }) {
  const home = useQuery(musicHomeQuery).data ?? DEFAULT_MUSIC_HOME;
  const sections = useMusicSections(catalog);
  return <>
    <Welcome />
    <PromoBanner catalog={catalog} saved={home.slides} />
    {!catalog.songs.length && <StateMessage title="Songs are on the way" description="LETT Music has no published songs yet. Explore the shelves below." />}
    {home.rows.filter((r) => r.on).map(({ key }) => { const { description, empty, tiles, landscape = false } = sections[key]; return <HomeShelf key={key} title={MUSIC_ROWS.find(([k]) => k === key)![1]} to={rowPath(key)} description={description} empty={empty} tiles={tiles} landscape={landscape} />; })}
    <p className="mt-14 text-sm text-secondary-foreground">Are you a Loveworld Gospel Entertainer? <Link to="/music/join" className="inline-flex min-h-11 items-center text-link underline underline-offset-4">Become a LETT Music artist</Link></p>
  </>;
}
