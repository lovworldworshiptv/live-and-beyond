import { describe, expect, it } from "vitest";
import { MAX_PICTURE_BYTES, pictureProblem, canPlayMusic, encodeWav, looksLikeSong, musicLinkSeconds, wavSeconds, type MusicTrackFacts } from "./music-access";

const song = (over: Partial<MusicTrackFacts> = {}): MusicTrackFacts => ({ is_public: true, is_admin: false, is_own: false, access: "premium", blocked_countries: [], ...over });
const noPlan = { hasPlan: false, country: "NG" };

describe("who can hear a song", () => {
  it.each(["free", "premium"])("asks signed-out visitors to sign in for %s songs", (access) => {
    expect(canPlayMusic(null, song({ access }), noPlan)).toEqual({ mode: "none", reason: "sign_in" });
  });
  it("gives listeners without a plan free songs in full and premium songs as a preview", () => {
    expect(canPlayMusic("u", song({ access: "free" }), noPlan)).toEqual({ mode: "full" });
    expect(canPlayMusic("u", song(), noPlan)).toEqual({ mode: "preview" });
  });
  it("gives subscribers and trial listeners the full premium song", () => {
    expect(canPlayMusic("u", song(), { hasPlan: true, country: "NG" })).toEqual({ mode: "full" });
  });
  it("lets only admins and the song's own artist hear hidden songs", () => {
    const hidden = { is_public: false, access: "free" };
    expect(canPlayMusic("u", song(hidden), { hasPlan: true, country: "NG" })).toEqual({ mode: "none", reason: "unavailable" });
    expect(canPlayMusic("u", song({ ...hidden, is_admin: true }), noPlan)).toEqual({ mode: "full" });
    expect(canPlayMusic("u", song({ ...hidden, is_own: true }), noPlan)).toEqual({ mode: "full" });
  });
  it("refuses blocked countries, and unknown locations when a song has any", () => {
    const blocked = song({ blocked_countries: ["GB"] });
    for (const country of ["GB", "gb", ""]) expect(canPlayMusic("u", blocked, { hasPlan: true, country })).toEqual({ mode: "none", reason: "country" });
    expect(canPlayMusic("u", blocked, { hasPlan: true, country: "NG" })).toEqual({ mode: "full" });
  });
  it("keeps a link valid longer than the song", () => expect(musicLinkSeconds(300)).toBeGreaterThan(300));
});

describe("audio files", () => {
  it("measures a preview from its real contents, so a longer clip cannot pass", () => {
    expect(wavSeconds(encodeWav(new Float32Array(8000 * 30), 8000))).toBe(30);
    expect(wavSeconds(encodeWav(new Float32Array(8000 * 31), 8000))).toBe(31);
    expect(wavSeconds(new ArrayBuffer(100))).toBeNull();
  });
  it("recognises songs by contents, not name", () => {
    expect(looksLikeSong(new TextEncoder().encode("ID3xxxxx"))).toBe(true);
    expect(looksLikeSong(new TextEncoder().encode("<html>  "))).toBe(false);
  });
});

it("takes only pictures every listener's screen can show, up to 10 MB", () => {
  for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(pictureProblem({ type, size: MAX_PICTURE_BYTES })).toBeNull();
  for (const type of ["image/heic", "image/svg+xml", ""]) expect(pictureProblem({ type, size: 1 })).toMatch(/JPG, PNG or WebP/);
  expect(pictureProblem({ type: "image/png", size: MAX_PICTURE_BYTES + 1 })).toMatch(/10 MB/);
});
