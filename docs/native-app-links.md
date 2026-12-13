# Lettflix Android app — shared links handoff

Every channel and creator account has a unique share link (also encoded in the share-card QR code):

- Channel: `https://lettflix.com/open/channel/<channel uuid or slug>`
- Creator: `https://lettflix.com/open/creator/<creator user uuid>`

## What the web page does
1. Opened inside the app (user agent contains `LettflixApp`): shows content, no redirect.
2. Android browser: immediately fires
   `intent://open/<type>/<id>#Intent;scheme=lettflix;package=tv.lettflix.app;S.browser_fallback_url=<configured store URL>;end`
   - App installed -> Android opens the app with `lettflix://open/<type>/<id>`.
   - App missing -> browser goes to the configured store link (Google Play if set, otherwise Loveworld AppStore).
3. Buttons: Open in app, direct Android APK, Google Play when configured, Loveworld AppStore, Continue on web.

Scheme, package ID and store links are editable in Admin -> Audience -> Phone app links (stored in `cms_settings` key `appLinks`).

## Android app tasks
1. Add an intent filter for `lettflix://open/...` (scheme `lettflix`, host `open`) and route:
   - `/channel/<id>` -> channel screen (id may be a uuid or slug).
   - `/creator/<id>` -> creator screen (list their published channels).
2. Recommended: Android App Links for `https://lettflix.com/open/*` (`autoVerify`). Then provide the package name and the release SHA-256 signing fingerprint so the website can publish `/.well-known/assetlinks.json`.
3. Append `LettflixApp` to the WebView / HTTP user agent so the site knows it is inside the app.
4. Analytics parity: call the same events as the web (`audience_events` via the site's `recordAudienceEvent` server function, kinds `visit`, `click`, `stream`, `share_open`; services `tv`, `radio`, `vod`, `podcast`). Location is filled in server-side.
5. Make sure the package ID matches the value in Admin. The published Loveworld AppStore listing identifies it as `tv.lettflix.app`; native intent filters still need device verification.

## Visitor downloads
- The public welcome page and shared-link page show both direct-APK and Loveworld AppStore actions. The site header/footer app dialog offers the same choices, and a session-dismissible prompt is mounted across website routes.
- The owner-supplied `app-release.apk` is served as `Lettflix-Android.apk` through the Lovable asset URL referenced by `src/assets/lettflix-android.apk.asset.json`; its displayed size is 12 MB. Replace that asset pointer and the size assertion in `src/lib/app-download.test.ts` together for future releases.
- The configured Loveworld AppStore listing is `https://web.lwappstore.com/single/app/lW-APP-Y26-YN4356`. The store asks visitors to log in before downloading.
- Home-screen web-app installation is presented separately from the native Android download. No offline app-shell worker is added. Physical Android installation still requires device acceptance testing.

## Notification taps (Android handoff still needs native verification)
- New website-issued push messages send a local `data.path`, for example `/channels/lettflix-movies#watch`, rather than an absolute website URL.
- The Android notification click handler must open its own activity/channel destination with this path, not use a generic browser `ACTION_VIEW` for every URL. Handle both cold starts and `onNewIntent` when the app is already open.
- Existing notifications may still contain `https://lettflix.com/channels/lettflix-movies`; normalize trusted Lettflix domains to the same local destination in the native handler. Preserve `#watch` and `#schedule`.
- The website inbox and popup now use internal router navigation for trusted Lettflix links. `/open/channel/<id>` opens its resolved channel directly when the WebView identifies itself as `LettflixApp`; Android browser handoff no longer depends on a configured store URL.
- The Firebase web messaging worker reuses and focuses an existing Lettflix window on notification taps, preserving channel paths and anchors; when no window exists it opens the same-origin destination. This handles web/home-screen notifications, not a separately compiled Android app's click handler.
- Verified HTTPS Android App Links still require the actual release package and SHA-256 signing fingerprint, plus matching native intent filters. These cannot be inferred from the website defaults; no association file has been fabricated.
