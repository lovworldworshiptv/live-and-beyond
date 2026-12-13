# Lettflix Android TV / Google TV readiness

Reviewed 13 December 2026 against https://developer.android.com/docs/quality-guidelines/tv-app-quality (updated 2 December 2026).

## Scope and release status

`public/tv/` is the standalone hosted HTML5 TV viewer, shared with VIDAA at https://lettflix.com/tv/. It is not an Android application, signed APK, Android App Bundle, or proof of Google Play acceptance. No Gradle project or Android manifest exists in this repository. The mobile release APK must not be advertised as Android TV compatible without native implementation and device acceptance.

The current web project cannot add a native application. Complete native steps in the Android source project, reusing the hosted TV viewer where appropriate. A WebView can display this viewer, but wrapping it alone does not satisfy lifecycle, media, secure credential storage, memory or store requirements.

## Shared viewer changes and checks

- Version 1.4.0: Movies leads Live Right Now; Trending uses the web public aggregate with the same editorial first title and watched-title order. Film aliases share Featured eligibility.
- Remote-only navigation: arrows, OK, Back, selectable category filters, programme schedule, account, retry; visible focus is preserved on error and returning from details.
- Current CMS catalogue changes rebuild the visible screen while preserving selected card where possible; disabled categories are excluded from shelves, search, saved list and playback entry points.
- Long programme headlines fit above actions and shelves. The 1920x1080 stage scales to 720p/1080p/4K browser viewports. Artwork and actual device overscan still require television acceptance.
- Mobile install/download prompts, creator/admin editors, phone sharing and touch-only games are not ported to the TV viewer. Account management stays on the website; PPV shows a phone QR handoff, not a simulated TV purchase or entitlement.
- Source-link parsing no longer depends on URLSearchParams; anchor parsing supports engines without URL. Non-vendor scripts parse as ES2017. This does not establish codec or vendor-engine certification.
- Playback resolution, retry and channel reload use latest-request guards. One shared TV player replaces prior playback. Failed initial source resolution retries through the resolver rather than a missing source.

## Tier 3: TV Ready (mandatory baseline)

| Criteria | Status and required native work |
| --- | --- |
| TV-LM, TV-LB, TV-BN, TV-ML | Native release required: MAIN + LEANBACK_LAUNCHER TV activity, named 320x180 xhdpi banner, at least 160x160 xhdpi icon, launcher verification. Existing VIDAA icons are not an Android manifest. |
| TV-LS, TV-PS | Signed install/startup tests; minSdkVersion 31 or lower, current Play target requirements verified separately. Run on low-end and common Android TV OS devices. |
| TV-LO, TV-OV, TV-TR | Shared landscape full-stage opaque layout checked in browser. Native activity landscape/fullscreen, overscan, video original-aspect black bars and physical TV edge testing required. |
| TV-DP, TV-DM, TV-PC, TV-PP | Shared D-pad, OK and media-key handlers exist. Native forwarding of five-way and media keys, pause/resume/seek and real remote tests required; never require Menu or a touchscreen. Live content need not seek. |
| TV-DB, TV-DL | Native Back must unwind to Android TV Home. Do not copy the web Exit confirmation/window.close behavior into Android lifecycle. For Live-tab integration implement direct Back and frictionless playback. |
| TV-MT | Declare touchscreen and unsupported hardware as not required. Set leanback support and TV activity consistently with whether the Android package also supports mobile. |
| TV-WB | Host web content inside WebView. Never launch a browser from TV. Use phone QR sign-in or contained WebView flow, including provider redirects, rather than external-browser intents. |
| TV-NP, TV-PA | Pause video when leaving foreground. If audio continues in background, implement native MediaSession/system Now Playing controls returning to a pausable player; otherwise stop/pause audio on background. Web code alone is not sufficient. |
| TV-PN | Follow resume/watch-next discovery guidelines when integrating OS resume recommendations; web Continue Watching is not an OS recommendation. |
| TV-BU, TV-BY, TV-BA | Native keep-screen-on only during user-initiated active video; release when paused/inactive. Audio-only must not prevent Ambient Mode unless the documented visual exception applies. |
| TV-ME | Measure full low-RAM process memory including graphics/file/Anon+Swap against the linked memory requirements. Test startup, long browsing, repeated playback transitions and 24-hour playback. |
| TV-G1, TV-G2, TV-G6 | Signed AAB required; Play policies, 32/64-bit support and 16 KB page-size compliance required from 1 August 2026. Audit any native dependencies; architecture requirements are not proved by web JavaScript. |
| TV-G3, TV-G4, TV-G5 | Accurate TV-specific listing, unaltered current high-resolution screenshots, review credentials in Play Console. Do not embed reviewer passwords in source. |
| TV-LG, TV-GP, TV-GC, TV-DK | Not applicable to current viewer-only release. Reassess if TV games are added. |
| TV-AP, TV-AD, TV-AU, TV-AA | Reassess any ads: all actionable advertising remote-operable, fullscreen non-video ads immediately dismissible, no non-TV app or external website destinations for relevant ad types. |
| TV-IC through TV-IX | PiP not offered by this TV release. If later enabled, implement all explicit opt-in, metadata, resource, content and no-UI restrictions. |

## Tier 2: TV Optimized (after mandatory baseline)

- TV-BP: native Baseline Profiles and startup/jank measurement.
- TV-4K: verify sharp high-resolution launcher/card assets; scaled browser screenshots alone are not native 4K certification.
- TV-CT: Cast Connect only if the mobile counterpart supports Cast; do not claim casting from existing web-player code.
- TV-LI, TV-LC: phone QR login and retained tokens in viewer; native secure credential storage/account restoration required. Provider completion and expiry tested physically.
- TV-VS: native voice input/Gboard or microphone control; current TV custom keyboard is not voice search.
- TV-VC: native MediaSession voice playback/navigation commands.
- TV-GF: not applicable without TV games.

## Tier 1: TV Differentiated (optional separate scope)

Engage SDK resume/recommendations (TV-EC/TV-ER), picture profiles (TV-PI), audio output changes (TV-AO), frame-rate matching (TV-FR), pointer/touch scrolling (TV-TO), spatial audio (TV-SA), richer accessibility/subtitle/audio-description/speed/high-contrast controls (TV-AX), and AppFunctions/in-app AI (TV-AI). Do not advertise these as shipped.

## Physical-device acceptance and release order

1. Obtain the actual Android source project and sign/release configuration, without sharing private signing keys in chat.
2. Implement native TV baseline requirements above, secure WebView/bridge origin allowlists if using hosted content, native lifecycle and media behavior. Keep provider and protected PPV gates unchanged; a QR checkout is not paid playback authorization.
3. Test on an Android TV emulator and real Google TV remote, then low-RAM 32-bit/64-bit devices and 16 KB-compatible devices; use actual supported HLS/audio codecs, source failure recovery, TV background/foreground and screen-saver behavior.
4. Test oldest supported VIDAA firmware separately: D-pad/OK/Back, QR and email auth, every configured live/radio source, seek/resume, network loss/recovery, long-session memory and overscan. HTML5/ES2017 checks do not prove hardware compatibility.
5. Supply TV AAB, banner/icon, exact current screenshots, review account and Play disclosures. Publish hosted viewer updates independently; this repository does not publish an Android TV app.

## Deliberate gaps

Physical VIDAA/Google TV testing, native packaging and signing, OS media controls/voice/background behavior, protected PPV playback, actual provider login completion, and official store/device acceptance remain unverified or blocked by native project/device/provider access. No claim of complete TV certification is made.
