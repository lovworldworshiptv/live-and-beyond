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
