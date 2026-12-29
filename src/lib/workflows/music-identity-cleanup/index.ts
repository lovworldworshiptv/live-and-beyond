import { createWorkflow } from "@lovable.dev/workflows-sdk";

/** Identity documents are kept only 30 days after an artist application is decided. */
export const musicIdentityCleanup = createWorkflow({
  id: "music-identity-cleanup",
  version: "v1",
  description: "Deletes LETT Music identity documents 30 days after a decision.",
}).handler(async (ctx) => {
  await ctx.step("delete-documents", async () => {
    const { deleteOldIdentityDocuments } = await import("@/lib/music.server");
    return { deleted: await deleteOldIdentityDocuments() };
  }, { retry: { maxAttempts: 3, backoff: "exponential", baseMs: 1000 }, meta: { title: "Delete old documents", description: "Removes identity documents 30 days after a decision." } });
});
