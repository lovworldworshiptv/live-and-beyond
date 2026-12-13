export function appInstallPlatform(userAgent: string, touchPoints = 0): "ios" | "android" | "desktop" {
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && touchPoints > 1)) return "ios";
  return /Android/i.test(userAgent) ? "android" : "desktop";
}

/** Never offer an empty, placeholder or executable CMS link as a download. */
export function safeAppDownloadUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.href : null;
  } catch { return null; }
}