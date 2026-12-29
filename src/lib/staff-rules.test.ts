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
  catch (e) { if (/row-level security|permission denied|Only a Lettflix admin/.test((e as Error).message)) return false; throw e; }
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
  ["record a view directly", "SELECT 1 WHERE record_audience_event('me', 'visit', 'channel', 'mine')", []],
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
  it("refuses an automated channel, whose playlist addresses are public", async () => undone(async () => {
    await expect(db.exec(`UPDATE cms_channels SET tv_source = 'playout', access = 'premium' WHERE id = '${MINE}'`)).rejects.toThrow("Automated channels");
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
