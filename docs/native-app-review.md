# Claude native Android update — critical review

Reviewed snapshot: owner-uploaded `app-release-2.apk`, version **1.5.0** (`versionCode 11`), package `tv.lettflix.app`.

- Size: **12,032,136 bytes**
- SHA-256: `26adde06b777efbdd3c67ac8de476ef366c67c5ca7967e4973de00ceb23dad77`
- Release certificate SHA-256: `dd90b731331442a5bde3bbd321209dc1692e653ad9a65419172f935673649976`
- Minimum Android API 24; target API 36.
- The uploaded file did not change during this review and passed a ZIP CRC integrity check.

## Verdict

**This is not yet a completed or device-approved release.** This review is a static APK/decompilation and bytecode audit, not a substitute for the Android source review or physical-device acceptance. Thirteen targeted static assertions passed; they confirm the evidence below but do not execute the app. The public website download was deliberately left unchanged because Claude's update is still ongoing.

## Confirmed corrections needed

### 1. Full notification links do not preserve the required in-app destination — high

The native router's `z8.c.d(String)` method:

- normalizes only the exact host `lettflix.com`;
- sends `https://www.lettflix.com/...` to the browser/custom-tab launcher instead of the native channel;
- for an absolute primary-host URL, recursively routes only `Uri.getPath()`, dropping `#watch` and `#schedule`;
- correctly preserves a parsed channel anchor for a relative `/channels/<slug>#watch` or `#schedule` link.

The announcement click code (`K8.C0445p`) confirms that non-relative links use the browser launcher. This breaks the owner's notification requirement for older full links and for the `www` host.

**Required correction:** use one URI parser for every notification/deep-link entry point. Accept both `lettflix.com` and `www.lettflix.com`, reject unsafe schemes and protocol-relative URLs, route trusted paths internally, and preserve the fragment. Apply it on cold start and `MainActivity.onNewIntent`.

**Acceptance tests:**

- `/channels/lettflix-gospel#watch` opens Gospel and starts live playback.
- `https://lettflix.com/channels/lettflix-gospel#watch` does the same.
- `https://www.lettflix.com/channels/lettflix-gospel#schedule` opens Gospel's schedule inside the app.
- Repeat each as cold start, warm start, and while another channel is playing; the latest action must win.
- External HTTPS links may open externally; `javascript:`, `data:`, malformed and protocol-relative links must not execute.

### 2. Verified Android App Links are still not active — high for link reliability

At review time, both endpoints returned **HTTP 404**:

- `https://lettflix.com/.well-known/assetlinks.json`
- `https://www.lettflix.com/.well-known/assetlinks.json`

The APK declares `autoVerify=true` for both hosts, but website association is missing. Direct opening from browser links therefore cannot be claimed as verified.

**Required correction:** publish valid association JSON for both hosts for package `tv.lettflix.app` and the release fingerprint above, then verify with Android's App Links tooling and real devices. Keep the existing `lettflix://` fallback.

### 3. The update announcement has the wrong button label — medium

The announcement pop-up content (`x8.t`) hardcodes **Watch Now**. There is no **Update app** label in that component, so the Loveworld AppStore update announcement still appears as a viewing action.

**Required correction:** mirror the web rule: trusted Loveworld AppStore destinations use **Update app**; ordinary content destinations use **Watch Now**. Add tests for the store listing and a channel announcement.

### 4. Native phone push is not implemented in this APK — high if phone alerts are expected

The APK contains no Firebase SDK package tree, no `FirebaseMessagingService`, and no messaging-service declaration in the manifest. In-app inbox items, realtime announcements and local reminder/download notifications are present, but those are not Android OS push notifications.

**Required correction:** add the native push stack, register device tokens with the existing backend, handle token refresh, and build notification taps as explicit intra-app intents handled by both cold start and `onNewIntent`. The backend push provider must also be connected. Do not report phone delivery until an actual OS notification arrives and opens the correct screen on a physical phone.

### 5. Kids-category matching is case-sensitive — medium

The shared Kids helper (`o8.p`) constructs:

```text
\b(kid|kids|child|children|childrens)\b
```

without `IGNORE_CASE` and without normalizing to lowercase. Thus `Kids`, `KIDS` or `Children` do not match the same rule as lowercase values. Current behaviour fails closed for those legitimate Kids categories, causing an incorrectly empty catalogue rather than exposing adult content.

The good news is that the same helper is used for catalogue filtering and direct channel/title lookup, and the playback repository rejects a missing/denied title. Per-profile database keys also separate progress, My List, likes, reminders and follows.

**Required correction:** use `RegexOption.IGNORE_CASE` or lowercase with `Locale.ROOT` before matching. Test `kids`, `Kids`, `KIDS`, `Children`, `Children's`, unrelated categories, direct title playback and direct channel playback.

### 6. Pay-Per-View is discovery-only in this snapshot — high for feature-parity claims

`PpvEventDto` and public event discovery are present. No native Squad checkout, buyer-order verification, entitlement/order flow, protected-playback token renewal, or viewer-session takeover calls were found in the app code.

**Required correction:** either implement the complete native flow against the authenticated server functions or explicitly hand off to web checkout with a safe return path and restored sign-in. Never treat a public channel/source URL as paid-access proof, and never display simulated purchase success. Real payment, protected playback, refund/revocation and device takeover remain acceptance tests.

### 7. Google TV / remote-control readiness remains unproven — release gap, not a confirmed crash

Positive manifest foundations exist: Leanback launcher, TV banner, optional touchscreen, and arm64-v8a, armeabi-v7a, x86 and x86_64 native libraries. However, no app-specific D-pad, Enter, media-key, focus-requester or focus-properties handling was found in the reviewed app packages. Compose/platform defaults may provide some focus behaviour, but that is not evidence of seamless remote navigation.

**Required correction:** exercise every row, tab, dialog, Retry action and player control with a remote. Add explicit focus restoration and media/DPAD handling where platform defaults are insufficient. Google TV distribution still requires the signed TV-ready Android App Bundle and device/store checks; the phone APK alone is not certification.

### 8. One native web screen is outside screenshot/recording protection — medium

`MainActivity`, `PlayerActivity` and `KingsChatActivity` set `FLAG_SECURE`. The new `WebPageActivity` does not. If that activity displays Lettflix/account/content pages, screenshots and recordings are permitted there despite the rest of the native protection.

**Required correction:** apply the same secure-window policy to every Lettflix-owned screen, including fallback web content. External browser/custom-tab content cannot be protected by the app's window flag, so do not claim universal screenshot prevention.

## Positive implementation evidence

- Seven stored device viewing profiles are enforced; the account profile remains separate.
- Profile switching bytecode is valid; an apparent Java decompiler branch problem was checked and rejected as a false finding.
- Watch progress, likes, lists, reminders and follows use profile-scoped local storage keys.
- Per-profile recommendation and Continue Watching sections are present.
- Relative channel links preserve `#watch` and `#schedule`.
- A distinct Games controller icon is selected for the Games bottom-menu destination.
- Offline/catalogue support includes a Room database, a 50 MB HTTP cache, six-hour background catalogue sync, media stream caching and native downloads.
- Backup is disabled, cleartext traffic is disabled, and no privileged service-role/private-key/secret-marker content was found in the scanned decompiled source/resources.
- The main, playback and KingsChat screens use `FLAG_SECURE`.

## Final acceptance still required

Repeat this review against Claude's final APK and compare its version code, hash and signing certificate. Then test on physical Android phones and target VIDAA/Google TV devices:

1. Upgrade install over the previous signed release without data loss.
2. Email/KingsChat sign-in, sign-out, token refresh and return to the requested destination.
3. All seven-profile operations, Kids direct-link denial and per-profile recommendation separation.
4. Cold/warm notification and shared-link taps for both website hosts and all anchors.
5. Real OS push arrival, token refresh and correct native destination.
6. Live TV, radio, HLS, YouTube/Vimeo/cloud links, exact resume, retry, last-action-wins and background/lock-screen behaviour.
7. Real PPV test purchase → protected playback → second-device takeover → refund/revocation.
8. Offline recovery, repeat-visit cache freshness, downloads and low-storage behaviour.
9. Complete remote-only navigation and playback on each target TV family.

Until those checks pass, describe this as an **in-progress build with confirmed fixes still required**, not a finished native update.
