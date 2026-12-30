import { supabase } from "@/integrations/supabase/client";

export type ChannelContact = { email: string; phone: string };

/** A channel's private contact details, or null when this person isn't on its team or an overall admin. */
export async function loadChannelContact(channelId: string): Promise<ChannelContact | null> {
  const [allowed, row] = await Promise.all([
    supabase.rpc("can_see_channel_contact", { _channel_id: channelId }),
    supabase.from("channel_contacts").select("contact_email, contact_phone").eq("channel_id", channelId).maybeSingle(),
  ]);
  if (allowed.error) throw allowed.error;
  if (row.error) throw row.error;
  return allowed.data ? { email: row.data?.contact_email ?? "", phone: row.data?.contact_phone ?? "" } : null;
}

export async function saveChannelContact(channelId: string, contact: ChannelContact) {
  const { error } = await supabase.from("channel_contacts").upsert({
    channel_id: channelId, contact_email: contact.email.trim() || null, contact_phone: contact.phone.trim() || null, updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}
