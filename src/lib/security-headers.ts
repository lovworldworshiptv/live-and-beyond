/** Browser rules sent with every HTML page. */
const PREVIEW_LABEL = /^(?:(?:id-preview|preview)(?:-[a-z0-9]+)?--.+|live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?|project--.+-dev)$/;
const PREVIEW_DOMAIN = /\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/;

/** Lovable shows previews inside its editor and adds its own scripts there, so only visitors' addresses get the strict rules. */
export function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return /\.lovableproject(?:-dev)?\.com$/.test(host) || (PREVIEW_DOMAIN.test(host) && PREVIEW_LABEL.test(host.split(".")[0] ?? ""));
}

export function contentSecurityPolicy({ nonce, preview }: { nonce?: string | undefined; preview: boolean }): string {
  const scripts = preview ? "'unsafe-inline' https:" : `${nonce ? `'nonce-${nonce}' ` : ""}https://www.youtube.com`;
  return [
    "default-src 'self'",
    // Lovable's analytics script is served from this site's own address.
    `script-src 'self' ${scripts}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    // Creators' streams, radio stations, covers and profile pictures live on many servers, so any secure one is allowed.
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    `connect-src 'self' https: wss://ojjcfsuqdvfgqydgtdoj.supabase.co${preview ? " ws: wss:" : ""}`,
    "worker-src 'self' blob:",
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(preview ? [] : ["frame-ancestors 'self'"]),
  ].join("; ");
}

/** The studio broadcasts through an encoder and never opens the camera or microphone, so no page needs them. */
export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";

/** Adds the headers to an HTML response; everything else passes through untouched. */
export function withSecurityHeaders(request: Request, response: Response, nonce?: string): Response {
  if (!(response.headers.get("content-type") ?? "").includes("text/html") || response.headers.has("content-security-policy")) return response;
  const preview = import.meta.env.DEV || isPreviewHost(new URL(request.url).hostname);
  const secured = new Response(response.body, response);
  secured.headers.set("Content-Security-Policy", contentSecurityPolicy({ nonce, preview }));
  secured.headers.set("Permissions-Policy", PERMISSIONS_POLICY);
  if (!preview) secured.headers.set("X-Frame-Options", "SAMEORIGIN");
  return secured;
}
