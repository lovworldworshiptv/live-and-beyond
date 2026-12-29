import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { networkKey } from "./audience.server";
import { renderErrorPage } from "./error-page";
import { contentSecurityPolicy, isPreviewHost, PERMISSIONS_POLICY } from "./security-headers";

describe("page security headers", () => {
  it("treats only Lovable previews as previews", () => {
    for (const host of ["id-preview--0069efa5-1df0-4eca-a29a-4ca5177b0ac6.lovable.app", "preview--lettflix.lovable.app", "abc.lovableproject.com"]) expect(isPreviewHost(host), host).toBe(true);
    for (const host of ["lettflix.com", "www.lettflix.com", "lettflix.lovable.app", "id-preview--x.evil.com"]) expect(isPreviewHost(host), host).toBe(false);
  });
  it("runs only this site's own scripts and can't be framed by other sites", () => {
    const policy = contentSecurityPolicy({ nonce: "abc", preview: false });
    expect(policy).toContain("script-src 'self' 'nonce-abc' https://www.youtube.com;");
    expect(policy).toContain("frame-ancestors 'self'");
    expect(renderErrorPage()).not.toMatch(/<script|\son\w+=/);
  });
  it("gives the TV app's page the same rules", () => {
    const file = readFileSync("public/_headers", "utf8");
    expect(file.split(`Content-Security-Policy: ${contentSecurityPolicy({ preview: false })}\n`)).toHaveLength(3);
    expect(file).toContain(`Permissions-Policy: ${PERMISSIONS_POLICY}`);
  });
});

describe("files in the code repository", () => {
  const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
  it("never include private environment or key files", () => {
    expect(tracked.filter((file) => file !== ".env" && /(^|\/)\.env(\.|$)|\.(key|pem|p12|pfx|jks|keystore)$/i.test(file))).toEqual([]);
  });
  it("keep only publishable values in .env", () => {
    const names = tracked.includes(".env") ? readFileSync(".env", "utf8").split("\n").flatMap((line) => /^\s*([A-Z_]+)\s*=/.exec(line)?.[1] ?? []) : [];
    expect(names.filter((name) => !/^(VITE_)?SUPABASE_(URL|PROJECT_ID|PUBLISHABLE_KEY)$/.test(name))).toEqual([]);
  });
  it("never contain a service-role key, payment secret or private key", () => {
    const secret = /sb_secret_[A-Za-z0-9_-]{8}|sandbox_sk_[a-f0-9]{16}|\bsk_(?:live|test)_[A-Za-z0-9]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:SQUAD|ESPEES)[A-Z_]*\s*[=:]\s*["']?[A-Za-z0-9_-]{16}/;
    const serviceToken = (text: string) => (text.match(/eyJ[\w-]+\.eyJ[\w-]+/g) ?? []).some((token) => Buffer.from(token.split(".")[1] ?? "", "base64url").toString().includes("service_role"));
    const leaks = tracked.filter((file) => /\.(tsx?|jsx?|json|sql|md|html|toml|txt|ya?ml|css)$|(^|\/)\.env/.test(file) && file !== "src/lib/security.test.ts").filter((file) => {
      let text = "";
      try { text = readFileSync(file, "utf8"); } catch { return false; }
      return secret.test(text) || serviceToken(text);
    });
    expect(leaks).toEqual([]);
  });
});

describe("network key", () => {
  it("hides the address and stays the same for one network on one day", async () => {
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ??= "test-only";
    const day = "2026-12-29", key = await networkKey("203.0.113.9", day);
    expect(key).toMatch(/^[a-f0-9]{32}$/);
    expect(await networkKey("203.0.113.9", day)).toBe(key);
    expect(await networkKey("203.0.113.10", day)).not.toBe(key);
    expect(await networkKey("2001:db8:1:2::5", day)).toBe(await networkKey("2001:db8:1:2:9:8:7:6", day));
    expect(await networkKey("2001:db8:1:3::5", day)).not.toBe(await networkKey("2001:db8:1:2::5", day));
  });
});
