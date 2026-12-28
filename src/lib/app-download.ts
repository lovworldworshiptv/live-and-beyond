import apkAsset from "@/assets/lettflix-android.apk.asset.json";

export type AppDownloadPlatform = "ios" | "android" | "desktop";

export const ANDROID_APK_DOWNLOAD = {
  url: apkAsset.url,
  filename: "Lettflix-Android.apk",
  size: apkAsset.size,
  contentType: apkAsset.content_type,
} as const;

export function canDownloadAndroidApk(platform: AppDownloadPlatform): boolean {
  return platform !== "ios";
}

export function formatAppDownloadSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "APK";
  const megabytes = bytes / 1_000_000;
  return `${megabytes >= 10 ? Math.round(megabytes) : megabytes.toFixed(1)} MB`;
}

/** The floating app prompt never appears on the home page, after dismissal, or inside the installed app. */
export function shouldShowAppDownloadPrompt(options: {
  pathname: string;
  dismissed: boolean;
  installed: boolean;
}): boolean {
  if (options.dismissed || options.installed) return false;
  return options.pathname !== "/";
}
