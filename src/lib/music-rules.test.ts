import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

/** Runs the real music migration in an in-memory Postgres and calls it as each kind of person. */
const dir = "drizzle/migrations";
const files = [...readdirSync(dir).filter((f) => /_lett_music_/.test(f)).sort().map((f) => `${dir}/${f}`), ...(process.env["MUSIC_SQL"] ? [process.env["MUSIC_SQL"]] : [])];

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [ADMIN, LISTENER, ARTIST, RIVAL, OTHER] = [1, 2, 3, 4, 5].map(id) as [string, string, string, string, string];
const [CHIEF, EDITOR, FLIX] = [6, 7, 8].map(id) as [string, string, string];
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
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz DEFAULT now());
    CREATE TABLE notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, kind text, title text, body text, link text, image_url text);
    CREATE TYPE app_role AS ENUM ('viewer','creator','admin');
    CREATE TABLE user_roles (user_id uuid, role app_role);
    CREATE TABLE cms_settings (key text PRIMARY KEY, value jsonb NOT NULL); ALTER TABLE cms_settings ENABLE ROW LEVEL SECURITY;
    CREATE TABLE audit_log (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid, action text, resource_type text, resource_id text, metadata jsonb NOT NULL DEFAULT '{}');
    CREATE FUNCTION has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
    REVOKE EXECUTE ON FUNCTION has_role(uuid, app_role) FROM public; GRANT EXECUTE ON FUNCTION has_role(uuid, app_role) TO authenticated, service_role;
    CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
    INSERT INTO user_roles VALUES ('${ADMIN}', 'admin'), ('${LISTENER}', 'viewer'), ('${ARTIST}', 'viewer'), ('${RIVAL}', 'creator');
    INSERT INTO auth.users VALUES ('${LISTENER}', 'listener@x.co'), ('${ARTIST}', 'artist@x.co'), ('${RIVAL}', 'rival@x.co'), ('${OTHER}', 'other@x.co');
    INSERT INTO cms_settings VALUES ('features', '{"music": false}');
  `);
  for (const file of files) await db.exec(readFileSync(file, "utf8"));
  await db.exec(`INSERT INTO user_roles VALUES ('${CHIEF}', 'music_admin'), ('${EDITOR}', 'music_editor'), ('${FLIX}', 'lettflix_admin')`);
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
  it.each(["status = 'approved'", "status = 'rejected', rejection_reason = 'x'", "access = 'free'", "is_featured = true", "rights_confirmed_at = now()", "access_confirmed_at = now()", "audio_ready = true", `primary_artist_id = '${A2}'`])("refuses an artist setting %s", async (change) => {
    await expect(as(ARTIST, `UPDATE music_tracks SET ${change} WHERE id = '${DRAFT}'`)).rejects.toThrow();
  });
  it("refuses an artist adding an already approved or free song", async () => {
    await expect(as(ARTIST, `INSERT INTO music_tracks (primary_artist_id, title, slug, status) VALUES ('${A1}', 'x', 'x1', 'approved')`)).rejects.toThrow("LETT Music admin");
    await expect(as(ARTIST, `INSERT INTO music_tracks (primary_artist_id, title, slug, access) VALUES ('${A1}', 'x', 'x2', 'free')`)).rejects.toThrow("LETT Music admin");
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
      await expect(as(user, `INSERT INTO music_artist_members (artist_id, user_id, role) VALUES ('${A1}', '${OTHER}', 'admin')`)).rejects.toThrow("permission denied");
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

describe("separate Lettflix and LETT Music staff", () => {
  const EXTRA = id(33);
  it("lets both LETT Music roles see hidden music, and keeps a Lettflix admin out", async () => {
    await setMusic('{"music": false}');
    expect(await songs(CHIEF)).toEqual([SONG, DRAFT]);
    expect(await songs(EDITOR)).toEqual([SONG, DRAFT]);
    expect(await songs(FLIX)).toEqual([]);
    await expect(as(FLIX, "INSERT INTO music_artists (name, slug) VALUES ('x', 'flix')")).rejects.toThrow("row-level security");
  });
  it("lets an editor prepare songs but never publish, price, feature or remove them", async () => {
    await as(EDITOR, `INSERT INTO music_tracks (id, primary_artist_id, title, slug) VALUES ('${EXTRA}', '${A1}', 'Extra', 'extra')`);
    expect(await as(EDITOR, `UPDATE music_tracks SET status = 'submitted' WHERE id = '${EXTRA}' RETURNING id`)).toHaveLength(1);
    for (const change of ["status = 'approved'", "access = 'free'", "is_featured = true", "rights_confirmed_at = now()", "deleted_at = now()"])
      await expect(as(EDITOR, `UPDATE music_tracks SET ${change} WHERE id = '${DRAFT}'`), change).rejects.toThrow("LETT Music admin");
    const facts = async (song: string) => (await db.query<{ can_upload: boolean }>(`SELECT can_upload FROM music_playback_facts('${song}', '${EDITOR}')`)).rows[0]!.can_upload;
    expect([await facts(SONG), await facts(DRAFT)]).toEqual([false, true]);
    await db.exec(`DELETE FROM music_tracks WHERE id = '${EXTRA}'`);
  });
  it("lets an editor add artists and playlists but only an admin publish them", async () => {
    await as(EDITOR, "INSERT INTO music_artists (name, slug) VALUES ('New', 'new-one')");
    await as(EDITOR, "INSERT INTO music_playlists (title) VALUES ('Official')");
    await expect(as(EDITOR, "UPDATE music_artists SET is_published = true WHERE slug = 'new-one'")).rejects.toThrow("LETT Music admin");
    await expect(as(EDITOR, "UPDATE music_playlists SET is_published = true WHERE title = 'Official'")).rejects.toThrow("LETT Music admin");
    expect(await as(CHIEF, "UPDATE music_artists SET is_published = true WHERE slug = 'new-one' RETURNING id")).toHaveLength(1);
    expect(await as(CHIEF, "UPDATE music_playlists SET is_published = true WHERE title = 'Official' RETURNING id")).toHaveLength(1);
    await db.exec("DELETE FROM music_artists WHERE slug = 'new-one'; DELETE FROM music_playlists WHERE title = 'Official'");
  });
  it("keeps decisions and numbers with the LETT Music admin", async () => {
    for (const user of [EDITOR, FLIX]) {
      await expect(as(user, `SELECT music_review_revision('${SONG}', true, NULL)`)).rejects.toThrow("LETT Music admin");
      await expect(as(user, "SELECT music_numbers(NULL, 7)")).rejects.toThrow("Not allowed");
      expect(await as(user, "SELECT id FROM music_revisions")).toEqual([]);
    }
    expect(await as(CHIEF, "SELECT music_numbers(NULL, 7) AS n")).toHaveLength(1);
  });
  it("lets each side save only its own settings, and only the overall admin launch", async () => {
    await db.exec("GRANT SELECT, INSERT, UPDATE ON cms_settings TO authenticated");
    const add = (user: string, key: string) => as(user, `INSERT INTO cms_settings VALUES ('${key}', '{}')`);
    for (const [user, key] of [[EDITOR, "musicHome"], [FLIX, "musicHome"], [CHIEF, "hero"], [LISTENER, "hero"]] as const) await expect(add(user, key), key).rejects.toThrow("row-level security");
    await add(CHIEF, "musicHome"); await add(FLIX, "hero");
    expect(await as(EDITOR, "SELECT key FROM cms_settings WHERE key = 'musicHome'")).toHaveLength(1);
    for (const user of [CHIEF, FLIX]) expect(await as(user, `UPDATE cms_settings SET value = '{"music": true}' WHERE key = 'features' RETURNING key`)).toEqual([]);
    expect(await as(ADMIN, `UPDATE cms_settings SET value = '{"music": false}' WHERE key = 'features' RETURNING key`)).toHaveLength(1);
  });
});

describe("LETT Music editors and anything submitted or live", () => {
  const [LIVE_LIST, WAITING] = [id(41), id(34)];
  const LOCKED = "Propose a change";
  beforeAll(async () => {
    await setMusic('{"music": false}');
    await db.exec(`INSERT INTO music_tracks (id, primary_artist_id, title, slug, status) VALUES ('${WAITING}', '${A1}', 'Waiting', 'waiting', 'submitted');
      INSERT INTO music_playlists (id, title, is_published) VALUES ('${LIVE_LIST}', 'Live list', true); INSERT INTO music_playlist_tracks (playlist_id, track_id) VALUES ('${LIVE_LIST}', '${SONG}');
      INSERT INTO music_track_artists (track_id, artist_id, role) VALUES ('${SONG}', '${A2}', 'featured'); INSERT INTO music_album_artists (album_id, artist_id, role) VALUES ('${ALBUM}', '${A2}', 'featured')`);
  });
  it.each([
    ["a live song", `UPDATE music_tracks SET title = 'x' WHERE id = '${SONG}'`],
    ["a live song's written credits", `UPDATE music_tracks SET credits = 'x' WHERE id = '${SONG}'`],
    ["a submitted song", `UPDATE music_tracks SET genre = 'x' WHERE id = '${WAITING}'`],
    ["a submitted song's status", `UPDATE music_tracks SET status = 'draft' WHERE id = '${WAITING}'`],
    ["a live album", `UPDATE music_albums SET cover_url = '/x.jpg' WHERE id = '${ALBUM}'`],
    ["live lyrics", `UPDATE music_lyrics SET plain_text = 'x' WHERE track_id = '${SONG}'`],
    ["a published artist page", `UPDATE music_artists SET biography = 'x' WHERE id = '${A1}'`],
    ["a published playlist", `UPDATE music_playlists SET title = 'x' WHERE id = '${LIVE_LIST}'`],
    ["songs in a published playlist", `DELETE FROM music_playlist_tracks WHERE playlist_id = '${LIVE_LIST}'`],
    ["songs added to a published playlist", `INSERT INTO music_playlist_tracks (playlist_id, track_id) VALUES ('${LIVE_LIST}', '${DRAFT}')`],
    ["artists credited on a live song", `DELETE FROM music_track_artists WHERE track_id = '${SONG}'`],
    ["a credit added to a submitted song", `INSERT INTO music_track_artists (track_id, artist_id, role) VALUES ('${WAITING}', '${A2}', 'writer')`],
    ["a credit moved onto a live song", `UPDATE music_track_artists SET role = 'writer' WHERE track_id = '${SONG}'`],
    ["artists credited on a live album", `DELETE FROM music_album_artists WHERE album_id = '${ALBUM}'`],
  ])("refuses an editor changing %s", async (_what, sql) => {
    await expect(as(EDITOR, sql)).rejects.toThrow(LOCKED);
  });
  it("still lets an editor prepare drafts and hidden pages", async () => {
    expect(await as(EDITOR, `UPDATE music_tracks SET genre = 'Praise' WHERE id = '${DRAFT}' RETURNING id`)).toHaveLength(1);
    expect(await as(EDITOR, `INSERT INTO music_track_artists (track_id, artist_id, role) VALUES ('${DRAFT}', '${A2}', 'producer') RETURNING track_id`)).toHaveLength(1);
    expect(await as(EDITOR, "UPDATE music_artists SET biography = 'Draft' WHERE slug = 'protek' RETURNING id")).toHaveLength(1);
  });
  const propose = (user: string, type: string, entity: string, proposed: object) => as<{ id: string }>(user, `INSERT INTO music_revisions (artist_id, entity_type, entity_id, proposed, submitted_by) VALUES ('${A1}', '${type}', '${entity}', '${JSON.stringify(proposed)}', '${user}') RETURNING id`);
  it("keeps the live version until a LETT Music admin approves the editor's change", async () => {
    const [song] = await propose(EDITOR, "track", SONG, { credits: "Written by Two", artists: [{ artist_id: A2, role: "writer" }] });
    const [page] = await propose(EDITOR, "artist", A1, { name: "One Voice", biography: "New words" });
    const [words] = await propose(EDITOR, "lyrics", SONG, { plain_text: "better words" });
    const now = async () => (await db.query(`SELECT t.credits, a.name, l.plain_text, (SELECT string_agg(role, ',') FROM music_track_artists WHERE track_id = t.id) AS roles FROM music_tracks t JOIN music_artists a ON a.id = t.primary_artist_id JOIN music_lyrics l ON l.track_id = t.id WHERE t.id = '${SONG}'`)).rows[0];
    expect(await now()).toEqual({ credits: null, name: "One", plain_text: "words", roles: "featured" });
    for (const r of [song, page, words]) {
      await expect(as(EDITOR, `SELECT music_review_revision('${r!.id}', true, NULL)`)).rejects.toThrow("LETT Music admin");
      await as(CHIEF, `SELECT music_review_revision('${r!.id}', true, NULL)`);
    }
    expect(await now()).toEqual({ credits: "Written by Two", name: "One Voice", plain_text: "better words", roles: "writer" });
    expect((await db.query(`SELECT 1 FROM notifications WHERE user_id = '${EDITOR}' AND title LIKE 'Approved:%'`)).rows).toHaveLength(3);
    await db.exec(`UPDATE music_artists SET name = 'One' WHERE id = '${A1}'; UPDATE music_lyrics SET plain_text = 'words' WHERE track_id = '${SONG}'`);
  });
  it("shows a proposed artist photo, banner, song cover or album cover once approved", async () => {
    const pictures = async () => (await db.query(`SELECT a.photo_url, a.banner_url, t.cover_url AS song, b.cover_url AS album FROM music_artists a, music_tracks t, music_albums b WHERE a.id = '${A1}' AND t.id = '${SONG}' AND b.id = '${ALBUM}'`)).rows[0];
    const before = await pictures();
    const made = [await propose(ARTIST, "artist", A1, { photo_url: "/p.jpg", banner_url: "/b.jpg" }), await propose(ARTIST, "track", SONG, { cover_url: "/s.jpg" }), await propose(ARTIST, "album", ALBUM, { cover_url: "/a.jpg" })];
    expect(await pictures()).toEqual(before);
    for (const [r] of made) await as(CHIEF, `SELECT music_review_revision('${r!.id}', true, NULL)`);
    expect(await pictures()).toEqual({ photo_url: "/p.jpg", banner_url: "/b.jpg", song: "/s.jpg", album: "/a.jpg" });
  });
  it("does the same for published playlists", async () => {
    const [change] = await as<{ id: string }>(EDITOR, `INSERT INTO music_playlist_revisions (playlist_id, proposed, submitted_by) VALUES ('${LIVE_LIST}', '${JSON.stringify({ title: "Better list", songs: [] })}', '${EDITOR}') RETURNING id`);
    const list = async () => (await db.query(`SELECT title, (SELECT count(*)::int FROM music_playlist_tracks WHERE playlist_id = p.id) AS songs FROM music_playlists p WHERE id = '${LIVE_LIST}'`)).rows[0];
    expect(await list()).toEqual({ title: "Live list", songs: 1 });
    for (const user of [EDITOR, FLIX, LISTENER]) await expect(as(user, `SELECT music_review_playlist_revision('${change!.id}', true, NULL)`)).rejects.toThrow("LETT Music admin");
    await as(CHIEF, `SELECT music_review_playlist_revision('${change!.id}', true, NULL)`);
    expect(await list()).toEqual({ title: "Better list", songs: 0 });
    await expect(as(LISTENER, `INSERT INTO music_playlist_revisions (playlist_id, proposed, submitted_by) VALUES ('${LIVE_LIST}', '{}', '${LISTENER}')`)).rejects.toThrow("row-level security");
  });
  it("shows an editor only their own proposals, never in someone else's name or already approved", async () => {
    expect(await as(EDITOR, `SELECT id FROM music_revisions WHERE submitted_by <> '${EDITOR}'`)).toEqual([]);
    await expect(as(EDITOR, `INSERT INTO music_revisions (artist_id, entity_type, entity_id, submitted_by) VALUES ('${A1}', 'track', '${SONG}', '${CHIEF}')`)).rejects.toThrow("row-level security");
    await expect(as(EDITOR, `INSERT INTO music_revisions (artist_id, entity_type, entity_id, submitted_by, status) VALUES ('${A1}', 'track', '${SONG}', '${EDITOR}', 'approved')`)).rejects.toThrow("row-level security");
    await db.exec(`DELETE FROM music_tracks WHERE id = '${WAITING}'; DELETE FROM music_playlists WHERE id = '${LIVE_LIST}'; DELETE FROM music_track_artists; DELETE FROM music_album_artists`);
  });
  it("lets the LETT Music admin and overall admin edit live work directly", async () => {
    for (const user of [CHIEF, ADMIN]) expect(await as(user, `UPDATE music_tracks SET credits = NULL WHERE id = '${SONG}' RETURNING id`)).toHaveLength(1);
  });
});

describe("the launch payment check", () => {
  it("is not done while subscriptions don't exist, even with a paid Pay-Per-View order", async () => {
    await db.exec("CREATE TABLE ppv_orders (status text, sandbox boolean, verified_at timestamptz); INSERT INTO ppv_orders VALUES ('paid', false, now())");
    for (const user of [CHIEF, ADMIN]) expect(await as(user, "SELECT music_payment_passed() AS ok")).toEqual([{ ok: false }]);
    await expect(as(LISTENER, "SELECT music_payment_passed()")).rejects.toThrow("Admins only");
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

describe("review decisions", () => {
  it("applies an approved change to the live song, and only an admin can decide", async () => {
    const [rev] = await as<{ id: string }>(ADMIN, "SELECT id FROM music_revisions WHERE entity_type = 'track'");
    await expect(as(ARTIST, `SELECT music_review_revision('${rev!.id}', true, NULL)`)).rejects.toThrow("LETT Music admin");
    await as(ADMIN, `SELECT music_review_revision('${rev!.id}', true, NULL)`);
    expect(await as(ADMIN, `SELECT title, status FROM music_tracks WHERE id = '${SONG}'`)).toEqual([{ title: "New", status: "approved" }]);
    await expect(as(ADMIN, `SELECT music_review_revision('${rev!.id}', true, NULL)`)).rejects.toThrow("already decided");
  });
  it("never lets a change set access, rights or status", async () => {
    await as(ARTIST, `INSERT INTO music_revisions (artist_id, entity_type, entity_id, proposed, submitted_by) VALUES ('${A1}', 'track', '${SONG}', '{"access":"free","is_featured":true}', '${ARTIST}')`);
    const [rev] = await as<{ id: string }>(ADMIN, "SELECT id FROM music_revisions WHERE status = 'submitted'");
    await as(ADMIN, `SELECT music_review_revision('${rev!.id}', true, NULL)`);
    expect(await as(ADMIN, `SELECT access, is_featured FROM music_tracks WHERE id = '${SONG}'`)).toEqual([{ access: "premium", is_featured: false }]);
  });
  it("links an approved applicant to a hidden artist page and tells them", async () => {
    const { rows } = await db.query<{ id: string }>(`INSERT INTO music_artist_applications (user_id, artist_name) VALUES ('${OTHER}', 'New Voice') RETURNING id`);
    await expect(as(OTHER, `SELECT music_review_application('${rows[0]!.id}', true, NULL, NULL)`)).rejects.toThrow("LETT Music admin");
    await as(ADMIN, `SELECT music_review_application('${rows[0]!.id}', true, NULL, NULL)`);
    expect(await as(OTHER, "SELECT name, is_published FROM music_artists WHERE slug = 'new-voice'")).toEqual([{ name: "New Voice", is_published: false }]);
    expect((await db.query(`SELECT link FROM notifications WHERE user_id = '${OTHER}' AND link = '/music/artist-admin'`)).rows).toHaveLength(1);
  });
  it("lets only the artist's own admins change the team, and never leaves it without one", async () => {
    await expect(as(ARTIST, `SELECT music_set_team_member('${A1}', 'listener@x.co', 'viewer')`)).rejects.toThrow("artist admin");
    await expect(as(RIVAL, `SELECT music_set_team_member('${A2}', 'rival@x.co', 'viewer')`)).rejects.toThrow("at least one admin");
  });
});

describe("team invitations", () => {
  const invite = (email: string, role = "viewer", by = RIVAL) => as(by, `SELECT music_invite_team('${A2}', '${email}', '${role}')`);
  const mine = (user: string) => as<{ id: string; artist_name: string; role: string }>(user, "SELECT * FROM music_my_invites()");
  const team = async () => (await as<{ email: string }>(RIVAL, `SELECT email FROM music_team('${A2}')`)).map((m) => m.email);

  it("adds nobody until they accept, then gives exactly the invited role", async () => {
    await expect(invite("listener@x.co", "viewer", ARTIST)).rejects.toThrow("artist admin");
    await invite("Listener@x.co");
    expect(await team()).toEqual(["rival@x.co"]);
    const [open] = await mine(LISTENER);
    expect(open).toMatchObject({ artist_name: "Two", role: "viewer" });
    await expect(as(ARTIST, `SELECT music_answer_invite('${open!.id}', true)`)).rejects.toThrow("no longer open");
    await as(LISTENER, `SELECT music_answer_invite('${open!.id}', true)`);
    expect(await team()).toEqual(["rival@x.co", "listener@x.co"]);
    await expect(as(LISTENER, `INSERT INTO music_tracks (primary_artist_id, title, slug) VALUES ('${A2}', 'x', 'x9')`)).rejects.toThrow("row-level security");
    await as(RIVAL, `SELECT music_set_team_member('${A2}', 'listener@x.co', 'remove')`);
    expect(await team()).toEqual(["rival@x.co"]);
  });
  it("answers the same for no account, an account, another artist's member and someone who declined", async () => {
    const emails = ["nobody@x.co", "listener@x.co", "artist@x.co"];
    for (const email of emails) expect(await invite(email)).toEqual([{ music_invite_team: "" }]);
    const [open] = await mine(LISTENER);
    await as(LISTENER, `SELECT music_answer_invite('${open!.id}', false)`);
    expect(await mine(LISTENER)).toEqual([]);
    const waiting = await as<{ email: string }>(RIVAL, `SELECT * FROM music_pending_invites('${A2}') ORDER BY email`);
    expect(waiting.map((w) => w.email)).toEqual([...emails].sort());
    expect(new Set(waiting.map((w) => Object.keys(w).join()))).toEqual(new Set(["id,email,role,expires_at"]));
    for (const email of emails) await expect(as(RIVAL, `SELECT music_set_team_member('${A2}', '${email}', 'editor')`)).rejects.toThrow("not on this team");
    const [second] = await mine(ARTIST);
    await expect(as(ARTIST, `SELECT music_answer_invite('${second!.id}', true)`)).rejects.toThrow("already manage");
  });
  it("ignores unconfirmed emails, expired invitations and cancelled ones", async () => {
    await db.exec(`DELETE FROM music_team_invites; UPDATE auth.users SET email_confirmed_at = NULL WHERE id = '${LISTENER}'`);
    await invite("listener@x.co");
    expect(await mine(LISTENER)).toEqual([]);
    await db.exec(`UPDATE auth.users SET email_confirmed_at = now() WHERE id = '${LISTENER}'`);
    const [open] = await mine(LISTENER);
    await db.exec("UPDATE music_team_invites SET created_at = now() - interval '15 days'");
    await expect(as(LISTENER, `SELECT music_answer_invite('${open!.id}', true)`)).rejects.toThrow("no longer open");
    await db.exec("UPDATE music_team_invites SET created_at = now()");
    await expect(as(ARTIST, `SELECT music_cancel_invite('${open!.id}')`)).rejects.toThrow();
    await as(RIVAL, `SELECT music_cancel_invite('${open!.id}')`);
    expect(await mine(LISTENER)).toEqual([]);
  });
  it("lets nobody skip the invitation, Lettflix admins included", async () => {
    await expect(as(ADMIN, `INSERT INTO music_artist_members (artist_id, user_id, role) VALUES ('${A2}', '${LISTENER}', 'viewer')`)).rejects.toThrow("permission denied");
    await expect(as(LISTENER, "SELECT * FROM music_team_invites")).rejects.toThrow("permission denied");
  });
});

describe("a team viewer", () => {
  it("sees the numbers but no drafts, changes, team list or full audio", async () => {
    await setMusic('{"music": false}');
    await db.exec(`INSERT INTO music_artist_members (artist_id, user_id, role) VALUES ('${A1}', '${LISTENER}', 'viewer')`);
    expect(await as(LISTENER, `SELECT music_numbers('${A1}', 7) AS n`)).toHaveLength(1);
    expect(await songs(LISTENER)).toEqual([]);
    await db.exec(`INSERT INTO music_lyrics (track_id, plain_text, status) VALUES ('${DRAFT}', 'unfinished', 'draft') ON CONFLICT DO NOTHING; INSERT INTO music_feature_requests (artist_id, track_id) VALUES ('${A1}', '${SONG}'); INSERT INTO music_track_artists (track_id, artist_id, role) VALUES ('${DRAFT}', '${A1}', 'writer')`);
    for (const table of ["music_albums", "music_tracks", "music_lyrics", "music_revisions", "music_feature_requests", "music_track_artists"]) expect(await as(LISTENER, `SELECT * FROM ${table}`)).toEqual([]);
    expect(await as(LISTENER, "SELECT user_id FROM music_artist_members")).toEqual([{ user_id: LISTENER }]);
    expect((await db.query(`SELECT is_own, can_upload FROM music_playback_facts('${SONG}', '${LISTENER}')`)).rows).toEqual([{ is_own: false, can_upload: false }]);
    expect((await db.query(`SELECT is_public, is_own, can_upload FROM music_playback_facts('${DRAFT}', '${LISTENER}')`)).rows).toEqual([{ is_public: false, is_own: false, can_upload: false }]);
    await expect(as(LISTENER, `INSERT INTO music_revisions (artist_id, entity_type, entity_id, submitted_by) VALUES ('${A1}', 'track', '${SONG}', '${LISTENER}')`)).rejects.toThrow("row-level security");
  });
  it("still sees no draft after launch, and gets no alert about one", async () => {
    await setMusic('{"music": true}');
    expect(await songs(LISTENER)).toEqual([SONG]);
    expect(await as(LISTENER, "SELECT plain_text FROM music_lyrics")).toEqual([{ plain_text: "words" }]);
    const alerts = async (user: string) => (await db.query(`SELECT 1 FROM notifications WHERE user_id = '${user}' AND title = 'Sent back: Secret'`)).rows.length;
    await db.exec(`SELECT music_tell_artist('${A1}', 'Sent back: Secret', 'Reason')`);
    expect([await alerts(ARTIST), await alerts(LISTENER)]).toEqual([1, 0]);
    await db.exec(`DELETE FROM music_artist_members WHERE user_id = '${LISTENER}'`);
  });
});

describe("music settings", () => {
  it("records who changed the artist share, and from what to what", async () => {
    await db.exec("CREATE POLICY t ON cms_settings TO authenticated USING (true) WITH CHECK (true); GRANT ALL ON cms_settings TO authenticated;");
    await as(ADMIN, `INSERT INTO cms_settings VALUES ('musicRoyalties', '{"percent": 1}')`);
    await as(ADMIN, `UPDATE cms_settings SET value = '{"percent": 2}' WHERE key = 'musicRoyalties'`);
    const log = await db.query(`SELECT actor_id, metadata FROM audit_log WHERE resource_id = 'musicRoyalties' AND action = 'music_settings.update'`);
    expect(log.rows).toEqual([{ actor_id: ADMIN, metadata: { before: { percent: 1 }, after: { percent: 2 } } }]);
  });
});

describe("counting plays", () => {
  const begin = async (user = LISTENER, paid = false) => (await db.query<{ id: string }>(`SELECT music_begin_play('${user}', '${SONG}', 'album', 'ng', ${paid}) AS id`)).rows[0]!.id;
  const finish = async (session: string, user = LISTENER) => (await db.query<{ ok: boolean }>(`SELECT music_finish_play('${user}', '${session}') AS ok`)).rows[0]!.ok;
  const wait = (session: string) => db.exec(`UPDATE music_play_sessions SET started_at = now() - interval '31 seconds' WHERE id = '${session}'`);
  it("counts once, only after 30 seconds, and never from a browser", async () => {
    const session = await begin();
    expect(await finish(session)).toBe(false);
    await wait(session);
    expect(await finish(session)).toBe(true);
    expect(await finish(session)).toBe(false);
    await expect(as(LISTENER, `SELECT music_finish_play('${LISTENER}', '${session}')`)).rejects.toThrow("permission denied");
  });
  it("cannot count two songs at once and counts a song at most 5 times a day", async () => {
    const first = await begin(); await wait(first); const second = await begin();
    expect(await finish(first)).toBe(false);
    await wait(second); await finish(second);
    for (let i = 0; i < 25; i++) { const s = await begin(); await wait(s); await finish(s); }
    expect((await db.query("SELECT count(*)::int AS n FROM music_plays")).rows).toEqual([{ n: 5 }]);
  });
  it("shows an artist their totals, hides small countries, and refuses rivals", async () => {
    const [own] = await as<{ n: { plays: number; listeners: number; countries: unknown[] } }>(ARTIST, `SELECT music_numbers('${A1}', 7) AS n`);
    expect(own!.n).toMatchObject({ plays: 5, listeners: 1, countries: [] });
    await expect(as(RIVAL, `SELECT music_numbers('${A1}', 7)`)).rejects.toThrow("Not allowed");
    await expect(as(ARTIST, "SELECT music_numbers(NULL, 7)")).rejects.toThrow("Not allowed");
  });
  it("marks a play as paid from the plan at its start, and never for admins or artist teams", async () => {
    await db.exec("DELETE FROM music_plays");
    const paid = async (user: string, plan: boolean) => {
      const session = await begin(user, plan); await wait(session);
      const [open] = (await db.query<{ paid_plan: boolean }>(`SELECT paid_plan FROM music_play_sessions WHERE id = '${session}'`)).rows;
      expect(await finish(session, user)).toBe(true);
      const [play] = (await db.query<{ paid_plan: boolean }>(`SELECT paid_plan FROM music_plays WHERE user_id = '${user}' ORDER BY created_at DESC LIMIT 1`)).rows;
      expect(play!.paid_plan).toBe(open!.paid_plan);
      return play!.paid_plan;
    };
    expect(await paid(LISTENER, true)).toBe(true);
    expect(await paid(LISTENER, false)).toBe(false);
    for (const user of [ADMIN, ARTIST, RIVAL]) expect(await paid(user, true)).toBe(false);
    await expect(as(LISTENER, `SELECT music_begin_play('${LISTENER}', '${SONG}', 'album', 'ng', true)`)).rejects.toThrow("permission denied");
  });
});
