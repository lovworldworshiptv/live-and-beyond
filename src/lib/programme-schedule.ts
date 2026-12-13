export type ProgrammeScheduleInput = {
  title: string;
  startsAt: string;
  endsAt: string;
};

export function validateProgrammeSchedule(input: ProgrammeScheduleInput): string | null {
  if (!input.title.trim()) return "Add a programme title";
  if (!input.startsAt || !input.endsAt) return "Add both the start and end times";
  const starts = new Date(input.startsAt).getTime();
  const ends = new Date(input.endsAt).getTime();
  if (!Number.isFinite(starts) || !Number.isFinite(ends)) return "Enter valid start and end times";
  if (ends <= starts) return "The end time must be after the start time";
  return null;
}

export function toProgrammeDateTimeLocal(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
