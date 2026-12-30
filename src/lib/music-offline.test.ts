import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  facts: { is_public: true, is_admin: false, blocked_countries: [] as string[], audio_path: "t/audio.mp3" },
  song: { title: "Grace", free_download: true },
  createSignedUrl: vi.fn(async () => ({ data: { signedUrl: "https://storage.example/signed" }, error: null })),
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: async () => ({ data: [mocks.facts], error: null }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mocks.song, error: null }) }) }) }),
    storage: { from: () => ({ createSignedUrl: mocks.createSignedUrl }) },
  },
}));

import { songDownload } from "./music.server";

describe("LETT Music in-app offline download", () => {
  beforeEach(() => {
    mocks.song = { title: "Grace", free_download: true };
    mocks.createSignedUrl.mockClear();
  });

  it("issues an in-app signed URL without a file-download attachment option", async () => {
    const res = await songDownload("11111111-1111-4111-8111-111111111111", "user-1", "NG");
    expect(res).toEqual({ url: "https://storage.example/signed" });
    expect(mocks.createSignedUrl).toHaveBeenCalledWith("t/audio.mp3", 300);
  });

  it("refuses songs that an admin has not enabled for free offline download", async () => {
    mocks.song = { title: "Grace", free_download: false };
    const res = await songDownload("11111111-1111-4111-8111-111111111111", "user-1", "NG");
    expect(res).toEqual({ url: null });
    expect(mocks.createSignedUrl).not.toHaveBeenCalled();
  });
});