<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Public discovery lists must use published CMS rows and published schedule entries, never seed catalog fallbacks, so empty catalogues stay honest.
- Channel library filter mode is persisted on the channel; genre options derive from published title genre values and category options from content kinds, sharing one tested filter helper.
- AdaptiveControls measures in-flow command content only; overflow fallback uses one tested fit helper and keeps accessible names, preventing label flicker.
- Radio metadata polls the configured provider or the stream's own Icecast status feed, matches the playing mount and preserves manual metadata; song scrolling respects reduced motion so live titles stay truthful and accessible.
- Featured On-Demand reads the narrow public aggregate RPC for platform-wide playback starts; raw viewer analytics stay private, and native media playing events count once per loaded title using CMS UUIDs rather than slugs.
- Movie artwork uses MovieArtwork to try the same title's alternate image then a bundled brand fallback; never substitute another title's artwork when a URL fails.
- Viewing progress comes from media playback events, never card navigation, so Continue Watching is real.
- Creator Studio overview reuses the analytics panel, never simulated statistics, so both share one source.
- Profile resolves device-saved IDs against published CMS content and shows only the authenticated account profile; this avoids invented personalization and family accounts.
- Studio status reads persisted channel/input state, never changing broadcast lifecycle; transient Starting comes from the broadcast action.
- Device personalization writes happen outside React state updaters, so render replay cannot toggle twice.
- Mobile bottom clearance is CSS-driven by `data-bottom-nav`, `data-radio-player` and `data-site-footer` in styles.css; the footer absorbs nav clearance so pages end flush with no strip below it.
- Account avatars live in `profiles.avatar_url` as a preset key (`preset:male`/`preset:female`) or a signed URL to the private `avatars` bucket (`<user id>/` folder); resolve through `src/lib/account-profile.ts` so header, Profile and Account stay in sync.
- Copy/selection blocking lives in ContentProtection; Studio/Admin routes, form fields and [data-allow-copy] are exempt so creators can copy keys and IDs, and in-app copy buttons use the Clipboard API so they keep working.
- Browser/app icons are static files in `public/` derived from the `lettflix-icon` asset; regenerate them together when the logo changes so every surface shares one mark.
- Video players expose only the browser's native fullscreen button (beside volume), by user choice; no custom overlay button and no forced redirect to the frame, which caused fullscreen drop-outs. Double-click still uses `usePlayerFullscreen` on the frame.
- Video frames share viewport-constrained 16:9 sizing through data-video-player; contain playback without cropping, while audio frames retain their own proportions.
- Live provider operations must call the existing channel-management permission function before external side effects; preserve owner, team and admin access and fail closed on lookup errors.
- Account security actions use verified Auth requests; unavailable features never display simulated success.
- Channel thumbnails use ChannelArtwork to contain the entire foreground image over a full-frame softened copy of the same artwork, avoiding letterbox gaps without cropping logos; recover failed URLs with category-matched editorial artwork that never implies a real current programme.
- Background-removed channel art replaces only its matching CMS image; later CMS uploads win.
- Channel overview shelves and libraries share the published CMS library fetch, combining channel_id uploads with curated slug links and deduplicating titles, so creator-published movies appear without manual linking.
- The VIDAA TV app in `public/tv/` remains self-contained and excluded from web lint/bundling; update its ES2017 sources for viewer parity and test them via a VM/browser so older TV browsers and remote navigation remain supported. `src/server.ts` short-circuits `/tv` before app routes; TV KingsChat behaviour is opt-in via `device: "tv"` or `/tv/` return_path, leaving web and Android flows unchanged.
- TV radio metadata and web radio metadata share a server-only resolver; the public TV endpoint accepts a validated channel UUID and reads only enabled radio on published, non-deleted channels so no private station data is exposed.
- Admins open any creator's Studio via /studio?channel=<id>; edits keep the channel's original creator_id so ownership never transfers to the admin.
- Channel configuration saves await channel, service and radio writes before success; Studio editors reset on channel changes so drafts cannot cross workspaces.
- Auth token refresh retains same-user identity and role state without inactivity timers; Studio sections live in validated URL search parameters so tab return and reload preserve the workspace location.
- Shared media attachment starts video and audio after source readiness, retries muted only for autoplay-policy rejection, and exposes source failures with a tappable retry; decorative player overlays must not intercept playback taps.
- Radio microphone size follows captured playback RMS, never simulated beats, plus a steady artwork-coloured on-air ripple while playing; enable anonymous CORS only on verified compatible feeds, leaving unsupported streams audible with a static mic.
- Radio volume controls operate on the shared playback element so full and compact players stay synchronized; TV uses remote-focusable volume steps.
- Hero is admin-only; channels request via hero_requests.
- Homepage slide artwork and default Watch Now links use the same CMS title slug so both open the same on-demand video.
- On-demand continuation uses real ended events and a cancellable five-second countdown, selecting playable published catalogue titles; new titles start at zero and switching media cancels pending continuation so the latest viewer action wins.
- PPV preparation uses authenticated server functions and private manager-scoped tables; database triggers enforce admin-only approval/commission and immutable ownership. Approval never opens sales before verified checkout and token-enforced premium delivery exist, so public channel sources cannot bypass paid access.
- Squad uses the server-only project secret, hosted checkout in exact kobo, raw-body HMAC-SHA512 and API re-verification; select test/live explicitly rather than deriving environment from a secret. Helpers do not open sales without persisted orders, atomic settlement and protected delivery.
- PPV playback uses buyer-scoped orders, fresh Squad verification and service-only revocation gates before/after signing; only requireSignedURLs assets receive 60-second credentials, so unpaid/refunded orders and public sources cannot grant access.
- PPV checkout persists immutable orders before Squad initiation; signed webhooks and buyer returns share atomic idempotent receipt settlement. Admins open test or live sales per event via the protected-delivery settings; viewer token renewal fails closed.
- PPV checkout uses a server-fixed return URL, isolated sandbox secrets, a 30-minute order reuse window and durable one-shot initiation claim; verified webhook hashes deduplicate completed events while unfinished attempts retry atomic settlement.
- PPV sessions use durable order-locked newest-session takeover with fail-closed renewal and country checks; financial receipts insert balanced pending entries and refund reversals transactionally, never available payout balances.
- PPV platform settings reads require admin or existing non-deleted channel-management access, preserving Studio configuration while denying ordinary viewers.
- Viewer pages share styles.css utilities (`page-shell`, `section-gap`, `type-*`, `grid-*`) plus `Row`, `TitleCard` and `page-parts`; add variants there, not per page, so pages stay identical.
- Tall title cards show wide artwork whole over its softened copy, so landscape uploads are never cropped.
- LETT Music tables (`music_*`) hold review rules in database triggers and visibility in `music_public_*_ids()`; browsers never read `music_track_files` or the `music-audio` bucket, so hidden or premium audio cannot leak.
- All music playback goes through `canPlayMusic`; `music-rules.test.ts` runs the real migration in PGlite, so extend it with every music access change.
