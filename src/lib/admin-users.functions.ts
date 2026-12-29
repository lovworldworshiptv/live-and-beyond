import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, listUsersWithAuth, deleteUserCompletely } from "./admin-users.server";

const idSchema = z.object({ userId: z.string().uuid() });

export const listAdminUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => { await assertAdmin(context.userId); return listUsersWithAuth(); });

export const updateAdminUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idSchema.extend({
    displayName: z.string().trim().max(80),
    handle: z.string().trim().max(40).regex(/^[a-zA-Z0-9_.-]*$/, "Handle can use letters, numbers, _ . -"),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles").update({ display_name: data.displayName || null, handle: data.handle || null }).eq("id", data.userId);
    if (error) return { ok: false as const, message: error.code === "23505" ? "That handle is already taken." : "Couldn't save changes." };
    await supabaseAdmin.from("audit_log").insert({ actor_id: context.userId, action: "admin.user_updated", resource_type: "user", resource_id: data.userId, metadata: {} });
    return { ok: true as const };
  });

/** Sets one person's access to one side of the platform. Both sides together means calling this once for each. */
export const setStaffAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idSchema.extend({ area: z.enum(["lettflix", "music"]), level: z.enum(["none", "editor", "admin"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const failed = { ok: false as const, message: "Couldn't change this person's access. Try again." };
    // Take away the other level first, so a failure never leaves someone with more access than chosen.
    const gone = (["editor", "admin"] as const).filter((level) => level !== data.level).map((level) => `${data.area}_${level}` as const);
    const removed = await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId).in("role", gone);
    if (removed.error) return failed;
    if (data.level !== "none") {
      const added = await supabaseAdmin.from("user_roles").upsert({ user_id: data.userId, role: `${data.area}_${data.level}` as const }, { onConflict: "user_id,role", ignoreDuplicates: true });
      if (added.error) return failed;
    }
    await supabaseAdmin.from("audit_log").insert({ actor_id: context.userId, action: "admin.staff_access", resource_type: "user", resource_id: data.userId, metadata: { area: data.area, level: data.level } });
    return { ok: true as const };
  });

export const setUserSuspended = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idSchema.extend({ suspended: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    if (data.userId === context.userId) return { ok: false as const, message: "You can't remove your own access." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: data.suspended ? "876000h" : "none" });
    if (error) return { ok: false as const, message: "Couldn't update this user's access." };
    await supabaseAdmin.from("audit_log").insert({ actor_id: context.userId, action: data.suspended ? "admin.user_suspended" : "admin.user_restored", resource_type: "user", resource_id: data.userId, metadata: {} });
    return { ok: true as const };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idSchema.extend({ confirm: z.literal("DELETE") }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    if (data.userId === context.userId) return { ok: false as const, message: "You can't delete your own account here." };
    return deleteUserCompletely(data.userId, context.userId);
  });
