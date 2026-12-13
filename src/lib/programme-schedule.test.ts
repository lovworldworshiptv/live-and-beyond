import { describe, expect, it } from "vitest";
import { validateProgrammeSchedule } from "./programme-schedule";

describe("programme schedule validation", () => {
  it("requires a programme title", () => {
    expect(validateProgrammeSchedule({ title: "  ", startsAt: "2026-12-14T18:00", endsAt: "2026-12-14T19:00" })).toBe("Add a programme title");
  });

  it("requires both broadcast times", () => {
    expect(validateProgrammeSchedule({ title: "Upper Deck Fest", startsAt: "2026-12-14T18:00", endsAt: "" })).toBe("Add both the start and end times");
  });

  it("rejects an end time that is not after the start", () => {
    expect(validateProgrammeSchedule({ title: "Upper Deck Fest", startsAt: "2026-12-14T18:00", endsAt: "2026-12-14T18:00" })).toBe("The end time must be after the start time");
  });

  it("accepts a complete programme with a positive broadcast window", () => {
    expect(validateProgrammeSchedule({ title: "Upper Deck Fest", startsAt: "2026-12-14T18:00", endsAt: "2026-12-14T22:00" })).toBeNull();
  });
});
