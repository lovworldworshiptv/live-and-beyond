/** Lock-screen and headphone controls belong to the player that started last; an older one must not clear them. */
let owner: string | null = null;
export function claimMediaSession(name: string) { owner = name; }
export const ownsMediaSession = (name: string) => owner === name;
export function releaseMediaSession(name: string) {
  if (owner !== name || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  owner = null;
  navigator.mediaSession.metadata = null;
  navigator.mediaSession.playbackState = "none";
  for (const action of ["play", "pause", "stop", "nexttrack", "previoustrack", "seekto", "seekbackward", "seekforward"] as const) {
    try { navigator.mediaSession.setActionHandler(action, null); } catch { /* not supported here */ }
  }
}
