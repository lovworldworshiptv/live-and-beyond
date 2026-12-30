import { supabase } from "@/integrations/supabase/client";

const LOCKED = /^https:\/\/[^/]+(\/api\/public\/watch\/(?:title|radio|asset)\/[0-9a-f-]{36})$/;
/** The database puts this address on a Premium title, station or automated-channel video in place of the real one. */
export const isPremiumSource = (src: string | null | undefined): src is string => !!src && LOCKED.test(src);

export type PremiumSource = { ok: true; url: string } | { ok: false; reason: "sign-in" | "plan" };
/** Asks our server for the real address, as the person who is signed in. */
export async function openPremiumSource(src: string): Promise<PremiumSource> {
  const path = LOCKED.exec(src)?.[1];
  if (!path) throw new Error("Not a Premium address");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const response = await fetch(path, token ? { headers: { Authorization: `Bearer ${token}` } } : {});
  if (response.status === 401) return { ok: false, reason: "sign-in" };
  if (response.status === 403) return { ok: false, reason: "plan" };
  if (!response.ok) throw new Error("This isn't available to play right now.");
  const body = (await response.json()) as { url?: unknown };
  if (typeof body.url !== "string") throw new Error("This isn't available to play right now.");
  return { ok: true, url: body.url };
}
