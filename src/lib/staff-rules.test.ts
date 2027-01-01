import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

/** Replays every migration the live database has had, then acts as each kind of person. */
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const people = { visitor: null, viewer: id(1), creator: id(2), otherCreator: id(3), lettflixEditor: id(4), lettflixAdmin: id(5), musicAdmin: id(6), overallAdmin: id(7), musicEditor: id(8) } as const;
type Person = keyof typeof people;
const everyone = Object.keys(people) as Person[];
const OVERALL: Person[] = ["overallAdmin"], ADMINS: Person[] = ["lettflixAdmin", ...OVERALL], STAFF: Person[] = ["lettflixEditor", ...ADMINS];
const [MINE, THEIRS] = [id(11), id(12)];
/** One-off data repair for a real person's application; it has no rules in it and needs that account. */
const DATA_ONLY = "0031_restore_truth_podcast_application.sql";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE ROLE supabase_auth_admin; CREATE ROLE authenticator; CREATE ROLE sandbox_exec;
    CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA extensions; GRANT USAGE ON SCHEMA auth, storage, public TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;
    CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text, raw_user_meta_data jsonb DEFAULT '{}', raw_app_meta_data jsonb DEFAULT '{}', email_confirmed_at timestamptz DEFAULT now(), created_at timestamptz DEFAULT now());
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean DEFAULT false, file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text, owner uuid, owner_id text, metadata jsonb); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY; GRANT ALL ON storage.objects TO anon, authenticated;
    CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
    CREATE PUBLICATION supabase_realtime;`);
  for (const dir of ["supabase/migrations", "drizzle/migrations"]) for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql") && f !== DATA_ONLY).sort()) await db.exec(readFileSync(`${dir}/${file}`, "utf8"));
  const users = Object.entries(people).flatMap(([name, uid]) => (uid ? [`('${uid}', '${name}@x.co')`] : []));
  await db.exec(`
    INSERT INTO auth.users (id, email) VALUES ${users.join()};
    INSERT INTO profiles (id) SELECT id FROM auth.users ON CONFLICT DO NOTHING;
    DELETE FROM user_roles;
    INSERT INTO user_roles (user_id, role) VALUES ('${people.viewer}', 'viewer'), ('${people.creator}', 'creator'), ('${people.otherCreator}', 'creator'), ('${people.lettflixEditor}', 'lettflix_editor'), ('${people.lettflixAdmin}', 'lettflix_admin'), ('${people.musicAdmin}', 'music_admin'), ('${people.musicEditor}', 'music_editor'), ('${people.overallAdmin}', 'admin');
    INSERT INTO cms_channels (id, slug, name, creator_id, is_published) VALUES ('${MINE}', 'mine', 'Mine', '${people.creator}', false), ('${THEIRS}', 'theirs', 'Theirs', '${people.otherCreator}', false);
    INSERT INTO cms_titles (id, slug, title, channel_id, is_published) VALUES ('${id(21)}', 't-mine', 'T', '${MINE}', false), ('${id(22)}', 't-theirs', 'T', '${THEIRS}', false);
    INSERT INTO cms_schedule (id, channel_id, program_title, starts_at, ends_at, is_published) VALUES ('${id(31)}', '${MINE}', 'P', now(), now() + interval '1 hour', false), ('${id(32)}', '${THEIRS}', 'P', now(), now() + interval '1 hour', false);
    INSERT INTO cms_events (id, slug, name, starts_at, is_published) VALUES ('${id(41)}', 'e', 'E', now(), false);
    INSERT INTO cms_collections (id, slug, name, is_published) VALUES ('${id(51)}', 'c', 'C', false);
    INSERT INTO cms_settings (key, value) SELECT k, '{}' FROM unnest(ARRAY['nav','hero','footer','bottomNav','appLinks','features','musicHome','musicRoyalties','musicLaunch']) k ON CONFLICT (key) DO NOTHING;`);
}, 120_000);

/** True when the database lets this person do it to at least one row. Every try is undone. */
async function can(person: Person, sql: string): Promise<boolean> {
  const uid = people[person];
  await db.exec(`BEGIN; SET LOCAL request.jwt.sub = '${uid ?? ""}'; SET LOCAL ROLE ${uid ? "authenticated" : "anon"};`);
  try { return (await db.query(sql)).rows.length > 0; }
  catch (e) { if (/row-level security|permission denied|Only a Lettflix admin|Only the overall admin/.test((e as Error).message)) return false; throw e; }
  finally { await db.exec("ROLLBACK"); }
}
async function who(sql: string) { const out: Person[] = []; for (const p of everyone) if (await can(p, sql)) out.push(p); return out; }
const sorted = (list: Person[]) => everyone.filter((p) => list.includes(p));

const HOUR = "now(), now() + interval '1 hour'";
const rules: [string, string, Person[]][] = [
  ["see a hidden channel", `SELECT 1 FROM cms_channels WHERE id = '${MINE}'`, ["creator", ...STAFF]],
  ["open a channel in their own name", "INSERT INTO cms_channels (slug, name, creator_id) VALUES ('new', 'N', auth.uid()) RETURNING 1", ["creator", "otherCreator", ...ADMINS]],
  ["edit a channel", `UPDATE cms_channels SET name = 'x' WHERE id = '${MINE}' RETURNING 1`, ["creator", ...ADMINS]],
  ["make a channel Premium", `UPDATE cms_channels SET access = 'premium' WHERE id = '${MINE}' RETURNING 1`, ADMINS],
  ["read hidden stream addresses", "SELECT 1 FROM channel_private_streams", []],
  ["read or change play limits", "SELECT 1 FROM audience_secret", []],
  ["raise a play limit counter", "SELECT audience_hit('me', 'x', now())", []],
  ["record a view directly", "SELECT 1 WHERE record_audience_event('me', 'visit', 'channel', 'mine')", []],
  ["make a title Free", `UPDATE cms_titles SET access = 'free' WHERE slug = 't-mine' RETURNING 1`, ADMINS],
  ["read hidden video and radio addresses", "SELECT 1 FROM private_addresses", []],
  ["change several items' access at once", "SELECT 1 WHERE set_content_access('title', ARRAY[]::uuid[], 'free') = 0", ADMINS],
  ["open subscription settings", "SELECT billing_admin_overview()", OVERALL],
  ["read payments", "SELECT 1 FROM billing_orders", []],
  ["change someone's plan directly", `INSERT INTO billing_subscriptions (user_id) VALUES ('${id(1)}') RETURNING 1`, []],
  ["ask the server's payment functions", `SELECT billing_settle_order('${id(1)}', '${id(1)}', 'x', 1, 'ESP')`, []],
  ["delete a channel", `DELETE FROM cms_channels WHERE id = '${MINE}' RETURNING 1`, ["creator", ...ADMINS]],
  ["see a hidden title", `SELECT 1 FROM cms_titles WHERE slug = 't-mine'`, ["creator", ...STAFF]],
  ["add a title", `INSERT INTO cms_titles (slug, title, channel_id) VALUES ('new', 'N', '${MINE}') RETURNING 1`, ["creator", ...STAFF]],
  ["add a title to no channel", `INSERT INTO cms_titles (slug, title) VALUES ('new', 'N') RETURNING 1`, STAFF],
  ["edit a title", `UPDATE cms_titles SET title = 'x' WHERE slug = 't-mine' RETURNING 1`, ["creator", ...STAFF]],
  ["delete a title", `DELETE FROM cms_titles WHERE slug = 't-mine' RETURNING 1`, ["creator", ...ADMINS]],
  ["see a hidden programme", `SELECT 1 FROM cms_schedule WHERE id = '${id(31)}'`, ["creator", ...STAFF]],
  ["add a programme", `INSERT INTO cms_schedule (channel_id, program_title, starts_at, ends_at) VALUES ('${MINE}', 'N', ${HOUR}) RETURNING 1`, ["creator", ...STAFF]],
  ["edit a programme", `UPDATE cms_schedule SET program_title = 'x' WHERE id = '${id(31)}' RETURNING 1`, ["creator", ...STAFF]],
  ["delete a programme", `DELETE FROM cms_schedule WHERE id = '${id(31)}' RETURNING 1`, ["creator", ...ADMINS]],
  ["see a hidden event", "SELECT 1 FROM cms_events WHERE slug = 'e'", STAFF],
  ["add an event", "INSERT INTO cms_events (slug, name, starts_at) VALUES ('n', 'N', now()) RETURNING 1", STAFF],
  ["edit an event", "UPDATE cms_events SET name = 'x' WHERE slug = 'e' RETURNING 1", STAFF],
  ["delete an event", "DELETE FROM cms_events WHERE slug = 'e' RETURNING 1", ADMINS],
  ["see a hidden collection", "SELECT 1 FROM cms_collections WHERE slug = 'c'", STAFF],
  ["add a collection", "INSERT INTO cms_collections (slug, name) VALUES ('n', 'N') RETURNING 1", STAFF],
  ["edit a collection", "UPDATE cms_collections SET name = 'x' WHERE slug = 'c' RETURNING 1", STAFF],
  ["delete a collection", "DELETE FROM cms_collections WHERE slug = 'c' RETURNING 1", ADMINS],
  ["read another person's profile", `SELECT 1 FROM profiles WHERE id = '${people.viewer}'`, ["viewer", ...ADMINS]],
  ["change another person's profile", `UPDATE profiles SET display_name = 'x' WHERE id = '${people.viewer}' RETURNING 1`, ["viewer"]],
  ["read the public menus", "SELECT 1 FROM cms_settings WHERE key = 'nav'", everyone],
  ["change the Lettflix menus and banner", "UPDATE cms_settings SET value = '{\"x\":1}' WHERE key IN ('nav','hero','footer','bottomNav') RETURNING 1", ADMINS],
  ["change the LETT Music home page", "UPDATE cms_settings SET value = '{\"x\":1}' WHERE key = 'musicHome' RETURNING 1", ["musicAdmin", ...OVERALL]],
  ["read the hidden LETT Music home page", "SELECT 1 FROM cms_settings WHERE key = 'musicHome'", ["musicAdmin", "musicEditor", ...OVERALL]],
  ["read the artist percentage", "SELECT 1 FROM cms_settings WHERE key = 'musicRoyalties'", ["musicAdmin", ...OVERALL]],
  ["turn features on or off", "UPDATE cms_settings SET value = '{\"music\":true}' WHERE key = 'features' RETURNING 1", OVERALL],
  ["delete a setting", "DELETE FROM cms_settings WHERE key = 'nav' RETURNING 1", OVERALL],
  ["give someone a role", `INSERT INTO user_roles (user_id, role) VALUES ('${people.viewer}', 'admin') RETURNING 1`, OVERALL],
];

describe("who can change what on Lettflix", () => {
  it.each(rules)("%s", async (_what, sql, allowed) => { expect(await who(sql)).toEqual(sorted(allowed)); });
});

describe("a creator manages only their own channels", () => {
  it.each([
    ["channel", `UPDATE cms_channels SET name = 'x' WHERE id = 'ID' RETURNING 1`, MINE, THEIRS],
    ["channel removal", `DELETE FROM cms_channels WHERE id = 'ID' RETURNING 1`, MINE, THEIRS],
    ["title", `UPDATE cms_titles SET title = 'x' WHERE channel_id = 'ID' RETURNING 1`, MINE, THEIRS],
    ["new title", `INSERT INTO cms_titles (slug, title, channel_id) VALUES ('new', 'N', 'ID') RETURNING 1`, MINE, THEIRS],
    ["title removal", `DELETE FROM cms_titles WHERE channel_id = 'ID' RETURNING 1`, MINE, THEIRS],
    ["programme", `UPDATE cms_schedule SET program_title = 'x' WHERE channel_id = 'ID' RETURNING 1`, MINE, THEIRS],
    ["new programme", `INSERT INTO cms_schedule (channel_id, program_title, starts_at, ends_at) VALUES ('ID', 'N', ${HOUR}) RETURNING 1`, MINE, THEIRS],
    ["programme removal", `DELETE FROM cms_schedule WHERE channel_id = 'ID' RETURNING 1`, MINE, THEIRS],
  ])("%s", async (_what, sql, mine, theirs) => {
    expect([await can("creator", sql.replace("ID", mine)), await can("creator", sql.replace("ID", theirs))]).toEqual([true, false]);
    expect([await can("otherCreator", sql.replace("ID", mine)), await can("otherCreator", sql.replace("ID", theirs))]).toEqual([false, true]);
  });
  it("can't move their work onto someone else's channel or take a channel over", async () => {
    expect(await can("creator", `UPDATE cms_titles SET channel_id = '${THEIRS}' WHERE slug = 't-mine' RETURNING 1`)).toBe(false);
    expect(await can("creator", `UPDATE cms_channels SET creator_id = '${people.creator}' WHERE id = '${THEIRS}' RETURNING 1`)).toBe(false);
  });
});

/** Runs as the server does, then undoes everything. */
async function undone(work: () => Promise<void>) { await db.exec("BEGIN"); try { await work(); } finally { await db.exec("ROLLBACK"); } }
const one = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows[0];

describe("channel contact details", () => {
  const as = async (person: Person, sql: string) => {
    const uid = people[person];
    await db.exec(`SET LOCAL request.jwt.sub = '${uid ?? ""}'; SET LOCAL ROLE ${uid ? "authenticated" : "anon"};`);
    const { rows } = await db.query<Record<string, unknown>>(sql);
    await db.exec("RESET ROLE");
    return rows;
  };
  const EMAIL = "team@mine.example", PHONE = "+2348000000000", TEAM: Person[] = ["viewer", "creator", "overallAdmin"];
  // Saved the way older apps do, on the channel itself; the viewer has joined this channel's team.
  const setup = `UPDATE cms_channels SET is_published = true, tagline = 'Hello', contact_email = '${EMAIL}', contact_phone = '${PHONE}' WHERE id = '${MINE}';
    INSERT INTO channel_members (channel_id, user_id) VALUES ('${MINE}', '${people.viewer}'); SET CONSTRAINTS ALL IMMEDIATE;`;
  it("never reach a visitor, who still gets the published channel", async () => undone(async () => {
    await db.exec(setup);
    const [listed] = await as("visitor", `SELECT * FROM public_channels WHERE id = '${MINE}'`);
    expect(listed).toMatchObject({ id: MINE, name: "Mine", tagline: "Hello" });
    expect(Object.keys(listed ?? {}).filter((key) => key.startsWith("contact"))).toEqual([]);
    for (const person of everyone) expect(JSON.stringify(await as(person, "SELECT * FROM cms_channels")), person).not.toMatch(/team@mine|2348000/);
  }));
  it("are read only by the channel's own team and overall admins", async () => undone(async () => {
    await db.exec(setup);
    for (const person of everyone.filter((p) => p !== "visitor")) {
      expect(await as(person, "SELECT contact_email, contact_phone FROM channel_contacts"), person).toEqual(TEAM.includes(person) ? [{ contact_email: EMAIL, contact_phone: PHONE }] : []);
    }
    await expect(as("visitor", "SELECT * FROM channel_contacts")).rejects.toThrow(/permission denied/);
  }));
  it("can be changed only by that team and overall admins", async () => {
    await db.exec(`INSERT INTO channel_contacts (channel_id, contact_email) VALUES ('${MINE}', '${EMAIL}')`);
    expect(await who(`UPDATE channel_contacts SET contact_email = 'x@x.co' WHERE channel_id = '${MINE}' RETURNING 1`)).toEqual(sorted(["creator", "overallAdmin"]));
    expect(await who(`INSERT INTO channel_contacts (channel_id, contact_email) VALUES ('${THEIRS}', 'x@x.co') RETURNING 1`)).toEqual(sorted(["otherCreator", "overallAdmin"]));
    await db.exec("DELETE FROM channel_contacts");
  });
  it("survive an older app saving the channel back with them blank", async () => undone(async () => {
    await db.exec(`${setup} UPDATE cms_channels SET name = 'Again', contact_email = NULL, contact_phone = '' WHERE id = '${MINE}';`);
    expect(await one("SELECT contact_email, contact_phone FROM channel_contacts")).toEqual({ contact_email: EMAIL, contact_phone: PHONE });
  }));
  it("leave hidden channels out of the public list", async () => { expect(await who(`SELECT 1 FROM public_channels WHERE id = '${MINE}'`)).toEqual([]); });
});

describe("premium channels", () => {
  const REAL = "https://cdn.example.com/live.m3u8", PUBLIC = "https://lettflix.com/api/public/stream/mine.m3u8";
  const mine = () => one(`SELECT access, stream_url FROM cms_channels WHERE id = '${MINE}'`);
  it("starts every channel as Free with its address untouched", async () => undone(async () => {
    await db.exec(`UPDATE cms_channels SET stream_url = '${REAL}' WHERE id = '${MINE}'`);
    expect(await mine()).toEqual({ access: "free", stream_url: REAL });
  }));
  it("hides the real address while Premium, keeps it through edits, and restores it when Free", async () => undone(async () => {
    await db.exec(`UPDATE cms_channels SET stream_url = '${REAL}', access = 'premium' WHERE id = '${MINE}'`);
    expect(await mine()).toEqual({ access: "premium", stream_url: PUBLIC });
    await db.exec(`UPDATE cms_channels SET stream_url = '${PUBLIC}', name = 'Again' WHERE id = '${MINE}'`);
    expect(await one("SELECT stream_url FROM channel_private_streams")).toEqual({ stream_url: REAL });
    await db.exec(`UPDATE cms_channels SET stream_url = '${REAL}?new' WHERE id = '${MINE}'`);
    expect(await mine()).toEqual({ access: "premium", stream_url: PUBLIC });
    await db.exec(`UPDATE cms_channels SET access = 'free' WHERE id = '${MINE}'`);
    expect(await mine()).toEqual({ access: "free", stream_url: `${REAL}?new` });
    expect(await one("SELECT 1 FROM channel_private_streams")).toBeUndefined();
  }));
  it("can open as Premium, hiding its address from the first moment", async () => undone(async () => {
    await db.exec(`INSERT INTO cms_channels (slug, name, access, stream_url) VALUES ('p', 'P', 'premium', '${REAL}'); SET CONSTRAINTS ALL IMMEDIATE;`);
    expect(await one("SELECT stream_url FROM cms_channels WHERE slug = 'p'")).toEqual({ stream_url: "https://lettflix.com/api/public/stream/p.m3u8" });
  }));
  it("hides a live broadcast's own address from visitors", async () => undone(async () => {
    await db.exec(`UPDATE cms_channels SET is_published = true WHERE id = '${MINE}'; INSERT INTO live_sessions (channel_id, title, status, playback_hls_url) VALUES ('${MINE}', 'L', 'live', '${REAL}');`);
    const seen = async () => { await db.exec("SET LOCAL ROLE anon"); const rows = (await db.query("SELECT 1 FROM live_sessions")).rows.length; await db.exec("RESET ROLE"); return rows; };
    expect(await seen()).toBe(1);
    await db.exec(`UPDATE cms_channels SET access = 'premium' WHERE id = '${MINE}'`);
    expect(await seen()).toBe(0);
  }));
  it("locks an automated channel's playlist videos once plans open and restores them when free or closed", async () => undone(async () => {
    const ASSET = id(81), VIDEO = "https://cdn.example.com/movie.mp4", LOCKED = `https://lettflix.com/api/public/watch/asset/${ASSET}`;
    await db.exec(`UPDATE cms_channels SET is_published = true, tv_source = 'playout', access = 'premium' WHERE id = '${MINE}';
      INSERT INTO media_assets (id, channel_id, title, source_url, duration_seconds, status) VALUES ('${ASSET}', '${MINE}', 'M', '${VIDEO}', 600, 'ready');`);
    expect(await one(`SELECT source_url FROM media_assets WHERE id = '${ASSET}'`)).toEqual({ source_url: VIDEO });
    await settings(true);
    expect(await one(`SELECT source_url FROM media_assets WHERE id = '${ASSET}'`)).toEqual({ source_url: LOCKED });
    expect(await one(`SELECT allowed, stream_url FROM premium_address('asset', '${ASSET}', '${people.viewer}')`)).toEqual({ allowed: false, stream_url: VIDEO });
    expect(await one(`SELECT allowed, stream_url FROM premium_address('asset', '${ASSET}', '${people.creator}')`)).toEqual({ allowed: true, stream_url: VIDEO });
    await as("viewer", "SELECT billing_start_trial()");
    expect(await one(`SELECT allowed, stream_url FROM premium_address('asset', '${ASSET}', '${people.viewer}')`)).toEqual({ allowed: true, stream_url: VIDEO });
    await db.exec(`UPDATE media_assets SET source_url = '${LOCKED}', title = 'Edited' WHERE id = '${ASSET}'`);
    expect(await one(`SELECT stream_url FROM private_addresses WHERE kind = 'asset' AND item_id = '${ASSET}'`)).toEqual({ stream_url: VIDEO });
    await as("lettflixAdmin", `SELECT set_content_access('channel', ARRAY['${MINE}']::uuid[], 'free')`);
    expect(await one(`SELECT source_url FROM media_assets WHERE id = '${ASSET}'`)).toEqual({ source_url: VIDEO });
    expect(await one(`SELECT 1 FROM private_addresses WHERE kind = 'asset' AND item_id = '${ASSET}'`)).toBeUndefined();
  }));
});

describe("visit and view counts", () => {
  const count = async (args: string, visitor = "me") => (await one(`SELECT record_audience_event('${visitor}', ${args}) AS ok`))?.["ok"];
  const publish = `UPDATE cms_channels SET is_published = true WHERE id = '${MINE}'; UPDATE cms_titles SET is_published = true WHERE slug = 't-mine';`;
  it("counts real channels, titles and creators", async () => undone(async () => {
    await db.exec(publish);
    expect(await count(`'stream', 'title', NULL, '${id(21)}'`)).toBe(true);
    expect(await count("'visit', 'channel', 'mine'")).toBe(true);
    expect(await count(`'visit', 'channel', '${MINE}'`)).toBe(true);
    expect(await count(`'visit', 'creator', NULL, NULL, '${people.creator}'`)).toBe(true);
    expect(await one("SELECT count(*)::int AS n, count(channel_id)::int AS channels FROM audience_events")).toEqual({ n: 4, channels: 2 });
  }));
  it("rejects channels, titles and creators that do not exist or are hidden", async () => undone(async () => {
    await db.exec(publish);
    for (const args of ["'visit', 'channel', 'nope'", "'visit', 'channel', 'theirs'", "'visit', 'channel'", `'stream', 'title', 'mine', '${id(99)}'`, `'stream', 'title', NULL, '${id(22)}'`, `'visit', 'creator', NULL, NULL, '${people.viewer}'`]) expect(await count(args), args).toBe(false);
    expect(await one("SELECT count(*)::int AS n FROM audience_events")).toEqual({ n: 0 });
  }));
  it("stops counting repeated calls from one network without affecting another", async () => undone(async () => {
    await db.exec(publish);
    await db.exec("SELECT record_audience_event('me', 'visit', 'channel', 'mine') FROM generate_series(1, 200)");
    expect(await one("SELECT count(*)::int AS n FROM audience_events")).toEqual({ n: 60 });
    expect(await count("'visit', 'channel', 'mine'", "someone else")).toBe(true);
  }));
});

describe("plays and watch time", () => {
  const publish = `UPDATE cms_channels SET is_published = true WHERE id = '${MINE}'; UPDATE cms_titles SET is_published = true WHERE slug = 't-mine';`;
  /** Sends the same record an app sends, `times` times, from one network. */
  const send = async (o: { person?: Person; ip?: string; session?: string; event?: string; seconds?: number; title?: string; channel?: string; times?: number }) => {
    const uid = people[o.person ?? "visitor"];
    await db.exec(`SET LOCAL request.headers = '${JSON.stringify({ "cf-connecting-ip": o.ip ?? "1.1.1.1" })}'; SET LOCAL request.jwt.sub = '${uid ?? ""}'; SET LOCAL ROLE ${uid ? "authenticated" : "anon"};
      INSERT INTO playback_events (title_id, channel_id, service, event, seconds, session_id, user_id, created_at)
      SELECT ${o.title === "" ? "NULL" : `'${o.title ?? id(21)}'`}, ${o.channel ? `'${o.channel}'` : "NULL"}, 'vod', '${o.event ?? "start"}', ${o.seconds ?? 0}, ${o.session ? `'${o.session}'` : "'s' || n"}, ${uid ? `'${uid}'` : "NULL"}, '2020-01-01' FROM generate_series(1, ${o.times ?? 1}) n;
      RESET ROLE;`);
  };
  const total = () => one("SELECT count(*)::int AS n, coalesce(sum(seconds), 0)::int AS secs FROM playback_events");

  it("counts at most 5 plays per viewer, title and day", async () => undone(async () => {
    await db.exec(publish);
    await send({ session: "a", times: 40 });
    expect(await total()).toEqual({ n: 5, secs: 0 });
    await send({ person: "viewer", times: 40 });
    expect(await total()).toEqual({ n: 10, secs: 0 });
  }));
  it("counts at most 50 signed-out viewers per network, even with made-up sessions", async () => undone(async () => {
    await db.exec(publish);
    await send({ times: 300 });
    expect(await total()).toEqual({ n: 50, secs: 0 });
    await send({ ip: "2.2.2.2" });
    await send({ person: "viewer" });
    expect(await total()).toEqual({ n: 52, secs: 0 });
  }));
  it("treats one IPv6 home as one network", async () => undone(async () => {
    await db.exec(publish);
    await send({ ip: "2001:db8:1:1::1", times: 50 });
    await send({ ip: "2001:db8:1:1::2", session: "new" });
    expect(await total()).toEqual({ n: 50, secs: 0 });
  }));
  it("never adds more watch time than really passed", async () => undone(async () => {
    await db.exec(publish);
    await send({ event: "heartbeat", seconds: 30, session: "a", times: 20 });
    expect(await total()).toEqual({ n: 3, secs: 90 });
    await send({ person: "viewer", event: "heartbeat", seconds: 86_400, times: 20 });
    expect(await total()).toEqual({ n: 8, secs: 390 });
  }));
  it("ignores hidden or missing titles and channels, and stamps its own time", async () => undone(async () => {
    await db.exec(publish);
    for (const o of [{ title: id(22) }, { title: id(99) }, { title: "", channel: THEIRS }, { title: "" }]) await send(o);
    expect(await total()).toEqual({ n: 0, secs: 0 });
    await send({ title: "", channel: MINE });
    expect(await one("SELECT created_at = now() AS ok FROM playback_events")).toEqual({ ok: true });
  }));
});

/** Runs SQL as this person inside an undone transaction. */
async function as(person: Person, sql: string) {
  const uid = people[person];
  await db.exec(`SET LOCAL request.jwt.sub = '${uid ?? ""}'; SET LOCAL ROLE ${uid ? "authenticated" : "anon"};`);
  const rows = (await db.query<Record<string, unknown>>(sql)).rows;
  await db.exec("RESET ROLE; SET LOCAL request.jwt.sub = '';");
  return rows;
}
const WALLET = `0x${"a".repeat(40)}`;
const settings = (open: boolean) => as("overallAdmin", `SELECT billing_admin_settings(${open}, true, '@lett', '${WALLET}')`);
const pay = async (person: "viewer" | "creator" = "viewer", plan = "monthly", proof = "hash") => (await one(`SELECT billing_submit_espees('${people[person]}', '${plan}', 'Ada Obi', 'ada', '${people[person]}/proof.png', '${proof}') AS id`))?.["id"] as string;
const decide = (order: string, approve: boolean, reason = "") => as("overallAdmin", `SELECT billing_admin_decide('${order}', ${approve}, '${reason}')`);
const planOf = async (person: "viewer" | "creator" = "viewer") => (await one(`SELECT viewer_plan('${people[person]}') AS plan`))?.["plan"];

describe("Espees subscription", () => {
  it("charges 5, 25 and 50 Espees for 1, 6 and 12 months", async () => {
    expect((await db.query("SELECT id, months, price_esp_minor::int AS price FROM billing_plans ORDER BY months")).rows).toEqual([{ id: "monthly", months: 1, price: 500 }, { id: "half_yearly", months: 6, price: 2500 }, { id: "yearly", months: 12, price: 5000 }]);
  });
  it("sells nothing until the overall admin opens it, with a wallet set", async () => undone(async () => {
    await db.exec("SAVEPOINT a");
    await expect(pay()).rejects.toThrow("not open yet");
    await db.exec("ROLLBACK TO a");
    await expect(as("overallAdmin", "SELECT billing_admin_settings(true, true, '@lett', '')")).rejects.toThrow("wallet address first");
  }));
  it("gives no access for a proof alone, and opens it when an admin approves", async () => undone(async () => {
    await settings(true);
    const order = await pay();
    expect(await planOf()).toBe("none");
    await decide(order, true);
    expect(await planOf()).toBe("paid");
    expect(await one(`SELECT paid_until = now() + interval '1 month' AS ok FROM billing_subscriptions WHERE user_id = '${people.viewer}'`)).toEqual({ ok: true });
  }));
  it("gives no access when declined, and tells the person why", async () => undone(async () => {
    await settings(true);
    await decide(await pay(), false, "Wrong amount");
    expect(await planOf()).toBe("none");
    expect(await one(`SELECT body FROM notifications WHERE user_id = '${people.viewer}'`)).toEqual({ body: "Wrong amount" });
  }));
  it("counts one approval once, and one proof once", async () => undone(async () => {
    await settings(true);
    const order = await pay();
    await decide(order, true);
    await db.exec("SAVEPOINT a");
    await expect(decide(order, true)).rejects.toThrow("already decided");
    await db.exec("ROLLBACK TO a");
    await expect(pay("creator")).rejects.toThrow("already used");
  }));
  it("adds an early renewal to the end, so no days are lost", async () => undone(async () => {
    await settings(true);
    await decide(await pay(), true);
    await decide(await pay("viewer", "half_yearly", "second"), true);
    expect(await one(`SELECT paid_until = now() + interval '1 month' + interval '6 months' AS ok FROM billing_subscriptions WHERE user_id = '${people.viewer}'`)).toEqual({ ok: true });
  }));
  it("ends at the exact moment, with no grace period", async () => undone(async () => {
    await db.exec(`INSERT INTO billing_subscriptions (user_id, paid_until) VALUES ('${people.viewer}', now() + interval '1 second')`);
    expect(await planOf()).toBe("paid");
    await db.exec("UPDATE billing_subscriptions SET paid_until = now()");
    expect(await planOf()).toBe("none");
  }));
  it("removes the unused time when a payment is refunded", async () => undone(async () => {
    await settings(true);
    const order = await pay();
    await decide(order, true);
    await as("overallAdmin", `SELECT billing_admin_refund('${order}', 'Asked for it')`);
    expect(await planOf()).toBe("none");
  }));
  it("puts a payment with the wrong amount aside instead of opening access", async () => undone(async () => {
    await settings(true);
    const order = await pay();
    expect(await one(`SELECT billing_settle_order(id, user_id, reference, 1, 'ESP') AS s FROM billing_orders WHERE id = '${order}'`)).toEqual({ s: "review" });
    expect(await planOf()).toBe("none");
  }));
  it("gives one three-day trial per email, even after the account is deleted", async () => undone(async () => {
    await settings(true);
    await as("viewer", "SELECT billing_start_trial()");
    expect(await planOf()).toBe("trial");
    expect(await one("SELECT trial_ends_at = now() + interval '3 days' AS ok FROM billing_subscriptions")).toEqual({ ok: true });
    await db.exec(`SELECT billing_forget_user('${people.viewer}'); UPDATE auth.users SET email = 'old@x.co' WHERE id = '${people.viewer}'; UPDATE auth.users SET email = 'Viewer+again@x.co' WHERE id = '${people.creator}';`);
    await expect(as("creator", "SELECT billing_start_trial()")).rejects.toThrow("already used your free trial");
  }));
  it("reminds 7 days and 1 day before the end, once each", async () => undone(async () => {
    await db.exec(`INSERT INTO billing_subscriptions (user_id, paid_until) VALUES ('${people.viewer}', now() + interval '6 days')`);
    const tidy = async () => (await one("SELECT (billing_housekeeping()->>'told')::int AS told"))?.["told"];
    expect([await tidy(), await tidy()]).toEqual([1, 0]);
    await db.exec("UPDATE billing_subscriptions SET paid_until = now() + interval '20 hours'");
    expect([await tidy(), await tidy()]).toEqual([1, 0]);
  }));
  it("hides prices and the wallet from visitors until plans open", async () => undone(async () => {
    const seen = async () => (await as("visitor", "SELECT billing_offer() AS o"))[0]?.["o"] as { plans: unknown[]; wallet: unknown };
    expect(await seen()).toMatchObject({ plans: [], wallet: null });
    await settings(true);
    expect((await seen()).plans).toHaveLength(3);
  }));
});

describe("Free and Premium videos and radio", () => {
  const REAL = "https://cdn.example.com/film.mp4", LOCKED = `https://lettflix.com/api/public/watch/title/${id(21)}`;
  const film = () => one("SELECT access, stream_url FROM cms_titles WHERE slug = 't-mine'");
  const opens = async (person: "viewer" | "creator" | "otherCreator") => await one(`SELECT allowed, stream_url FROM premium_address('title', '${id(21)}', '${people[person]}')`);
  const ready = () => db.exec(`UPDATE cms_titles SET stream_url = '${REAL}', is_published = true WHERE slug = 't-mine'; INSERT INTO radio_settings (channel_id, stream_url) VALUES ('${MINE}', 'https://radio.example.com/live.mp3');`);
  it("starts Premium but keeps playing for everyone until plans open", async () => undone(async () => {
    await ready();
    expect(await film()).toEqual({ access: "premium", stream_url: REAL });
  }));
  it("hides Premium addresses when plans open and restores them when they close", async () => undone(async () => {
    await ready();
    await settings(true);
    expect(await film()).toEqual({ access: "premium", stream_url: LOCKED });
    expect(await one("SELECT stream_url FROM radio_settings")).toEqual({ stream_url: `https://lettflix.com/api/public/watch/radio/${MINE}` });
    await settings(false);
    expect(await film()).toEqual({ access: "premium", stream_url: REAL });
    expect(await one("SELECT 1 FROM private_addresses")).toBeUndefined();
  }));
  it("opens for a plan, a trial and the people who run it, and for nobody else", async () => undone(async () => {
    await ready();
    await settings(true);
    expect((await opens("viewer"))?.["allowed"]).toBe(false);
    expect(await opens("creator")).toEqual({ allowed: true, stream_url: REAL });
    await as("viewer", "SELECT billing_start_trial()");
    expect(await opens("viewer")).toEqual({ allowed: true, stream_url: REAL });
  }));
  it("opens everything Premium for Lettflix admins and editors without a plan, and never as a paid listener", async () => undone(async () => {
    await ready();
    await settings(true);
    for (const person of STAFF) {
      expect(await one(`SELECT viewer_plan('${people[person]}') AS plan`), person).toEqual({ plan: "staff" });
      expect(await as(person, "SELECT can_read_lyrics() AS lyrics, billing_mine()->>'plan' AS plan, billing_mine()->'staff' AS staff"), person).toEqual([{ lyrics: true, plan: "none", staff: true }]);
    }
    for (const person of ["viewer", "creator", "musicAdmin", "musicEditor"] as const) expect(await one(`SELECT viewer_plan('${people[person]}') AS plan`), person).toEqual({ plan: "none" });
  }));
  it("gives everyone the real address as soon as an admin makes it Free", async () => undone(async () => {
    await ready();
    await settings(true);
    await as("lettflixAdmin", `SELECT set_content_access('title', ARRAY['${id(21)}']::uuid[], 'free')`);
    expect(await film()).toEqual({ access: "free", stream_url: REAL });
  }));
  it("keeps the hidden address through an ordinary edit, and refuses to lend it to a new item", async () => undone(async () => {
    await ready();
    await settings(true);
    await db.exec(`UPDATE cms_titles SET stream_url = '${LOCKED}', title = 'Again' WHERE slug = 't-mine'; INSERT INTO cms_titles (slug, title, access, stream_url) VALUES ('copy', 'C', 'free', '${LOCKED}');`);
    expect(await one("SELECT stream_url FROM private_addresses WHERE kind = 'title'")).toEqual({ stream_url: REAL });
    expect(await one("SELECT stream_url FROM cms_titles WHERE slug = 'copy'")).toEqual({ stream_url: LOCKED });
  }));
  it("starts a creator's new title Premium whatever they ask for", async () => undone(async () => {
    expect(await as("creator", `INSERT INTO cms_titles (slug, title, channel_id, access) VALUES ('n', 'N', '${MINE}', 'free') RETURNING access`)).toEqual([{ access: "premium" }]);
  }));
});

describe("artist statements", () => {
  it("shares net income by paid plays, only once a share is set and the month is over", async () => undone(async () => {
    const [A, B] = [id(61), id(62)];
    await db.exec(`INSERT INTO music_artists (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b'); INSERT INTO music_tracks (id, primary_artist_id, title, slug) VALUES ('${id(71)}', '${A}', 'S', 's'), ('${id(72)}', '${B}', 'T', 't');
      INSERT INTO music_plays (track_id, source, seconds, paid_plan, created_at) SELECT x.t::uuid, 'other', 30, x.paid, '2026-01-10' FROM (VALUES ('${id(71)}', true), ('${id(71)}', true), ('${id(71)}', true), ('${id(72)}', true), ('${id(72)}', false)) x(t, paid);
      INSERT INTO billing_orders (user_id, plan_id, months, provider, reference, amount_minor, currency, status, sandbox, paid_at, refunded_at) VALUES
        ('${people.viewer}', 'monthly', 1, 'espees', 'r1', 1000, 'ESP', 'paid', false, '2026-01-05', NULL), ('${people.creator}', 'monthly', 1, 'espees', 'r2', 200, 'ESP', 'refunded', false, '2026-01-06', '2026-01-07'), ('${people.creator}', 'monthly', 1, 'espees', 'r3', 9000, 'ESP', 'paid', true, '2026-01-06', NULL);`);
    const draft = () => as("overallAdmin", "SELECT billing_draft_statements('2026-01-01', 'ESP', 100) AS n");
    await db.exec("SAVEPOINT a");
    await expect(draft()).rejects.toThrow("Set the artist share first");
    await db.exec(`ROLLBACK TO a; UPDATE cms_settings SET value = '{"percent": 50}' WHERE key = 'musicRoyalties'`);
    expect(await draft()).toEqual([{ n: 2 }]);
    // (1,200 - 200 refunded - 100 fees) x 50% = 450, shared 3 to 1.
    expect((await db.query("SELECT plays::int, amount_minor::int AS amount, status FROM music_royalty_statements ORDER BY plays DESC")).rows).toEqual([{ plays: 3, amount: 337, status: "draft" }, { plays: 1, amount: 112, status: "draft" }]);
  }));
});

describe("LETT Music lyrics and downloads", () => {
  it("needs a plan for lyrics once plans are open", async () => undone(async () => {
    await db.exec(`UPDATE cms_settings SET value = '{"music": true}' WHERE key = 'features'; INSERT INTO music_artists (id, name, slug, is_published) VALUES ('${id(61)}', 'A', 'a', true);
      INSERT INTO music_tracks (id, primary_artist_id, title, slug, cover_url, rights_confirmed_at) VALUES ('${id(71)}', '${id(61)}', 'S', 's', 'c', now()); INSERT INTO music_track_files (track_id, audio_path, preview_path) VALUES ('${id(71)}', 'a', 'p') ON CONFLICT (track_id) DO UPDATE SET audio_path = 'a', preview_path = 'p';
      UPDATE music_tracks SET status = 'approved' WHERE id = '${id(71)}'; INSERT INTO music_lyrics (track_id, plain_text, status) VALUES ('${id(71)}', 'words', 'approved');`);
    const lines = async () => (await as("viewer", "SELECT 1 FROM music_lyrics")).length;
    expect(await lines()).toBe(1);
    await settings(true);
    expect(await lines()).toBe(0);
    await as("viewer", "SELECT billing_start_trial()");
    expect(await lines()).toBe(1);
  }));
  it("lets only a LETT Music admin offer a free download", async () => undone(async () => {
    await db.exec(`INSERT INTO music_artists (id, name, slug) VALUES ('${id(61)}', 'A', 'a'); INSERT INTO music_tracks (id, primary_artist_id, title, slug) VALUES ('${id(71)}', '${id(61)}', 'S', 's');`);
    expect(await as("musicAdmin", `UPDATE music_tracks SET free_download = true WHERE id = '${id(71)}' RETURNING free_download`)).toEqual([{ free_download: true }]);
    await expect(as("musicEditor", `UPDATE music_tracks SET free_download = false WHERE id = '${id(71)}'`)).rejects.toThrow("Only a LETT Music admin");
  }));
});
