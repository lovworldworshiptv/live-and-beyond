import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppDownloadActions } from "@/components/app-download-actions";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCmsSetting } from "@/lib/cms-catalog";
import { DEFAULT_APP_LINKS, type AppLinks } from "@/lib/share-link.functions";
import { appInstallPlatform } from "@/lib/app-install";
import logoIcon from "@/assets/lettflix-icon.png.asset.json";

/** Uses existing store settings; the dialog offers the APK and Loveworld AppStore only. */
export function GetAppButton({ compact = false, gold = false }: { compact?: boolean; gold?: boolean }) {
  const { value: links } = useCmsSetting<AppLinks>("appLinks", DEFAULT_APP_LINKS);
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop">("desktop");
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setPlatform(appInstallPlatform(navigator.userAgent, navigator.maxTouchPoints));
    const standalone = window.matchMedia("(display-mode: standalone)");
    const sync = () => setInstalled(standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone) || /LettflixApp/i.test(navigator.userAgent));
    const onInstalled = () => setInstalled(true);
    sync();
    standalone.addEventListener("change", sync);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      standalone.removeEventListener("change", sync);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={gold ? "default" : "outline"} aria-label="Get the app" title="Get the app" className={compact ? "h-11 min-w-11 shrink-0 rounded-full border-0 bg-transparent px-2 hover:bg-elevated sm:px-3" : gold ? "min-h-11 bg-brand-gold hover:bg-brand-gold/90" : "min-h-11"}>
          <Smartphone className="!size-5 shrink-0" aria-hidden="true" />
          <span className={compact ? "hidden xl:inline" : ""}>Get the app</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="app-dialog-shell w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-y-auto rounded-lg">
        <div className="relative flex items-center gap-3">
          <span className="app-logo-tile grid size-11 shrink-0 place-items-center rounded-xl">
            <img src={logoIcon.url} alt="" className="size-7 object-contain" />
          </span>
          <DialogHeader className="min-w-0 text-left">
            <DialogTitle className="font-display">Get Lettflix on your device</DialogTitle>
            <DialogDescription>Keep live TV, radio and movies within easy reach.</DialogDescription>
          </DialogHeader>
        </div>
        <AppDownloadActions links={links} platform={platform} className="relative mt-4" />
        <p className="relative mt-3 text-xs leading-relaxed text-secondary-foreground">Android may ask you to allow installs from your browser. Loveworld AppStore may require sign-in.</p>
        {!links.loveworldAppStoreUrl && <p className="relative mt-2 text-xs leading-relaxed text-secondary-foreground">No app-store link is currently configured. The direct Android download remains available on supported devices.</p>}
      </DialogContent>
    </Dialog>
  );
}
