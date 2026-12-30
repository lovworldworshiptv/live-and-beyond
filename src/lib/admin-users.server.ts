import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function assertAdmin(userId: string) {
  const { data, error } = await supabaseAdmin.from("user_roles").select("id").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (error || !data) throw new Error("Admins only.");
}

export async function listUsersWithAuth() {
  const [{ data: profiles }, { data: roles }] = await Promise.all([
    supabaseAdmin.from("profiles").select("id, display_name, handle, avatar_url, created_at, last_sign_in_at").order("created_at", { ascending: false }),
    supabaseAdmin.from("user_roles").select("user_id, role"),
  ]);
  const auth = new Map<string, { email: string | null; banned: boolean }>();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    for (const u of data.users) {
      const until = (u as { banned_until?: string | null }).banned_until;
      auth.set(u.id, { email: u.email ?? null, banned: !!until && new Date(until) > new Date() });
    }
    if (data.users.length < 1000) break;
  }
  const roleMap = new Map<string, string[]>();
  for (const r of roles ?? []) roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);
  return (profiles ?? []).map((p) => ({
    id: p.id, display_name: p.display_name, handle: p.handle, created_at: p.created_at,
    last_sign_in_at: p.last_sign_in_at,
    email: auth.get(p.id)?.email ?? null, suspended: auth.get(p.id)?.banned ?? false,
    roles: roleMap.get(p.id) ?? [],
  }));
}

export async function deleteUserCompletely(userId: string, actorId: string) {
  const { data: owned, error: ownedError } = await supabaseAdmin
    .from("cms_channels").select("name").eq("creator_id", userId).eq("is_published", true).is("deleted_at", null);
  if (ownedError) return { ok: false as const, message: "Couldn't check this user's channels. Nothing was deleted." };
  if (owned?.length) return { ok: false as const, message: `This user owns ${owned.map((c) => c.name).join(", ")}. Unpublish or reassign those channels first.` };

  const { data: files } = await supabaseAdmin.storage.from("avatars").list(userId, { limit: 1000 });
  if (files?.length) await supabaseAdmin.storage.from("avatars").remove(files.map((f) => `${userId}/${f.name}`));
  const byUser = ["channel_follows", "channel_members", "notifications", "device_push_tokens", "login_history", "kingschat_identities", "user_roles", "creator_applications"] as const;
  for (const table of byUser) {
    const { error } = await supabaseAdmin.from(table).delete().eq("user_id", userId);
    if (error) { console.error("admin delete", table, error); return { ok: false as const, message: "Couldn't finish deleting this user. Try again." }; }
  }
  const { deletePersonalMusic } = await import("./music.server");
  const musicError = await deletePersonalMusic(userId);
  if (musicError) { console.error("admin delete music", musicError); return { ok: false as const, message: "Couldn't finish deleting this user. Try again." }; }
  const { forgetBilling } = await import("./billing.server");
  const billingError = await forgetBilling(userId);
  if (billingError) { console.error("admin delete billing", billingError); return { ok: false as const, message: "Couldn't finish deleting this user. Try again." }; }
  await supabaseAdmin.from("playback_events").update({ user_id: null }).eq("user_id", userId);
  await supabaseAdmin.from("profiles").delete().eq("id", userId);
  const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (authError) { console.error("admin delete auth", authError); return { ok: false as const, message: "Couldn't remove the sign-in account. Try again." }; }
  await supabaseAdmin.from("audit_log").insert({ actor_id: actorId, action: "admin.user_deleted", resource_type: "user", resource_id: userId, metadata: {} });
  return { ok: true as const };
}
