import { useSyncExternalStore } from "react";

/** Device-saved viewing profiles ("Who's watching?"). */
export type ViewerProfile = { id: string; name: string; color: string; kids?: boolean };

const KEY = "lettflix.viewer-profiles";
const ACTIVE = "lettflix.viewer-active";
const EVT = "lettflix:viewer-profiles";

export const PROFILE_COLORS = ["#1E5EFF", "#9C1533", "#E0A100", "#14946B", "#7A3BFF", "#E0193F", "#C45521"];
export const MAX_PROFILES = 7;

type State = { profiles: ViewerProfile[]; activeId: string | null };
let cache: State | null = null;
const EMPTY: State = { profiles: [], activeId: null };

export function normalizeViewerProfiles(value: unknown): ViewerProfile[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((candidate, index) => {
    if (!candidate || typeof candidate !== "object") return [];
    const profile = candidate as Partial<ViewerProfile>;
    const id = typeof profile.id === "string" ? profile.id : "";
    const name = typeof profile.name === "string" ? profile.name.trim().slice(0, 24) : "";
    if (!id || !name || seen.has(id)) return [];
    seen.add(id);
    return [{
      id,
      name,
      kids: profile.kids === true,
      color: typeof profile.color === "string" && profile.color ? profile.color : PROFILE_COLORS[index % PROFILE_COLORS.length]!,
    }];
  }).slice(0, MAX_PROFILES);
}

function read(): State {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  try {
    const profiles = normalizeViewerProfiles(JSON.parse(localStorage.getItem(KEY) || "[]"));
    const storedActive = localStorage.getItem(ACTIVE);
    const activeId = profiles.some((profile) => profile.id === storedActive) ? storedActive : null;
    cache = { profiles, activeId };
  } catch {
    cache = { profiles: [], activeId: null };
  }
  return cache;
}

function write(next: State) {
  localStorage.setItem(KEY, JSON.stringify(next.profiles));
  if (next.activeId) localStorage.setItem(ACTIVE, next.activeId);
  else localStorage.removeItem(ACTIVE);
  cache = next;
  window.dispatchEvent(new Event(EVT));
}

function subscribe(cb: () => void) {
  const on = () => { cache = null; cb(); };
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", on);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", on); };
}

function removeProfileActivity(id: string) {
  const suffix = `.${id}`;
  Object.keys(localStorage)
    .filter((key) => key.startsWith("lettflix.") && key.endsWith(suffix))
    .forEach((key) => localStorage.removeItem(key));
}

export function useViewerProfiles() {
  const state = useSyncExternalStore(subscribe, read, () => EMPTY);
  const active = state.profiles.find((p) => p.id === state.activeId) ?? null;
  return {
    profiles: state.profiles,
    active,
    select: (id: string | null) => {
      const current = read();
      write({ ...current, activeId: id && current.profiles.some((profile) => profile.id === id) ? id : null });
    },
    add: (name: string, kids = false) => {
      const s = read();
      const trimmed = name.trim().slice(0, 24);
      if (!trimmed || s.profiles.length >= MAX_PROFILES) return null;
      const p: ViewerProfile = { id: crypto.randomUUID(), name: trimmed, kids, color: PROFILE_COLORS[s.profiles.length % PROFILE_COLORS.length]! };
      write({ ...s, profiles: [...s.profiles, p] });
      return p;
    },
    rename: (id: string, name: string) => {
      const trimmed = name.trim().slice(0, 24);
      if (!trimmed) return;
      const s = read();
      write({ ...s, profiles: s.profiles.map((p) => (p.id === id ? { ...p, name: trimmed } : p)) });
    },
    remove: (id: string) => {
      const s = read();
      write({ profiles: s.profiles.filter((p) => p.id !== id), activeId: s.activeId === id ? null : s.activeId });
      removeProfileActivity(id);
    },
  };
}
