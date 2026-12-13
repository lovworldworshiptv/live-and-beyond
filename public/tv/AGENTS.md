# Standalone TV viewer

- Keep all viewer scripts ES2017 and avoid newer unguarded browser APIs because supported VIDAA firmware varies.
- Use TV catalogue selectors for channel priority, real public ranking order and category feature gates, so discovery and playback do not disagree.
- Keep retry controls remote-focusable and re-resolve failed initial sources; use request generations so stale asynchronous playback cannot replace the latest viewer action.
- Keep mobile installation prompts and creator/admin editing outside TV; Android TV lifecycle, launcher and media controls belong in its native source project, not a claimed web-only certification.
- Version changed runtime scripts in index.html to invalidate long-lived TV caches.
