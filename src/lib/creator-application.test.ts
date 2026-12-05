import { describe, expect, it } from "vitest";
import { validateCreatorApplication } from "@/lib/creator-application";

const ok = { channel_name: "Grace TV", category: "News", description: "Daily news and teaching for our community." };
describe("creator application validation", () => {
  it("accepts complete details", () => expect(validateCreatorApplication(ok)).toBeNull());
  it("requires a channel name", () => expect(validateCreatorApplication({ ...ok, channel_name: " " })).not.toBeNull());
  it("requires a category", () => expect(validateCreatorApplication({ ...ok, category: "" })).not.toBeNull());
  it("requires a meaningful description", () => expect(validateCreatorApplication({ ...ok, description: "short" })).not.toBeNull());
});
