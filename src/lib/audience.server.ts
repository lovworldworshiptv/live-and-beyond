/** One scrambled key per network and day. IPv6 homes own a whole /64, so only that part counts. */
export async function networkKey(ip: string | null, day = new Date().toISOString().slice(0, 10)): Promise<string> {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("Audience counting is not configured");
  const encode = (text: string) => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey("raw", encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = await crypto.subtle.sign("HMAC", key, encode(`audience:${day}:${network(ip)}`));
  return Array.from(new Uint8Array(signed).slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function network(ip: string | null): string {
  if (!ip) return "unknown";
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const full = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return full.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}
