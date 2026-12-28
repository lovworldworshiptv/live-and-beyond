import { describe, expect, it } from "vitest";
import { ANDROID_APK_DOWNLOAD, canDownloadAndroidApk, formatAppDownloadSize, shouldShowAppDownloadPrompt } from "./app-download";

describe("direct Android app download", () => {
  it("uses the uploaded release APK through the same-origin asset download URL", () => {
    expect(ANDROID_APK_DOWNLOAD.url).toMatch(/^\/__l5e\/assets-v1\/.+\/lettflix-android\.apk$/);
    expect(ANDROID_APK_DOWNLOAD.filename).toBe("Lettflix-Android.apk");
    expect(ANDROID_APK_DOWNLOAD.contentType).toBe("application/vnd.android.package-archive");
    expect(ANDROID_APK_DOWNLOAD.size).toBe(12032136);
  });

  it("offers the APK on Android and desktop but not as an iPhone download", () => {
    expect(canDownloadAndroidApk("android")).toBe(true);
    expect(canDownloadAndroidApk("desktop")).toBe(true);
    expect(canDownloadAndroidApk("ios")).toBe(false);
  });

  it("shows visitors a concise, accurate download size", () => {
    expect(formatAppDownloadSize(ANDROID_APK_DOWNLOAD.size)).toBe("12 MB");
    expect(formatAppDownloadSize(0)).toBe("APK");
  });

  it("keeps the floating app prompt off the home page but available elsewhere", () => {
    expect(shouldShowAppDownloadPrompt({ pathname: "/", dismissed: false, installed: false })).toBe(false);
    expect(shouldShowAppDownloadPrompt({ pathname: "/movies", dismissed: false, installed: false })).toBe(true);
    expect(shouldShowAppDownloadPrompt({ pathname: "/channels/lettflix-movies", dismissed: false, installed: false })).toBe(true);
  });

  it("stays hidden after dismissal or inside the installed app", () => {
    expect(shouldShowAppDownloadPrompt({ pathname: "/movies", dismissed: true, installed: false })).toBe(false);
    expect(shouldShowAppDownloadPrompt({ pathname: "/movies", dismissed: false, installed: true })).toBe(false);
  });
});
