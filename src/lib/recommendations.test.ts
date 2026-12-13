import { describe, expect, it } from "vitest";
import type { Title } from "./catalog";
import { selectPersonalRecommendations } from "./recommendations";

const title = (id: string, category: string, kind: Title["kind"] = "Film"): Title => ({
  id, title: id, category, kind, synopsis: "", cover: "", hero: "", year: 2026, rating: "PG", duration: "1h",
});
const catalogue = [title("watched", "Drama"), title("drama-pick", "Drama"), title("liked", "Music", "Music"), title("music-pick", "Music", "Music"), title("news", "News", "Documentary")];

describe("profile recommendations", () => {
  it("uses the profile's actual watches and likes", () => {
    const picks = selectPersonalRecommendations(catalogue, [{ titleId: "watched", positionPct: 40, updatedAt: 1 }], ["liked"]);
    expect(picks.map((item) => item.id)).toEqual(["music-pick", "drama-pick"]);
    expect(picks.map((item) => item.id)).not.toContain("news");
  });

  it("returns no invented personalization without activity", () => {
    expect(selectPersonalRecommendations(catalogue, [], [])).toEqual([]);
  });

  it("separates two profiles' signals", () => {
    const drama = selectPersonalRecommendations(catalogue, [{ titleId: "watched", positionPct: 40, updatedAt: 1 }], []);
    const music = selectPersonalRecommendations(catalogue, [], ["liked"]);
    expect(drama[0]?.id).toBe("drama-pick");
    expect(music[0]?.id).toBe("music-pick");
  });
});
