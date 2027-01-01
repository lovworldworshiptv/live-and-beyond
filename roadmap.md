# Lettflix Roadmap

## Artist, song and album pictures
- [x] Admins and artist admins add artist photo/banner, song artwork and album artwork; listener pages refresh after a save.

## Footer
- [x] Gold Platform/Creators titles, Privacy/Terms/Cookies links and Get the app button background.

## Full music player
- [x] Align the song title and artist name with the artwork’s left edge; verified at 360/394/820/1280px.
- [x] Make the whole mini-player bar open the full player; verified background clicks and independent play/size controls on phone, tablet and desktop, plus TV fixture opening and remote controls.
- [x] Rearrange full-player controls: vertical Volume before Shuffle, Queue after Repeat, and timer/share/lyrics in the three-dot menu; verified at 360/394/820/1280px and TV remote volume/menu/queue navigation. All 41 targeted regression tests pass.
- [x] Replace double right-side scrolling bars with one short movable full-player scrollbar; verified dragging and suppressed background scrolling on phone, tablet and desktop.
- [x] Refine the full player controls, show editable upcoming songs beneath them, and include the published artist biography without interrupting playback; verified at 394/618/820/1280px, with shared volume, shuffle, repeat, lyrics and minimize checks.
- [x] Adapt the queue and biography for TV remote navigation; fixture checks verified Queue focus/scroll, artist biography and Back. All 41 targeted music and remote-control tests pass; physical TV acceptance remains device testing.

## Collections cards
- [x] Match every collection poster to Africa Rising’s tilt and placement; change All channels and Browse all text to gold without moving the links.
- [x] Modernize the published homepage Collections cards with title-matched editorial images, tilted posters, gold headings and graceful phone/tablet/desktop layouts; keep collection links and uploaded-cover priority unchanged.

## Gold section titles and actions
- [x] Apply logo gold to headings and formerly solid-white action buttons, preserving maroon actions and non-button white details; verify loaded Movies Play controls and public headings at phone/tablet/desktop widths, plus TV headings.
- [x] Use gold channel names and white labels/icons on gold actions across the website and TV.

## Music sidebar and lyrics
- [x] Turn the featured banner into swipeable Sister Wisdom, Protek and LETT Music coming-soon promo slides; artist/application links and layouts verified at nine widths, with shelves below.
- [x] Design the coming-soon slide as a funky lime, purple and pink card with bold lettering, a vinyl motif and rhythm lines; no launch date or billing promise.
- [x] Add a collapsible desktop sidebar with Terms of use, Privacy policy and Feedback links; verified collapse/expand and each destination at 1280px and 1218px.
- [x] Add visible full-player lyrics access with synced/still display controls; verified real audio continuity with synced, plain-only and missing-lyrics fixtures on desktop and phone.

## LETT Music homepage update
- [x] Match full-page, mini and smallest LETT Music player modes to the Karaoke+ reference, preserving one playback session.
- [x] Add the ten requested shelves below the featured banner with modern artwork-led cards and honest empty states.
- [x] Remove Back from the LETT Music homepage only; retain it on other pages.
- [x] Verify responsive shelves at eight widths and catalogue selection tests; three player sizes kept real playback and its source/position at 390/1024/1280px.


## UI upgrade, new hero and LETT Music (9 phases, one at a time; wait for the owner's "next phase")
- [x] Phase 1: shared layout, type, shelves, cards and states across Home, Channels, Movies, Series, Podcasts, Radio, Guide, Pricing and Profile. Checked at 360/390/768/1024/1440/1920px with no sideways overflow; 185 tests pass. Direct collection links repaired.
- [x] Phase 2: quiet cinematic wide/phone banners, editable Admin phone image fields and anchors, real published channel count, Lettflix Movies 24-hour launch with Watch live and schedule links. Pre-LIMA was already removed; other settings preserved. Six widths, swipe/pause/reduced motion, Admin readback and TV remote schedule/Back verified; 188 tests pass. Trial copy corrected to three days; subscription enforcement belongs to the later billing phase.
- [x] Phase 3: LETT Music hidden and locked off; private catalogue, approval and playback rules (29 database rule tests as visitor/listener/artist/rival/admin, plus live signed-out checks); Admin → Music for artists, albums, song uploads with automatic 30-second previews, and playlists. Checked at six widths; 228 tests pass. Awaiting owner approval.
## Before Phase 7 (owner request; no billing, no launch)
- [x] 1. Record at play start whether the listener had an active PAID plan (not trial, admin or artist) on play sessions and plays. Artist earnings use only those plays.
- [ ] Owner to approve the new Pricing wording before publishing.
- [x] 2. Pricing: remove the free-trial promise, "200+ live channels" and unprovable claims until billing is live. Show the owner the wording before publishing.
- [x] 3. Artist "viewer" role sees numbers only, blocked in the database and playback facts.
- [x] 4. Team members accept an invitation before being added; never reveal whether an email has an account.
- [x] 5. "Become a LETT Music artist" link that works before launch; no dead Music menu items on the join and dashboard pages while music is off.
- [x] 6. Skip unavailable or country-blocked songs with a short message; stop after 3 failures in a row; autoplay never picks blocked songs.
- [x] 7. Count at most 5 plays per listener, per song, per day.
- [x] 8. Launch checklist: real website payment passed, artist percentage set, Free/Premium confirmed for every song, Android app ready.
- [x] Admin notifications can go to Lettflix only, LETT Music only, or both.
- [x] Published the Protek and Sister Wisdom artist pages for the owner to test (LETT Music still hidden).
- [x] Owner confirmed rights; "Soul Winning", "Zoe" (Protek) and "Vibez" (Sister Wisdom) are published inside hidden LETT Music.
- [ ] Sister Wisdom needs a second song (Epouranic has only one), and Protek and Sister Wisdom need biographies.

- [ ] Confirm account deletion end to end with a disposable account now that it also removes personal music.
- [x] LETT Music finished while hidden: listener pages, one shared player (queue, autoplay, sleep timer, timed lyrics, keyboard, lock-screen controls), artist sign-up and dashboard, approvals, lyrics timing, home layout, numbers, launch menu preview. Browser-checked end to end at six widths with sample music, then samples removed.
- [ ] LETT Music on real phones: locked-screen playback and controls on Android Chrome and iPhone Safari.
- [ ] LETT Music as an ordinary listener in the browser (30-second previews, play counts): rules are tested, but the screens need a non-admin account after launch.
- [ ] LETT Music launch waits on: four published artists with 2 songs each, and the owner saying "launch".
- [x] Showed the owner pictures of the LETT Music screens on phone and computer.
- [x] Bottom menu and top menu switch to LETT Music items inside LETT Music, with a Lettflix item to return.
- [x] Phases 1–6 audited line by line against the master prompt before Phase 7. Fixed: YouTube video not pausing or being paused by music and radio; artist-team viewers able to see drafts; song approvals hiding "Safe for Kids", credits and dates; no waiting count on Admin → Music; lyrics missing from the artist overview; square artist photos; launch preview missing the profile menu and footer; missing share pictures; Profile page load fault; small touch targets. Music, radio, live TV, film and YouTube handover checked; 250 tests pass.
- [ ] Billing (one subscription, trial, payments), royalty statements from real income, and launch. Waiting on approval.
- [x] Bottom menu: Series now shows an episode-list icon instead of sparkles; verified on phone.
- [ ] Event "Remind"/"Notify Me"/"Add" buttons have never been connected; decide whether to connect or remove them.

## TV compatibility review
- [x] Studied the full official Android TV checklist and recorded mandatory Tier 3 and optional Tier 2/1 requirements in docs/android-tv-readiness.md; native packaging cannot be added in this web-only project.
- [x] Synchronized Movies-first Live Right Now, real Trending rankings, film eligibility, programme actions and viewer CMS gates; TV stays free of mobile-download prompts and creator/admin editors.
- [x] Browser checked remote arrows/OK/Back through all populated TV sections and honest empty screens, programme focus restoration, Retry, actual fixture video pause/resume/seek, media key and latest-request takeover. Physical remote acceptance remains below.
- [x] Checked remote/source failure paths and programme layout at 720p/1080p/4K with reduced motion; catalogue/provider/auth and remote regression tests pass, non-vendor scripts parse as ES2017.
- [x] Documented VIDAA acceptance and Google TV packaging requirements.
- [ ] Native TV AAB, launcher/OS media/lifecycle/voice requirements and physical VIDAA/Google TV certification require the Android source project, signed release workflow and target devices.

## Ongoing Claude native update review
- [x] Critically audited the current in-progress Android 1.5.0 APK using decompilation, bytecode and 13 targeted static assertions; recorded confirmed link, notification, Kids, PPV, screen-protection and TV-release gaps in docs/native-app-review.md. Public download left unchanged.
- [ ] Re-audit Claude's final APK and complete physical phone/TV installation, sign-in, playback, push, PPV and remote-control acceptance; current review is static and does not approve release.

## Visitor Android downloads
- [x] Replaced the direct download with the newly supplied signed `app-release-2.apk`; its signing certificate matches the previous release, the browser download matched all 12,032,136 uploaded bytes and SHA-256, and both AppStore buttons opened the real listing. Sent the Lettflix App Update inbox/pop-up to 321 users and verified Update app opens Loveworld AppStore; no phone alerts were sent.
- [x] Download notification shows only the direct APK and Loveworld AppStore; the home-screen web-app section and Google Play button were removed, and the prompt/dialog were restyled as brand-lit glass. Verified no "home screen"/"Google Play" wording and no horizontal overflow at 320/375/390/614px.
- [x] Published the owner-supplied release APK as `Lettflix-Android.apk`; browser download matched all 11,999,328 bytes and the upload's SHA-256. Physical Android installation remains device acceptance testing.
- [x] Added prominent Loveworld AppStore and direct-APK actions to the welcome page, app dialog and shared-link pages; full labels verified without truncation.
- [x] Added a session-dismissible app prompt across website routes; verified 14 public URLs, prompt/navigation clearance and no horizontal overflow at 320/375/614px, plus desktop layouts. Nine download/handoff tests pass.

## Movie Fest programme and spotlight
- [x] Moved PRE-LIMA AWARDS WITH PASTOR CHRIS 2026 — 72 HOURS MOVIE FEST from on-demand to the Lettflix Movies schedule: 12 Dec 2026 19:00 through 14 Dec 2026 24:00 West Africa Time; linked its approved banner to the schedule.
- [x] Admins and creators can request homepage spotlights for published channel programmes, with edit/delete and Admin approval; new-request submit/delete verified at 614px and temporary content removed.
- [x] Verified creator request → Admin approval → homepage → visible channel schedule at 390/615/1280px with no overflow or runtime errors; fixed post-load schedule scrolling, and eight spotlight regression tests pass.
- [x] Moved Upper Deck Fest from Lettflix Gospel VOD to its published schedule for 13 Dec 2026, 6–10 PM WAT; its single approved homepage Watch Live banner opens `/channels/lettflix-gospel#watch`. Verified the click-through, schedule, VOD removal and no overflow/page errors at 614/1280px.
- [x] Added Creator Studio → Programme Schedule for creators and Admins to create, edit, publish and delete channel programmes; Admins can open any channel’s Studio, and a direct spotlight-form link lists published current/upcoming programmes. Verified creator publish → spotlight request and Admin create/edit/delete with temporary content at 614/1280px; 17 related tests pass and no overflow or page errors occurred.
- [x] Current published channel programmes now override manual playlist metadata on web channel cards and the channel player, matching TV. Verified Upper Deck Fest on Live Right Now, the channel directory, Lettflix Gospel player and schedule, Guide Now and TV at 614px; 22 related tests pass and no page errors occurred.

## Pay-Per-View discovery and sharing
- [x] Add separate ticket-sales start and event start, enforce sales timing in availability/order creation; verified authenticated draft save/reload, invalid date rejection and 394/614/1280px layouts. Temporary draft removed; 41 PPV tests pass.
- [x] Show approved eligible PPV events after Featured On-Demand, before channel Program Schedule, and in a Guide capsule; exact countdowns and account-returning purchase/share QR links, including TV discovery.
- [x] Verified actual event discovery, share card, account return URL, signed-in closed-sales state and 280/394/768/1280px layouts; 40 PPV tests pass. Real purchase/playback acceptance still requires configured sandbox delivery (tracked below).

## PPV enterprise security — approved implementation, phase by phase
- [x] Current continuation code: durable newest-session takeover, configured-country access checks, server-time waiting room, buyer receipts/in-app receipt alerts, balanced pending sale/refund ledger and authenticated five-minute reconciliation. Admin recovery readback verified at desktop/394/280px; provider commerce acceptance still blocked.
- [x] Phase 1 code: isolated Squad test/live credentials, 30-minute checkout reuse with one-shot initiation, dedicated two-minute return polling, durable webhook deduplication and mismatch review/audit; 37 tests pass, signed-in return denial/forged webhook checks pass. Provider acceptance remains blocked below.
- [ ] Phase 2: pending-order reconciliation, transactional ledger/refund processing and receipt delivery; provider acceptance and refund API verification required.
- [ ] Phase 3: persistent playback sessions, configured concurrency/geo rules and waiting room; policy decisions and protected test asset required.
- [ ] Phase 4: finance/payout safeguards, expanded lifecycle/pricing, DRM and operational acceptance; business policies and provider capabilities required.
- [x] User-approved database-backed limits: five checkout attempts per ten minutes; 45 confirmation checks per five minutes to accommodate the required two-minute polling flow. Concrete database limit boundary verified; no IP/device limit claimed.

## Channel Pay-Per-View — Phase 1
- [ ] Admin/CMS can fully manage pay-per-view events: create and edit events, set prices and ticket-sales windows, approve or reject channel submissions, toggle protected delivery and allowed countries, cancel or refund, and verify every action from the Admin dashboard across desktop, tablet and mobile.
- [x] Implement persisted Squad checkout, verified buyer return/signed webhook confirmation, atomic single-receipt settlement and renewable protected PPV viewer delivery; 32 tests pass and authenticated missing-order/closed-sales/forged-webhook checks pass.
- [ ] Complete real payment → protected playback → refund acceptance; blocked by missing Squad sandbox credentials, approved event and protected video asset. Live sales remain locked.
- [x] Add server-side buyer/payment/refund gates and fresh Squad verification before issuing short-lived protected playback credentials; no public-source or admin bypass.
- [x] Store Squad credentials securely using Encyclovia AI’s project-secret approach.
- [x] Verify Squad live credentials from authenticated Admin and add hosted-checkout/verification helpers matching Encyclovia; nine tests pass and phone/desktop checks pass. Test-account check rejected; no charges made.
- [x] Add PPV event homepage spotlight requests; Admin approval atomically places the event on the hero, linked to event details. Verified request → approval → homepage → event page; disabled events are filtered out.
- [x] Build and verify Admin platform/channel switches, configurable commission, Studio event drafts and approval queue. Authenticated create/submit/reload/approve verified; test content removed and switches restored off.
- [ ] Implement verified checkout, idempotent payment settlement, receipts and cancellation refunds after providers are connected.
- [ ] Implement entitlements, protected signed HLS delivery and newest-session takeover; requires a premium source with token-enforced delivery, never a public channel/YouTube URL.
- [ ] Verify buy → watch → device takeover → refund → revoked access in test mode; deliver Phase 1 demo checklist before Phase 2.
- [ ] Native/TV purchase entitlement handoff after web checkout and protected playback are verified; native billing is ported separately by Claude Code.

## Continuous playback
- [x] Add a cancellable 5–1 next-title countdown and automatic on-demand continuation on web and TV; exact timing tests and real Favour-to-Split Second playback verified, including cancellation and narrow-screen fitting.

## Playback exclusivity
- [x] On-demand videos stop live TV and radio and vice versa — last action wins via a shared player registry (web); TV app parity still open.

## Admin notifications
- [ ] Replace/verify the native Android notification handler and verify OS taps on a physical phone; Android sources were not found in this repository or by connected-project search.
- [x] Verified popup/inbox absolute channel links stay in the current app without reload, and identified Android WebView shared links open the live channel at 394px; ten destination/worker/handoff tests pass. Physical phone push remains unverified.
- [x] Admin Notifications tab: composer (title, message, image, link, audience), campaign history, in-app inbox and dismissible pop-ups.
- [ ] Phone push: Firebase connection card was cancelled — reconnect with "Include web push" to activate; opt-in controls already shipped in the bell menu and admin tab.
- [ ] Adapt viewer notifications for TV and verify admin-to-viewer delivery across screen sizes.

## Done
- [x] Make Studio thumbnails prominent when adding on-demand content: image upload/URL, full-image preview, optional cover, upload-aware Save and linked-title artwork readback.
- [x] Homepage, channels, guide, movies/series/documentaries/podcasts, radio
- [x] Auth (email, KingsChat), profile, account settings, MFA
- [x] Admin CMS (channels, titles, schedule, events, sponsors, homepage, nav)
- [x] Creator Studio: live ingest, external source, automated TV, team, analytics
- [x] Adaptive quality streaming with Quality menu and protected stream links
- [x] Netflix-style landing page, legal pages
- [x] Landing page hover effects and entrance/scroll animations

## UI/UX polish
- [x] Turn the white in the Lettflix logo (mark arc, wordmark images, text wordmarks, share card, browser icons) gold.
- [x] Match the quality icon's show/hide behaviour to the other player controls and reduce its icon size by 20%; verified hover/touch visibility, menu opening and 12.8px sizing on desktop and phone.
- [x] Put the icon-only quality control in the player's bottom control row beside volume and fullscreen; removed the visible Auto quality tab and verified the menu on desktop and phone.
- [x] Functionality audit: main public pages, footer destinations, Guide/Account/Admin tabs, game completion, movie saving and playback; reproduced defects corrected with six regression tests.
- [x] Functionality audit: authenticated Profile and Account actions and Creator setup checked; channel operations fail closed on permission errors. Live broadcasting and radio remain dependent on configured working sources.
- [x] Verify movie artwork loading and fallback recovery across movie cards and detail pages.
- [x] Make Movies fit phone and tablet screens and verify no page overflow.
- [x] Profile: natural greeting, saved activity navigation, honest account profiles, mobile layout
- [x] Studio: persistent real broadcast status, task groups, dated metrics, guided setup, mobile controls
- [x] Authenticated desktop/mobile checks: activity tabs, real movie save/remove readback, Edit profile, Studio sections, setup wizard, checklist navigation, status refresh, analytics periods; no overflow
- [x] Landing account/plans buttons, truthful supporting copy, and next-section arrow
- [x] Landing hero headline shimmer sweep; account and plans buttons grouped closely
- [x] Touch cards navigate directly; hover previews limited to fine pointers and real streams
- [x] Mobile bottom spacing and feedback placement above navigation
- [x] Swipe-snap rows with edge fades
- [x] Sticky mobile channel player during playback
- [x] Published programme Guide with Now / Next / Schedule views
- [x] Radio lock-screen controls and mini-player positioned above mobile/tablet navigation
- [x] Studio quick live/off-air status and real analytics; broadcast controls remain unchanged
- [x] Mobile account section navigation and working sign-out
- [x] Clear filter recovery across channels, movies, catalogue hubs and radio
- [x] Reminder feedback accurately says it is saved on this device
- [x] Viewing history uses playback events; removed sample previews, episodes, ratings and catalogue counts
- [x] Desktop and phone checks: landing links/arrow, filter reset, Guide views, account sections, Studio broadcast controls; no runtime errors or horizontal overflow
- [x] Footer runs to the bottom of the screen on all pages; 2-up mobile footer, legal links, dead buttons/placeholder links hidden
- [x] Modern profile header with avatar choice (male / female presets or uploaded photo), shown in the top bar and account settings
- [x] Legal pages styled with site header/footer; consistent 24px phone margins; Pricing stray divider removed
- [x] Mobile bottom nav editable from Admin CMS: add/remove tabs, label, path and icon choice (37 icons including a game console); save round-trip verified on the public phone view
- [ ] Verify successful published movie playback and Continue Watching readback — blocked by current movie source failing playback (media error 4)
- [ ] Verify device lock-screen radio controls on physical devices — browser playback, pause/resume and TV switching verified; physical lock-screen behaviour needs device testing.

## Platform protection
- [x] TV sign-in branding checked: Lettflix only, published Lovable badge already hidden; removed viewer-identity watermark component, both player integrations and its styling. TV page and movie player verified.
- [x] Block right-click, image/video dragging and save/print/view-source shortcuts
- [x] Hide video when the window loses focus or a screenshot key is pressed
- [x] Stronger screenshot/recording blocking: black video on capture shortcuts (PrintScreen, Win+Shift+S, Cmd+Shift+3/4/5, Win+Alt+R) and in-page screen sharing, warning message, no picture-in-picture or casting
- [x] Right-click and long-press menus blocked across the whole site (text fields excepted)
- [x] Copy protection: page text and pictures can't be selected or copied (form fields, copy buttons, Studio and Admin excepted)
- [ ] True screenshot/recording blocking needs DRM (Widevine/FairPlay) through the video provider — browsers cannot stop OS capture on their own

## Lettflix Games and Earn (from uploaded brief)
- [ ] Phase 1 Foundation: game colours/fonts, ticket stub, /games hub, earnings bar, nav entries
- [ ] Phase 2 Quick plays: shared stage, Trivia Blitz, LettWord, Poster Flip, Reel Runner, Tune Drop, server scoring
- [ ] Phase 3 Predict & Win: contests, slips, slip drawer, /admin/games with two-step settlement, audit log
- [ ] Phase 4 Referrals & earnings: codes/links, attribution, payment webhook, 2% commission, refunds, /earn and /earn/referrals — needs Paystack or Flutterwave
- [ ] Phase 5 Watch & earn, payouts: watch coins, tickets/draws, hold period, bank verification, withdrawals
- [ ] Phase 6 Live & social: player overlay, party rooms, leaderboards, share cards
- [ ] Phase 7 Safety: 18+ check, play limits, fraud panel, paid_entry_enabled flag (off) — needs legal sign-off

## Assets
- [x] Generate fitting editorial thumbnail fallbacks across all channel categories; preserve logos and uploaded artwork, verify image loading at 390/614/768/1280px.
- [x] Lettflix logo with transparent background (Files)
- [ ] Netflix logo file — declined: it is Netflix's trademark

- [x] Admin CMS channel editor: TV, radio and videos together; admin Open Studio + Studio channel switcher
- [x] Verified authenticated Admin/Open Studio access, all Studio sections, combined TV/radio/VOD draft save and readback, unchanged creator ownership, failed-save recovery and editor reset on channel switching; phone/tablet layouts have no horizontal overflow. Test drafts removed; 19 regression tests pass. Actual streaming still depends on working media sources.

## Requests (Nov 9)
- [ ] YouTube-free player branding — blocked by YouTube's embedded-player requirements; use an authorised direct cloud video/HLS source for a fully Lettflix player rather than masking YouTube branding.
- [x] Add on-demand YouTube, Drive/Vimeo sharing, Dropbox media and HLS link support on web and TV; HLS playback and provider-restriction fallback verified. YouTube embedding remains provider-controlled; private/expired sources and physical TV compatibility cannot be guaranteed.
- [x] Fix overlapping Continue Watching cards in Profile and shared channel/catalogue grids; preserve rail widths, fit landscape titles/badges, and reduce TV focus enlargement. Signed-in Profile with populated device history checked at 280/394/614/768/1280px; populated public catalogue and channel/library sections show no intersecting cards or horizontal page overflow. Empty sections remain empty.
- [x] Use a red pulsing dot beside radio “Now playing”, paused when playback stops and respecting reduced motion.
- [x] Show current radio song/programme prominently and add synchronized artwork-coloured volume controls on web and remote-friendly controls on TV; real song readback, 40%/20% volume and mute recovery verified at 280/394/768/1280px, TV volume decrease to 90% verified. Physical device volume behaviour remains device-dependent.
- [x] Replace radio player with podcast-style artwork, configured show title (station name fallback), actual sound-reactive microphone and vertical song ticker on web and TV; real song readback, loudness changes, pause, TV switching and 280/394/768/1280px fitting verified. Unsupported audio-analysis browsers keep a static mic without disrupting playback.
- [ ] Planned: native-style mobile experience — audit app-like navigation, touch gestures, safe areas, playback/lock-screen controls, installation, offline recovery and return-to-app continuity; distinguish browser-supported behaviour from features requiring a native app. Added to the to-do list, not part of this TV update.
- [x] Port viewer catalogue, genre/category libraries, combined TV/radio switching, radio artwork/song ticker, most-watched shelf, refreshed channel artwork, account avatars and playback fixes to the standalone TV app; signed-in radio-to-TV flow verified, remote focus and screen fitting checked. Publication and physical VIDAA testing remain separate.
- [x] Let creators and admins choose genre or category browsing for channel libraries; saved a temporary creator channel with Genres, verified viewer readback for both modes, removed the test channel, and passed three concrete filter tests.
- [x] Make narrow foldable phone views automatically use accessible icons when button labels cannot fit; seven public pages checked at 280px, channel layouts checked at 280/320/360/394/768/1280px, radio pause/resume/close and search verified without page overflow or runtime errors.
- [x] Change radio song titles to horizontal scrolling and initial capitals for every word; verified real song readback, horizontal movement, pause and reduced motion at 394/768/1280/1920px without page overflow.
- [x] Fetch current radio songs from configured metadata or the stream's own Icecast feed; verified real Lettflix Gospel playback across screen sizes. Seven regression tests pass.
- [x] Arrange Watch Live, Browse Library, Follow Channel and Notifying in an adaptive, evenly aligned mobile action grid; Share sits below and LN247's long name no longer overflows.
- [x] Check every published channel play button across desktop, tablet and mobile: all 8 feeds played at 1280/768/394px; repaired blocked taps, source-ready starts, audio HLS and retry controls; verified Watch Now navigation and radio pause/resume/TV switching. Five regression tests pass.
- [ ] Refresh Joycall TV with cinematic wide artwork like the new LXP banner; retain the complete channel identity, fill without black gaps and verify desktop, tablet and mobile.
- [ ] Refresh Healing Streams TV with cinematic wide artwork like the new LXP banner; retain the complete channel identity, fill without black gaps and verify desktop, tablet and mobile.
- [x] Remove backgrounds from Joycall, LXP, Healing Streams and Rhapsody artwork; preserve wide cards and full foreground artwork with brand-colored fill across desktop, tablet and mobile.
- [x] Use the same wide channel cards as Lettflix Gospel and LN24 International for Featured Channels, including LXP and Rhapsody; verify Joycall and Healing Streams use the same full-image fitting.
- [x] Fill viewer-facing banner frames without black gaps while keeping the entire artwork visible; use matching image fill for proportions unlike LN24 International. Verified at desktop, tablet and phone widths.
- [x] Featured On-Demand ranks published movies, podcasts and series across all channels using actual playback starts; never fill with manual featured picks.
- [x] Prevent inactivity sign-out and preserve the selected Creator Studio section on return; reproduced 30-minute sign-out, verified signed-in Radio section after reload and 31 minutes, with five regression tests.
- [x] Add "Music" as a content kind in Creator Studio and Admin CMS
- [x] Country field uses a predetermined countries list (Studio setup and Admin channel editor)
- [x] Channel page plays only one broadcast at a time (live TV or radio) with a Watch live TV / Listen to radio switcher
- [x] Radio share button with unique QR share card

- [x] Make "Notify me" and "View schedule" on channels work

- [ ] Android app: open shared /open/channel and /open/creator links in-app (handoff in docs/native-app-links.md for Claude Code)
- [x] Trending: 'In The Name Of Jesus' pinned #1; #2+ by most plays
## Squad payments connection

- [x] Connect visitor Get the app controls to Lettflix’s verified Loveworld AppStore listing; Android intent fallback uses that store and the listing’s actual package name.

- [ ] Provide deployed Squad redirect and webhook addresses once order settlement exists; clarify that the referenced Logo.dev secret is not a Squad public key.
- [x] Save Squad secret key through the secure project-secret form, matching Encyclovia AI.
- [ ] Wire Squad checkout into persisted PPV orders and atomic settlement with protected premium delivery; requires a test account for buy/watch/refund verification.
- [x] PPV admin: allowed countries as dropdown; explain Event / Protected Stream video ID in UI
- [x] Squad: adopt Encyclovia key-prefix detection (sandbox_ key on SQUAD_SECRET_KEY works for test mode)
- [x] Channel Language field: dropdown of languages (Admin editor + Studio wizard)

## Viewer profiles and bottom navigation
- [x] Fix account/viewer switching and provide obvious ways to leave profile selection or creation; allow at most seven viewing profiles.
- [x] Keep progress, likes, reminders, follows and playback preferences separate per profile; rank recommendations from that profile's actual activity.
- [x] Restrict Kids profiles to published Kids/Children-category content across discovery, search and direct playback; test boundaries and non-kids content denial.
- [x] Verify responsive CMS bottom navigation, active states and every configured destination on narrow phones, tablets and desktop.
- [x] Sent the all-user Upper Deck Fest inbox and pop-up announcement with the supplied flyer and truthful new-user rewards wording to 321 users; verified the image and Watch Now live-channel destination, with no phone alerts sent.

## LETT Music welcome, banners and separate admins
- [x] Welcome with the listener's name on the LETT Music home, like Karaoke+.
- [x] Admin manages every home banner slide (add, edit, order, hide, delete).
- [x] Coming soon card is slide no. 1.
- [x] Separate LETT Music admin from Lettflix admin; overall admin grants Lettflix, LETT Music or both, as admin or editor.
- [x] Pop-up tells the user when they switch from LETT Music to Lettflix.
- [x] Sidebar control sits in front of the LETT Music logo; closed shows only the logo mark and control, open shows the full logo; no "LETT Music" heading in the panel and its content starts level with the page.
- [x] Banner has only the previous/next arrows: no 1/3 count or dots.
- [x] Sidebar opens and closes with one smooth motion shared by the panel, page, logo and control; instant for reduced motion.
- [x] "Welcome Esteemed" uses the LETT Music red.
- [x] Modern sidebar menu icons, active page highlighted, same menu as a slide-over on phones and tablets.
- [x] Modern top menu bar: rounded menu with a gliding highlight, round search and actions, fine line once scrolled.
- [x] Keep the previous side-panel open/close icon on the sidebar control.
- [x] One arrow controls the music player size (full page, mini, smallest), following Karaoke+.
- [x] "Home" is first in the LETT Music side menu.
- [x] Music player colour follows the song or album artwork in all three sizes.
- [x] Every side menu item and every music home row ("See all") opens its own page.
- [x] Side menu order: Home, Songs, Albums, Artists, My Library, with new icons.
- [x] Bring all recent updates, including LETT Music, to the VIDAA TV version.

## Before Phase 7, second round (owner request; no billing, no launch; stop after the test results)
- [x] 1. LETT Music editors' changes to anything submitted or live wait for a LETT Music admin's approval (songs, albums, credits, lyrics, published artist pages), enforced in the database.
- [x] 2. Database tests for migration 0042 across seven roles and channels, titles, schedules, events, collections, profiles and settings; creators manage only their own channels.
- [x] 3. Launch payment check needs a confirmed subscription payment; "not done" until billing exists.
- [x] 4. A song file that fails online retries once with a new link, then skips within the 3-failure limit; offline stops with Try again.
- [x] 5. No free audio downloads; downloads are for paid subscribers in the Android app only.

## Security review before launch (no payment changes, no launch)
- [x] 1. Premium channels: stream refuses anyone without a paid plan; Free channels unchanged; Access setting in Admin.
- [x] 2. Security headers on every HTML page, checked in a browser.
- [ ] 3. No secrets tracked in git (test); ignore rules for .env.*, *.key and keystores wait on the owner, because the platform manages that file.
- [x] 4. Audience events: real targets only, limited per network.
- [x] 5. LETT Music storage confirmed private.
- [x] Uploaded list (10 items): 1-5 are the items above; 6-10 (editor approvals, access tests, subscription-only launch check, failed songs, no free downloads) were already finished and are re-tested with the full suite.
- [x] Watch hours, Featured and trending: repeated calls no longer inflate plays or watch time (limits per viewer and per signed-out network, published items only).

## Phase 7: one Lettflix subscription (closed to visitors until the owner opens it)
- [x] Espees first, following Loveworld Music Karaoke+: 5 monthly, 25 for 6 months, 50 yearly.
- [x] One subscription opens Lettflix and LETT Music; the 3-day trial opens Premium songs and channels.
- [x] Pricing, Account > Subscription, payment return page, Admin > Subscriptions, hourly rechecks and reminders.
- [x] Say "coming soon" for creators' billing.
- [x] Artist statements from confirmed income.
- [ ] Dollar cards: hidden until Squad approves USD; build renewals when it does.
- [ ] Google Play verification and app downloads: needs the owner's Google Play access.
- [x] Free or Premium for on-demand titles and radio: Premium by default, Admin picks what is Free; locks start only when plans open.
- [x] LETT Music lyrics are Premium.
- [x] Admin marks songs as a free download.
- [x] Creator contact details private; stream and Premium addresses answer only Lettflix sites.
- [ ] Owner: add .env, .env.*, *.key and *.keystore to .gitignore (Lovable manages that file).
- [ ] Owner: Espees wallet, then approve the Pricing wording and open paid plans.
- [ ] Updated Android app that opens Premium films and radio, before plans open.
- [ ] Films also in the free Lettflix Movies playlist can still be watched there; the playlist needs its own protection to lock them fully.
