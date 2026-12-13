import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCmsSetting } from "@/lib/cms-catalog";
import { DEFAULT_APP_LINKS, type AppLinks } from "@/lib/share-link.functions";
import { appInstallPlatform, safeAppDownloadUrl } from "@/lib/app-install";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Uses existing store settings; home-screen installation never implies a native app download. */
export function GetAppButton({ compact = false }: { compact?: boolean }) {
  const { value: links } = useCmsSetting<AppLinks>("appLinks", DEFAULT_APP_LINKS);
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop">("desktop");
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setPlatform(appInstallPlatform(navigator.userAgent, navigator.maxTouchPoints));
    const standalone = window.matchMedia("(display-mode: standalone)");
    const sync = () => setInstalled(standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone) || /LettflixApp/i.test(navigator.userAgent));
    const onPrompt = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); setOpen(false); };
    sync();
    standalone.addEventListener("change", sync);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      standalone.removeEventListener("change", sync);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!prompt || busy) return;
    setBusy(true);
    setNotice("");
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setPrompt(null);
      setNotice(choice.outcome === "accepted" ? "Installation requested. Follow your browser’s instructions to finish." : "You can add Lettflix later using your browser menu.");
    } catch {
      setPrompt(null);
      setNotice("Use your browser menu to add Lettflix to your home screen.");
    } finally { setBusy(false); }
  }

  if (installed) return null;
  const playStore = safeAppDownloadUrl(links.playStoreUrl);
  const loveworldStore = safeAppDownloadUrl(links.loveworldAppStoreUrl);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" aria-label="Get the app" title="Get the app" className={compact ? "h-10 shrink-0 px-2 sm:px-3" : "min-h-11"}>
          <Smartphone className="size-4 shrink-0" aria-hidden="true" />
          <span className={compact ? "hidden xl:inline" : ""}>Get the app</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl border-border">
        <DialogHeader>
          <DialogTitle>Get Lettflix on your device</DialogTitle>
          <DialogDescription>Keep live TV, radio and movies within easy reach.</DialogDescription>
        </DialogHeader>
        {(playStore || loveworldStore) && <div className="grid gap-3">
          {playStore && <Button asChild className="min-h-11"><a href={playStore} target="_blank" rel="noopener noreferrer"><Download aria-hidden="true" />Get it on Google Play</a></Button>}
          {loveworldStore && <Button asChild variant="outline" className="min-h-11"><a href={loveworldStore} target="_blank" rel="noopener noreferrer"><Download aria-hidden="true" />Get it on Loveworld AppStore</a></Button>}
        </div>}
        <section className="rounded-xl bg-elevated p-4 text-sm leading-relaxed">
          <h2 className="font-semibold">Add the web app to your home screen</h2>
          <p className="mt-2 text-muted-foreground">This adds the Lettflix website as an app shortcut; it is not the separate Android app.</p>
          {prompt ? <Button className="mt-4 min-h-11 w-full" disabled={busy} onClick={() => void install()}>{busy ? "Opening installation…" : "Install Lettflix web app"}</Button> : <p className="mt-3">
            {platform === "ios" ? "Open this page in Safari. Tap Share, then Add to Home Screen and Add." : platform === "android" ? "Open this page in Chrome. Open the browser menu, then choose Add to Home screen or Install app, if available." : "In Chrome or Edge, look for the install icon in the address bar or the browser menu. If it is unavailable, bookmark Lettflix for quick access."}
          </p>}
          {notice && <p role="status" className="mt-3 text-muted-foreground">{notice}</p>}
        </section>
        {!playStore && !loveworldStore && <p className="text-xs leading-relaxed text-muted-foreground">The separate mobile app’s download link has not been added yet. You can keep watching here.</p>}
      </DialogContent>
    </Dialog>
  );
}