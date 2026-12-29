import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

/** Runs the real music migration in an in-memory Postgres and calls it as each kind of person. */
const dir = "drizzle/migrations";
const file = process.env["MUSIC_SQL"] ?? `${dir}/${readdirSync(dir).find((f) => f.endsWith("_lett_music_foundation.sql"))}`;

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [ADMIN, LISTENER, ARTIST, RIVAL, OTHER] = [1, 2, 3, 4, 5].map(id) as [string, string, string, string, string];
const [A1, A2, ALBUM, SONG, DRAFT] = [11, 12, 21, 31, 32].map(id) as [string, string, string, string, string];
let db: PGlite;

/** Same identity switch the data API makes: a database role plus the caller's token. */
async function as<T = Record<string, unknown>>(user: string | null, sql: string): Promise<T[]> {
  await db.exec(`SET request.jwt.sub = '${user ?? ""}'; SET ROLE ${user ? "authenticated" : "anon"};`);
  try { return (await db.query<T>(sql)).rows; } finally { await db.exec("RESET ROLE; SET request.jwt.sub = '';"); }
}
const setMusic = (value: string) => db.exec(`UPDATE cms_settings SET value = '${value}' WHERE key = 'features'`);
const songs = async (user: string | null) => (await as<{ id: string }>(user, "SELECT id FROM music_tracks ORDER BY id")).map((r) => r.id);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon, authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    CREATE TYPE app_role AS ENUM ('viewer','creator','admin');
    CREATE TABLE user_roles (user_id uuid, role app_role);
    CREATE TABLE cms_settings (key text PRIMARY KEY, value jsonb NOT NULL); ALTER TABLE cms_settings ENABLE ROW LEVEL SECURITY;
    CREATE TABLE audit_log (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid, action text, resource_type text, resource_id text, metadata jsonb NOT NULL DEFAULT '{}');
    CREATE FUNCTION has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
    REVOKE EXECUTE ON FUNCTION has_role(uuid, app_role) FROM public; GRANT EXECUTE ON FUNCTION has_role(uuid, app_role) TO authenticated, service_role;
    CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
    INSERT INTO user_roles VALUES ('${ADMIN}', 'admin'), ('${LISTENER}', 'viewer'), ('${ARTIST}', 'viewer'), ('${RIVAL}', 'creator');
    INSERT INTO cms_settings VALUES ('features', '{"music": false}');
  `);
  await db.exec(readFileSync(file, "utf8"));
  await db.exec(`
    INSERT INTO music_artists (id, name, slug, is_published) VALUES ('${A1}', 'One', 'one', true), ('${A2}', 'Two', 'two', true);
    INSERT INTO music_artist_members (artist_id, user_id, role) VALUES ('${A1}', '${ARTIST}', 'editor'), ('${A2}', '${RIVAL}', 'admin');
    INSERT INTO music_albums (id, primary_artist_id, title, slug, cover_url) VALUES ('${ALBUM}', '${A1}', 'Album', 'album', '/c.jpg');
    INSERT INTO music_tracks (id, primary_artist_id, album_id, title, slug, rights_confirmed_at) VALUES ('${SONG}', '${A1}', '${ALBUM}', 'Song', 'song', now()), ('${DRAFT}', '${A1}', NULL, 'Draft', 'draft', NULL);
    INSERT INTO music_track_files (track_id, audio_path, preview_path) VALUES ('${SONG}', 'a.mp3', 'p.wav');
    UPDATE music_tracks SET status = 'approved' WHERE id = '${SONG}'; UPDATE music_albums SET status = 'approved' WHERE id = '${ALBUM}';
    INSERT INTO music_lyrics (track_id, plain_text, status) VALUES ('${SONG}', 'words', 'approved');
  `);
}, 60_000);

describe("before launch", () => {
  it.each(["{}", '{"music": false}', '{"music": "true"}', '{"music": 1}'])("hides approved music from visitors, listeners and rivals when the switch is %s", async (value) => {
    await setMusic(value);
    for (const user of [null, LISTENER, RIVAL]) {
      expect(await songs(user)).toEqual([]);
      expect(await as(user, `SELECT id FROM music_albums`)).toEqual([]);
      expect(await as(user, `SELECT id FROM music_artists WHERE id = '${A1}'`)).toEqual([]);
    }
  });
  it("lets an admin see everything and an artist only their own work", async () => {
    expect(await songs(ADMIN)).toEqual([SONG, DRAFT]);
    expect(await songs(ARTIST)).toEqual([SONG, DRAFT]);
  });
  it("creates the four launch artists as unpublished names only", async () => {
    const rows = await as(ADMIN, "SELECT name, biography, photo_url, is_published FROM music_artists WHERE sort_order > 0 ORDER BY sort_order");
    expect(rows).toEqual(["Sister Wisdom", "Testimony Jaga", "Protek", "Daniels Mylez"].map((name) => ({ name, biography: null, photo_url: null, is_published: false })));
  });
});

describe("after launch", () => {
  const live = () => setMusic('{"music": true}');
  it("shows approved songs but never drafts", async () => {
    await live();
    for (const user of [null, LISTENER, RIVAL]) expect(await songs(user)).toEqual([SONG]);
  });
  it("keeps lyrics for signed-in listeners", async () => {
    await live();
    await expect(as(null, "SELECT * FROM music_lyrics")).rejects.toThrow("permission denied");
    expect(await as(LISTENER, "SELECT plain_text FROM music_lyrics")).toHaveLength(1);
  });
  it.each([
    ["the artist is hidden", `UPDATE music_artists SET is_published = false WHERE id = '${A1}'`, `UPDATE music_artists SET is_published = true WHERE id = '${A1}'`],
    ["the artist is removed", `UPDATE music_artists SET deleted_at = now() WHERE id = '${A1}'`, `UPDATE music_artists SET deleted_at = NULL WHERE id = '${A1}'`],
    ["the album is unpublished", `UPDATE music_albums SET status = 'draft' WHERE id = '${ALBUM}'`, `UPDATE music_albums SET status = 'approved' WHERE id = '${ALBUM}'`],
    ["the release date is in the future", `UPDATE music_tracks SET release_date = current_date + 1 WHERE id = '${SONG}'`, `UPDATE music_tracks SET release_date = NULL WHERE id = '${SONG}'`],
  ])("hides a song while %s and restores it afterwards", async (_label, hide, restore) => {
    await live();
    await as(ADMIN, hide);
    expect(await songs(LISTENER)).toEqual([]);
    await as(ADMIN, restore);
    expect(await songs(LISTENER)).toEqual([SONG]);
  });
  it("keeps a shared album when one of its main artists is removed", async () => {
    await live();
    await as(ADMIN, `INSERT INTO music_album_artists (album_id, artist_id, role) VALUES ('${ALBUM}', '${A2}', 'main')`);
    await as(ADMIN, `UPDATE music_artists SET deleted_at = now() WHERE id = '${A1}'`);
    expect(await as(LISTENER, "SELECT id FROM music_albums")).toHaveLength(1);
    await as(ADMIN, `UPDATE music_artists SET deleted_at = NULL WHERE id = '${A1}'`);
  });
});

describe("audio", () => {
  it("never exposes file locations to any browser, admins included", async () => {
    for (const user of [null, LISTENER, ARTIST, RIVAL, ADMIN]) {
      await expect(as(user, "SELECT * FROM music_track_files")).rejects.toThrow("permission denied");
      await expect(as(user, `SELECT * FROM music_playback_facts('${SONG}', '${ADMIN}')`)).rejects.toThrow("permission denied");
    }
  });
  it("reports who may play or upload", async () => {
    await setMusic('{"music": false}');
    const facts = async (user: string) => (await db.query(`SELECT is_public, is_admin, is_own, can_upload FROM music_playback_facts('${SONG}', '${user}')`)).rows[0];
    expect(await facts(LISTENER)).toEqual({ is_public: false, is_admin: false, is_own: false, can_upload: false });
    expect(await facts(ARTIST)).toEqual({ is_public: false, is_admin: false, is_own: true, can_upload: false });
    expect(await facts(ADMIN)).toEqual({ is_public: false, is_admin: true, is_own: false, can_upload: true });
  });
});

describe("approval", () => {
  it.each(["status = 'approved'", "status = 'rejected', rejection_reason = 'x'", "access = 'free'", "is_featured = true", "rights_confirmed_at = now()", "audio_ready = true", `primary_artist_id = '${A2}'`])("refuses an artist setting %s", async (change) => {
    await expect(as(ARTIST, `UPDATE music_tracks SET ${change} WHERE id = '${DRAFT}'`)).rejects.toThrow();
  });
  it("refuses an artist adding an already approved or free song", async () => {
    await expect(as(ARTIST, `INSERT INTO music_tracks (primary_artist_id, title, slug, status) VALUES ('${A1}', 'x', 'x1', 'approved')`)).rejects.toThrow("Lettflix admin");
    await expect(as(ARTIST, `INSERT INTO music_tracks (primary_artist_id, title, slug, access) VALUES ('${A1}', 'x', 'x2', 'free')`)).rejects.toThrow("Lettflix admin");
  });
  it("locks live work and lets an artist propose a change instead", async () => {
    expect(await as(ARTIST, `UPDATE music_tracks SET title = 'Hacked' WHERE id = '${SONG}' RETURNING id`)).toEqual([]);
    expect(await as(ARTIST, `INSERT INTO music_revisions (artist_id, entity_type, entity_id, proposed, submitted_by) VALUES ('${A1}', 'track', '${SONG}', '{"title":"New"}', '${ARTIST}') RETURNING id`)).toHaveLength(1);
    await expect(as(ARTIST, `UPDATE music_revisions SET status = 'approved' RETURNING id`)).resolves.toEqual([]);
  });
  it("keeps rivals and listeners out of an artist's work", async () => {
    for (const user of [RIVAL, LISTENER]) {
      expect(await as(user, `UPDATE music_tracks SET title = 'Hacked' WHERE id = '${DRAFT}' RETURNING id`)).toEqual([]);
      await expect(as(user, `INSERT INTO music_tracks (primary_artist_id, title, slug) VALUES ('${A1}', 'x', 'x3')`)).rejects.toThrow("row-level security");
      await expect(as(user, `INSERT INTO music_revisions (artist_id, entity_type, entity_id, submitted_by) VALUES ('${A1}', 'track', '${SONG}', '${user}')`)).rejects.toThrow("row-level security");
      await expect(as(user, `INSERT INTO music_artist_members (artist_id, user_id, role) VALUES ('${A1}', '${OTHER}', 'admin')`)).rejects.toThrow("row-level security");
    }
    await expect(as(RIVAL, `INSERT INTO music_tracks (primary_artist_id, album_id, title, slug) VALUES ('${A2}', '${ALBUM}', 'x', 'x4')`)).rejects.toThrow("another artist");
  });
  it("blocks publishing until rights, cover, song and preview are present", async () => {
    const approve = `UPDATE music_tracks SET status = 'approved' WHERE id = '${DRAFT}'`;
    await expect(as(ADMIN, approve)).rejects.toThrow("rights");
    await as(ADMIN, `UPDATE music_tracks SET rights_confirmed_at = now() WHERE id = '${DRAFT}'`);
    await expect(as(ADMIN, approve)).rejects.toThrow("cover");
    await as(ADMIN, `UPDATE music_tracks SET cover_url = '/c.jpg' WHERE id = '${DRAFT}'`);
    await expect(as(ADMIN, approve)).rejects.toThrow("preview");
  });
  it("requires a reason to send work back, then returns it to the artist", async () => {
    expect(await as(ARTIST, `UPDATE music_tracks SET status = 'submitted' WHERE id = '${DRAFT}' RETURNING id`)).toHaveLength(1);
    await expect(as(ADMIN, `UPDATE music_tracks SET status = 'rejected' WHERE id = '${DRAFT}'`)).rejects.toThrow("reason");
    await as(ADMIN, `UPDATE music_tracks SET status = 'rejected', rejection_reason = 'Cover' WHERE id = '${DRAFT}'`);
    expect(await as(ARTIST, `UPDATE music_tracks SET title = 'Fixed' WHERE id = '${DRAFT}' RETURNING title`)).toEqual([{ title: "Fixed" }]);
  });
  it("records who confirmed rights and every admin decision", async () => {
    const files = await db.query(`SELECT rights_confirmed_by FROM music_track_files WHERE track_id = '${DRAFT}'`);
    expect(files.rows).toEqual([{ rights_confirmed_by: ADMIN }]);
    const log = await db.query(`SELECT metadata->>'reason' AS reason FROM audit_log WHERE actor_id = '${ADMIN}' AND resource_id = '${DRAFT}' AND metadata->>'status' = 'rejected'`);
    expect(log.rows).toEqual([{ reason: "Cover" }]);
  });
});

describe("personal music", () => {
  it("keeps playlists, library and follows private to their owner", async () => {
    await setMusic('{"music": true}');
    await as(LISTENER, `INSERT INTO music_playlists (owner_user_id, title) VALUES ('${LISTENER}', 'Mine')`);
    await as(LISTENER, `INSERT INTO music_library (user_id, track_id) VALUES ('${LISTENER}', '${SONG}')`);
    await as(LISTENER, `INSERT INTO music_follows (user_id, artist_id) VALUES ('${LISTENER}', '${A1}')`);
    for (const table of ["music_playlists", "music_library", "music_follows"]) {
      expect(await as(LISTENER, `SELECT * FROM ${table}`)).toHaveLength(1);
      for (const user of [RIVAL, ADMIN]) expect(await as(user, `SELECT * FROM ${table}`)).toEqual([]);
    }
    await expect(as(LISTENER, `INSERT INTO music_playlists (owner_user_id, title) VALUES (NULL, 'Official')`)).rejects.toThrow("row-level security");
    await expect(as(LISTENER, `UPDATE music_playlists SET is_published = true`)).rejects.toThrow("check constraint");
    await expect(as(LISTENER, `INSERT INTO music_library (user_id, track_id) VALUES ('${RIVAL}', '${SONG}')`)).rejects.toThrow("row-level security");
    await expect(as(LISTENER, `INSERT INTO music_plays (user_id, track_id, source, seconds) VALUES ('${LISTENER}', '${SONG}', 'album', 30)`)).rejects.toThrow("permission denied");
  });
});
