import { useFeature } from "@/lib/feature-flags";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Megaphone } from "lucide-react";
import { NotificationLink } from "@/components/notification-link";
import { useInMusic } from "@/lib/notifications";
import { notificationActionLabel, placesFor, type NotificationPlace } from "@/lib/notification-target";

type Announcement = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  image_url: string | null;
  place: NotificationPlace;
};

/** Shows the latest unread admin announcement as an in-app pop-up, once per message. */
export function NotificationPopup() {
  return useFeature("popups") ? <NotificationPopupInner /> : null;
}

function NotificationPopupInner() {
  const { user } = useAuth();
  const inMusic = useInMusic();
  const [current, setCurrent] = useState<Announcement | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const show = (n: Announcement) => {
      if (!active) return;
      const seenKey = `lettflix-announcement:${n.id}`;
      if (sessionStorage.getItem(seenKey)) return;
      sessionStorage.setItem(seenKey, "1");
      setCurrent(n);
    };

    // Latest unread announcement on load.
    supabase
      .from("notifications")
      .select("id, title, body, link, image_url, place")
      .eq("kind", "announcement")
      .in("place", placesFor(inMusic))
      .is("read_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        const row = data?.[0] as unknown as Announcement | undefined;
        if (row) show(row);
      });

    // Live announcements while the app is open.
    const channel = supabase
      .channel(`announcements:${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const row = payload.new as unknown as Announcement & { kind: string };
          if (row.kind === "announcement" && placesFor(inMusic).includes(row.place)) show(row);
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [inMusic, user]);

  if (!current || !placesFor(inMusic).includes(current.place)) return null;

  const dismiss = async () => {
    const id = current.id;
    setCurrent(null);
    await supabase.from("notifications").update({ read_at: new Date().toISOString() } as never).eq("id", id);
  };

  return (
    <Dialog modal={false} open onOpenChange={(open) => { if (!open) dismiss(); }}>
      <DialogContent className="max-h-[calc(100dvh-10rem)] lg:max-h-[92vh] max-w-lg overflow-y-auto overflow-x-hidden p-0">
        {current.image_url && (
          <img src={current.image_url} alt={current.title} className="block h-auto max-h-[55vh] w-full bg-black object-contain" />
        )}
        <div className="p-6">
          <DialogHeader>
            <div className="mb-2 size-10 rounded-lg bg-primary/10 grid place-items-center">
              <Megaphone className="size-5 text-live-bright" />
            </div>
            <DialogTitle>{current.title}</DialogTitle>
            {current.body && <DialogDescription className="whitespace-pre-line">{current.body}</DialogDescription>}
          </DialogHeader>
          <DialogFooter className="mt-5 gap-2">
            {current.link && (
              <Button asChild>
                <NotificationLink href={current.link} onClick={dismiss}>{notificationActionLabel(current.link)}</NotificationLink>
              </Button>
            )}
            <Button variant="outline" onClick={dismiss}>Dismiss</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
