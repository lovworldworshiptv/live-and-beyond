import { useEffect, useState } from "react";
import { X } from "lucide-react";
import logoIcon from "@/assets/lettflix-icon.png.asset.json";
import { AppDownloadActions } from "@/components/app-download-actions";
import { appInstallPlatform } from "@/lib/app-install";
import { type AppDownloadPlatform } from "@/lib/app-download";
import { useCmsSetting } from "@/lib/cms-catalog";
import { DEFAULT_APP_LINKS, type AppLinks } from "@/lib/share-link.functions";

const DISMISS_KEY = "lettflix:android-download-dismissed";

function isInstalledApp(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    || /LettflixApp/i.test(navigator.userAgent);
}

/** One graceful, session-dismissible prompt is available across every website route. */
export function AppDownloadPrompt() {
  const { value: links } = useCmsSetting<AppLinks>("appLinks", DEFAULT_APP_LINKS);
  const [platform, setPlatform] = useState<AppDownloadPlatform>("desktop");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setPlatform(appInstallPlatform(navigator.userAgent, navigator.maxTouchPoints));
    let dismissed = false;
    try { dismissed = window.sessionStorage.getItem(DISMISS_KEY) === "1"; } catch { /* Storage may be unavailable. */ }
    setVisible(!dismissed && !isInstalledApp());
    const standalone = window.matchMedia("(display-mode: standalone)");
    const onChange = () => { if (isInstalledApp()) setVisible(false); };
    standalone.addEventListener("change", onChange);
    window.addEventListener("appinstalled", onChange);
    return () => {
      standalone.removeEventListener("change", onChange);
      window.removeEventListener("appinstalled", onChange);
    };
  }, []);

  function dismiss() {
    try { window.sessionStorage.setItem(DISMISS_KEY, "1"); } catch { /* Dismiss still works for this render. */ }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside
      data-app-download-prompt
      aria-label="Download the Lettflix app"
      className="app-prompt-shell fixed inset-x-2 z-40 rounded-2xl p-3 sm:inset-x-4 lg:inset-x-auto lg:right-6 lg:w-[440px] lg:p-4"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss app download prompt"
        className="absolute right-2 top-2 z-10 grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
      <div className="relative flex min-w-0 items-center gap-3 pr-7">
        <span className="app-logo-tile grid size-11 shrink-0 place-items-center rounded-xl">
          <img src={logoIcon.url} alt="" className="size-7 object-contain" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-sm font-bold tracking-tight sm:text-base">A better experience in the app</p>
          <p className="mt-0.5 text-xs leading-relaxed text-secondary-foreground">Keep Lettflix live TV, radio and movies on your phone.</p>
        </div>
      </div>
      <AppDownloadActions links={links} platform={platform} compact className="relative mt-3" />
    </aside>
  );
}
