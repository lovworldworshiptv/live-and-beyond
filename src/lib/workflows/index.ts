import { daily, defineSchedule, hourly, registerWorkflows } from "@lovable.dev/workflows-sdk";
import { musicIdentityCleanup } from "./music-identity-cleanup";
import { subscriptionCare } from "./subscription-care";

const schedule = defineSchedule({ id: "music-identity-cleanup", workflow: musicIdentityCleanup, cadence: daily({ at: [3] }), timeZone: "UTC", input: {}, overlapPolicy: "skip" });

const reminders = defineSchedule({ id: "subscription-care", workflow: subscriptionCare, cadence: hourly(), timeZone: "UTC", input: {}, overlapPolicy: "skip" });

export default registerWorkflows({ workflows: [musicIdentityCleanup, subscriptionCare], triggers: [schedule, reminders] });
