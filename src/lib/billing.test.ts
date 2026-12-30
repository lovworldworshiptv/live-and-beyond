import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ viewer: null as { userId: string } | null, allowed: false }));
const REAL = "https://cdn.example.com/film.mp4", FILM = "11111111-1111-4111-8111-111111111111";
vi.mock("@/lib/tv-music.server", () => ({ tvListener: async () => state.viewer }));
vi.mock("@/lib/billing.server", () => ({ premiumAddress: async () => ({ allowed: state.allowed, stream_url: REAL }) }));

import { Route } from "@/routes/api/public/watch/$kind.$id";
import { money, premiumParts } from "./billing";
import { isPremiumSource } from "./premium-source";

const open = (kind: "title" | "radio" | "asset" = "title") => (Route.options.server?.handlers as unknown as { GET: (i: { params: object; request: Request }) => Promise<Response> }).GET({ params: { kind, id: FILM }, request: new Request("https://lettflix.com/") });

describe("opening a Premium video", () => {
  beforeEach(() => { state.viewer = null; state.allowed = false; });
  it("refuses signed-out visitors and people without a plan, without revealing the address", async () => {
    const visitor = await open();
    state.viewer = { userId: "u" };
    const noPlan = await open();
    expect([visitor.status, noPlan.status]).toEqual([401, 403]);
    expect((await visitor.text()) + (await noPlan.text())).not.toContain("cdn.example.com");
  });
  it("gives the address to someone with a plan", async () => {
    Object.assign(state, { viewer: { userId: "u" }, allowed: true });
    expect(await (await open()).json()).toEqual({ url: REAL });
    expect(await (await open("asset")).json()).toEqual({ url: REAL });
  });
  it("recognises only our own locked addresses", () => {
    expect(isPremiumSource(`https://lettflix.com/api/public/watch/title/${FILM}`)).toBe(true);
    expect(isPremiumSource(`https://lettflix.com/api/public/watch/asset/${FILM}`)).toBe(true);
    expect(isPremiumSource(REAL)).toBe(false);
  });
});

describe("Pricing wording", () => {
  it("lists only what is Premium now", () => {
    expect(premiumParts({ channels: false, titles: ["podcast", "movie"], radio: true, music: false })).toEqual(["Premium movies", "Premium podcasts", "Premium live radio"]);
  });
  it("shows Espees plainly", () => { expect([money(500, "ESP"), money(550, "ESP")]).toEqual(["5 Espees", "5.50 Espees"]); });
});
