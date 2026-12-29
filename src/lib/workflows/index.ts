import { daily, defineSchedule, registerWorkflows } from "@lovable.dev/workflows-sdk";
import { musicIdentityCleanup } from "./music-identity-cleanup";

const schedule = defineSchedule({ id: "music-identity-cleanup", workflow: musicIdentityCleanup, cadence: daily({ at: [3] }), timeZone: "UTC", input: {}, overlapPolicy: "skip" });

export default registerWorkflows({ workflows: [musicIdentityCleanup], triggers: [schedule] });
