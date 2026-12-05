export const CREATOR_CATEGORIES = [
  "Sports", "News", "Entertainment", "Christian Living", "Music",
  "LoveWorld", "Education", "Lifestyle", "Kids & Family", "Podcasts", "Movies & Series",
] as const;

export type CreatorApplicationInput = { channel_name: string; category: string; description: string };

/** Returns an error message, or null when the application details are complete. */
export function validateCreatorApplication(v: CreatorApplicationInput): string | null {
  if (v.channel_name.trim().length < 2) return "Enter your proposed channel name";
  if (v.channel_name.trim().length > 80) return "Channel name must be 80 characters or fewer";
  if (!v.category) return "Choose a content category";
  if (v.description.trim().length < 20) return "Describe your channel in at least 20 characters";
  if (v.description.trim().length > 1000) return "Description must be 1000 characters or fewer";
  return null;
}
