import { useEffect, useRef, useState } from "react";
import { Play, Volume2, VolumeX, Mic, ExternalLink } from "lucide-react";
import { useHlsAttach } from "@/hooks/use-hls";
import { Button } from "@/components/ui/button";
import { useProgress, useSettings } from "@/lib/personal";
import { QualityMenu } from "@/components/quality-menu";
import { usePlayerFullscreen } from "@/components/player-fullscreen";
import { MovieArtwork } from "./movie-artwork";
import { recordPlaybackEvent } from "@/lib/analytics";
import { createWatchMeter } from "@/lib/watch-meter";
import { createOnDemandStartTracker } from "@/lib/on-demand-start";
import { resolveVideoSource } from "@/lib/video-source";
import { pauseAllMedia, pauseOtherMedia, registerMediaElement } from "@/lib/media-playback";
import { YoutubePlayer } from "./youtube-player";
import { PremiumGate, usePremiumSource } from "./billing/premium-gate";
import { NextOnDemand, type NextOnDemandTitle } from "./next-on-demand";

type Props = {
  src?: string | null;
  titleId?: string;
  analyticsTitleId?: string;
  analyticsChannelId?: string | null;
  poster?: string | null;
  posterFallback?: string | null;
  kind?: "video" | "audio";
  autoPlay?: boolean;
  className?: string;
  posterOverlayLabel?: string;
  ariaPlayLabel?: string;
  nextTitle?: NextOnDemandTitle;
  onNext?: () => void;
  startFromBeginning?: boolean;
};

/** Free videos play as before. A Premium one opens only once our server has checked the viewer's plan. */
export function StreamPlayer(props: Props) {
  const premium = usePremiumSource(props.src);
  if (premium.state === "open") return <OpenStreamPlayer {...props} src={premium.src} />;
  const { kind = "video", poster, posterFallback, className } = props;
  return (
    <div data-video-player={kind === "video" || undefined} className={`relative overflow-hidden rounded-lg border border-border bg-background ${className ?? "aspect-video"}`}>
      {poster && <MovieArtwork src={poster} fallbackSrc={posterFallback} alt="" className="absolute inset-0 size-full object-cover opacity-60" />}
      {premium.state === "locked" ? <PremiumGate what={kind === "audio" ? "podcast" : "video"} />
        : <div role="status" className="absolute inset-0 grid place-items-center bg-background/70 text-center">{premium.state === "loading" ? "Checking your plan…" : <div><p>This didn't open. Check your connection.</p><Button className="mt-3 h-11" onClick={premium.retry}>Try again</Button></div>}</div>}
    </div>
  );
}

function OpenStreamPlayer({
  src,
  titleId,
  analyticsTitleId,
  analyticsChannelId,
  poster,
  posterFallback,
  kind = "video",
  autoPlay = false,
  className,
  posterOverlayLabel,
  ariaPlayLabel = "Play",
  nextTitle,
  onNext,
  startFromBeginning = false,
}: Props) {
  const [ended, setEnded] = useState(false);
  const endedOnce = useRef(false);
  const { items: progressItems, setProgress } = useProgress();
  // Exact resume point captured once per title; finished titles restart from the beginning.
  const resume = useRef<{ sec?: number; pct?: number } | null>(null);
  const captureResume = () => {
    if (startFromBeginning) { resume.current = {}; return; }
    const entry = titleId ? progressItems.find((i) => i.titleId === titleId) : undefined;
    resume.current = entry && entry.positionPct > 0 && entry.positionPct < 95 ? { sec: entry.positionSec, pct: entry.positionPct } : {};
  };
  const resumeMedia = () => {
    const media = mediaRef.current; const r = resume.current;
    if (!media || !r || (!r.sec && !r.pct)) return;
    const target = r.sec ?? (Number.isFinite(media.duration) ? (r.pct! / 100) * media.duration : 0);
    if (target > 0) media.currentTime = target;
    resume.current = {};
  };
  const source = resolveVideoSource(src);
  const lastProgress = useRef(0);
  const saveProgress = () => {
    const media = mediaRef.current;
    if (!titleId || !media || !Number.isFinite(media.duration) || media.duration <= 0 || media.currentTime <= 0) return;
    if (Date.now() - lastProgress.current < 5000 && !media.paused && !media.ended) return;
    lastProgress.current = Date.now();
    setProgress(titleId, Math.min(100, media.currentTime / media.duration * 100), media.currentTime);
  };
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(autoPlay);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trackStart = useRef<(() => void) | null>(null);
  const meterInfo = useRef({ analyticsTitleId, analyticsChannelId, kind });
  meterInfo.current = { analyticsTitleId, analyticsChannelId, kind };
  const meter = useRef(createWatchMeter((seconds) => {
    const m = meterInfo.current;
    if (!m.analyticsTitleId) return;
    void recordPlaybackEvent({ titleId: m.analyticsTitleId, channelId: m.analyticsChannelId, service: m.kind === "audio" ? "podcast" : "vod", event: "heartbeat", seconds });
  }));
  useEffect(() => () => meter.current.pause(), [src]);
  useEffect(() => {
    trackStart.current = createOnDemandStartTracker(() => {
      if (!analyticsTitleId) return;
      void recordPlaybackEvent({ titleId: analyticsTitleId, channelId: analyticsChannelId, service: kind === "audio" ? "podcast" : "vod", event: "start" });
    });
  }, [analyticsTitleId, analyticsChannelId, kind, src]);

  // Adaptive bitrate: hls.js consumes the master playlist and switches renditions
  // in place; Safari/iOS falls back to native HLS with the same source.
  const { settings } = useSettings();
  const failPlayback = (message: string) => { setError(message); setPlaying(false); };
  const hls = useHlsAttach(mediaRef, playing && source.type === "media" ? source.url : null, playing, settings, failPlayback);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const fs = usePlayerFullscreen(frameRef, mediaRef, playing && kind === "video");
  // Autoplay preference: start once when the player opens with a playable source.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current || !(autoPlay || settings.autoplayPlayback) || !src) return;
    autoStarted.current = true;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.autoplayPlayback, autoPlay, src]);

  const start = () => {
    if (source.type === "invalid") {
      setError("This title needs a valid video or provider link to play.");
      return;
    }
    // Last action wins: starting this video stops live TV and radio.
    pauseAllMedia();
    setEnded(false);
    captureResume();
    setError(null);
    setMuted(false);
    setPlaying(true);
  };

  // Register the media element so live TV or radio starting elsewhere pauses this video.
  useEffect(() => {
    const media = playing ? mediaRef.current : null;
    if (!media) return;
    return registerMediaElement(media);
  }, [playing]);

  const toggleMute = () => {
    const m = mediaRef.current;
    if (!m) return;
    m.muted = !m.muted;
    setMuted(m.muted);
  };
  const finish = () => { if (endedOnce.current) return; endedOnce.current = true; meter.current.pause(); saveProgress(); setEnded(true); };
  const didPlay = () => { endedOnce.current = false; setEnded(false); trackStart.current?.(); };

  return (
    <div ref={frameRef} data-protected-player data-video-player={kind === "video" || undefined} data-idle={fs.idle || undefined} className={`relative rounded-lg overflow-hidden border border-border bg-background ${className ?? "aspect-video"}`}>
      {poster && (
        <MovieArtwork
          src={poster}
          fallbackSrc={posterFallback}
          alt=""
          className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${
            playing ? (kind === "audio" ? "opacity-40 blur-sm scale-110" : "opacity-0") : "opacity-60"
          }`}
        />
      )}
      {!playing && <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />}

      {playing && source.type === "youtube" && source.id && (
        <YoutubePlayer id={source.id} start={resume.current?.sec ? Math.floor(resume.current.sec) : source.start} resumePct={resume.current?.pct} onPlaying={didPlay} onEnded={finish} onError={failPlayback}
          onProgress={(time, duration) => { meter.current.tick(time); if (titleId && Number.isFinite(duration) && duration > 0 && time > 0) setProgress(titleId, Math.min(100, time / duration * 100), time); }} />
      )}
      {playing && source.type === "embed" && (
        <iframe src={source.url} title="Cloud video player" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 size-full border-0" />
      )}
      {playing && kind === "video" && source.type === "media" && (
        <>
          <video
            ref={(el) => { mediaRef.current = el; }}
            playsInline
            controls
            autoPlay
            onPlaying={() => { if (mediaRef.current) pauseOtherMedia(mediaRef.current); didPlay(); }}
            onLoadedMetadata={resumeMedia}
            onTimeUpdate={() => { if (mediaRef.current) meter.current.tick(mediaRef.current.currentTime); saveProgress(); }}
            onPause={() => { meter.current.pause(); saveProgress(); }}
            onEnded={finish}
            onVolumeChange={() => setMuted(mediaRef.current?.muted ?? false)}
            onError={() => failPlayback("Playback unavailable. Tap play to retry.")}
            controlsList="nodownload noplaybackrate"
            onContextMenu={(e) => e.preventDefault()}
            onDoubleClick={(e) => { e.preventDefault(); fs.toggle(); }}
            className="absolute inset-0 size-full object-contain bg-background"
          />
          <div className="player-overlay-controls absolute bottom-14 right-3 z-20 flex items-center gap-2">
            <QualityMenu controller={hls} />
          </div>
        </>
      )}
      {playing && kind === "audio" && source.type === "media" && (
        <audio ref={(el) => { mediaRef.current = el; }} autoPlay controls onVolumeChange={() => setMuted(mediaRef.current?.muted ?? false)} onPlaying={() => { if (mediaRef.current) pauseOtherMedia(mediaRef.current); didPlay(); }} onLoadedMetadata={resumeMedia} onTimeUpdate={() => { if (mediaRef.current) meter.current.tick(mediaRef.current.currentTime); saveProgress(); }} onPause={() => { meter.current.pause(); saveProgress(); }} onEnded={finish} onError={() => failPlayback("Audio unavailable. Tap play to retry.")} className="absolute bottom-3 inset-x-3 z-10 w-[calc(100%-1.5rem)]" />
      )}

      {!playing && (
        <Button variant="ghost" onClick={start} className="absolute inset-0 size-full grid place-items-center group hover:bg-transparent" aria-label={ariaPlayLabel}>
          <div
            className="size-[46px] lg:size-[92px] rounded-full bg-foreground/95 grid place-items-center transition group-hover:scale-105"
          >
            {kind === "audio" ? (
              <Mic className="size-4 lg:size-8 text-background" />
            ) : (
              <Play className="size-4 lg:size-8 text-background fill-current ml-0.5 lg:ml-1" strokeWidth={2.5} />
            )}
          </div>
        </Button>
      )}

      {playing && kind === "audio" && source.type === "media" && (
        <div className="absolute inset-0 grid place-items-center">
          <Button variant="ghost"
            onClick={toggleMute}
            className="size-16 rounded-full bg-foreground/95 grid place-items-center hover:scale-105 transition"
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? <VolumeX className="size-6 text-background" /> : <Volume2 className="size-6 text-background" />}
          </Button>
        </div>
      )}

      {!playing && !error && posterOverlayLabel && (
        <div className="absolute bottom-0 inset-x-0 p-4 lg:p-6 pointer-events-none">
          <div className="text-xs text-foreground/70">Preview</div>
          <div className="font-semibold text-foreground truncate">{posterOverlayLabel}</div>
        </div>
      )}

      {ended && nextTitle && onNext && <NextOnDemand title={nextTitle} onPlay={onNext} onCancel={() => setEnded(false)} />}
      {error && (
        <div role="alert" className="absolute bottom-3 inset-x-3 text-center px-3 py-2 rounded bg-background/80 text-xs text-foreground">
          <p>{error}</p>
          {source.type === "youtube" && source.id && (
            <Button asChild variant="link" size="sm" className="mt-1 text-accent">
              <a href={`https://www.youtube.com/watch?v=${source.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" /> Open YouTube</a>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
