/** Staff roles saved in user_roles. "admin" is the overall admin; the rest cover one side of the platform each. */
export type Role = "viewer" | "creator" | "admin" | "lettflix_admin" | "lettflix_editor" | "music_admin" | "music_editor";
export type StaffArea = "lettflix" | "music";
export type StaffLevel = "none" | "editor" | "admin";
export const STAFF_AREAS: { area: StaffArea; label: string }[] = [{ area: "lettflix", label: "Lettflix" }, { area: "music", label: "LETT Music" }];

/** Mirrors the database's is_staff(). The database decides; this only chooses what to show. */
export function staffLevel(roles: readonly string[], area: StaffArea): StaffLevel {
  if (roles.includes("admin") || roles.includes(`${area}_admin`)) return "admin";
  return roles.includes(`${area}_editor`) ? "editor" : "none";
}
