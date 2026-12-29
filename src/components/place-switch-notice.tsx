import { useEffect, useRef } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { X } from "lucide-react";
import { toast } from "sonner";
import { isMusicPath, leftMusic } from "@/lib/bottom-navigation";
import { Button } from "@/components/ui/button";

const ID = "place-switch";

/** Tells people when they have moved from LETT Music to Lettflix, with a way straight back. */
export function PlaceSwitchNotice() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const before = useRef(pathname);
  useEffect(() => {
    const from = before.current;
    before.current = pathname;
    if (isMusicPath(pathname)) { toast.dismiss(ID); return; }
    if (!leftMusic(from, pathname)) return;
    toast.custom(() => (
      <div className="flex w-full items-center gap-3 rounded-xl border border-border bg-elevated p-3 text-foreground shadow-2xl">
        <img src="/icon-512.png" alt="" width={48} height={48} className="size-12 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1"><p className="font-semibold">You're now on Lettflix</p><button type="button" className="min-h-8 text-left text-sm text-link underline underline-offset-4" onClick={() => { toast.dismiss(ID); void navigate({ to: "/music" }); }}>Back to LETT Music</button></div>
        <Button variant="ghost" size="icon" className="size-11 shrink-0 rounded-full" aria-label="Close message" onClick={() => toast.dismiss(ID)}><X className="size-5" /></Button>
      </div>
    ), { id: ID, duration: 6000, unstyled: true, className: "w-full" });
  }, [pathname, navigate]);
  return null;
}
