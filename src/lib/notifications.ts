import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { isMusicPath } from "./bottom-navigation";
import { placesFor, type NotificationPlace } from "./notification-target";

export type AppNotification = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  image_url: string | null;
  read_at: string | null;
  created_at: string;
  place: NotificationPlace;
};

/** True on LETT Music pages, which have their own messages. */
export const useInMusic = () => useRouterState({ select: (s) => isMusicPath(s.location.pathname) });

export function useNotifications() {
  const { user } = useAuth();
  const inMusic = useInMusic();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) { setItems([]); return; }
    setLoading(true);
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .in("place", placesFor(inMusic))
      .order("created_at", { ascending: false })
      .limit(30);
    setItems((data ?? []) as unknown as AppNotification[]);
    setLoading(false);
  }, [inMusic, user]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const row = payload.new as unknown as AppNotification;
          if (placesFor(inMusic).includes(row.place)) setItems((prev) => [row, ...prev]);
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [inMusic, user]);

  const unread = items.filter((n) => !n.read_at).length;

  const markAllRead = useCallback(async () => {
    if (!user || !unread) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    await supabase
      .from("notifications")
      .update({ read_at: now } as never)
      .eq("user_id", user.id)
      .in("place", placesFor(inMusic))
      .is("read_at", null);
  }, [inMusic, user, unread]);

  return { items, unread, loading, reload: load, markAllRead };
}
