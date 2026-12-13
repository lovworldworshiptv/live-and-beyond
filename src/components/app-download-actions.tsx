import { Download, ExternalLink, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { safeAppDownloadUrl } from "@/lib/app-install";
import {
  ANDROID_APK_DOWNLOAD,
  canDownloadAndroidApk,
  formatAppDownloadSize,
  type AppDownloadPlatform,
} from "@/lib/app-download";
import type { AppLinks } from "@/lib/share-link.functions";
import { cn } from "@/lib/utils";

interface AppDownloadActionsProps {
  links: AppLinks;
  platform?: AppDownloadPlatform;
  compact?: boolean;
  className?: string;
}

/** Real visitor downloads only: the owner-supplied APK and configured HTTPS stores. */
export function AppDownloadActions({ links, platform = "desktop", compact = false, className }: AppDownloadActionsProps) {
  const playStore = safeAppDownloadUrl(links.playStoreUrl);
  const loveworldStore = safeAppDownloadUrl(links.loveworldAppStoreUrl);
  const showApk = canDownloadAndroidApk(platform);
  const actionCount = Number(showApk) + Number(Boolean(playStore)) + Number(Boolean(loveworldStore));

  if (!actionCount) return null;

  return (
    <div className={cn("grid gap-2", actionCount > 1 && compact && "grid-cols-2", className)}>
      {showApk && (
        <Button asChild size="lg" className={cn("min-w-0 shadow-lg shadow-primary/20", compact ? "h-10 px-2 text-xs" : "h-12 px-4")}>
          <a
            href={ANDROID_APK_DOWNLOAD.url}
            download={ANDROID_APK_DOWNLOAD.filename}
            aria-label="Download the Lettflix Android APK"
          >
            <Download aria-hidden="true" />
            <span className="truncate">{compact ? "Download APK" : "Download Android app"}</span>
            {!compact && <span className="ml-auto shrink-0 text-[10px] font-normal opacity-80">APK · {formatAppDownloadSize(ANDROID_APK_DOWNLOAD.size)}</span>}
          </a>
        </Button>
      )}
      {loveworldStore && (
        <Button asChild size="lg" variant="outline" className={cn("min-w-0 bg-background/70", compact ? "h-10 px-2 text-xs" : "h-12 px-4")}>
          <a href={loveworldStore} target="_blank" rel="noopener noreferrer" aria-label="Get Lettflix on Loveworld AppStore">
            <ShoppingBag aria-hidden="true" className={compact ? "hidden min-[360px]:block" : undefined} />
            <span className="truncate">{compact ? "Loveworld AppStore" : "Get it on Loveworld AppStore"}</span>
            {!compact && <ExternalLink aria-hidden="true" className="ml-auto opacity-70" />}
          </a>
        </Button>
      )}
      {playStore && (
        <Button asChild size="lg" variant="outline" className={cn("min-w-0 bg-background/70", compact ? "h-10 px-2 text-xs" : "h-12 px-4")}>
          <a href={playStore} target="_blank" rel="noopener noreferrer" aria-label="Get Lettflix on Google Play">
            <ShoppingBag aria-hidden="true" />
            <span className="truncate">Get it on Google Play</span>
            {!compact && <ExternalLink aria-hidden="true" className="ml-auto opacity-70" />}
          </a>
        </Button>
      )}
    </div>
  );
}
