-- LETT Music foundation. Everything stays hidden while cms_settings.features.music is not exactly true.

-- Visitors must be able to read the switches for any switch (music included) to work for them.
CREATE POLICY "settings features public read" ON public.cms_settings FOR SELECT TO anon, authenticated USING (key = 'features');

-- ---------- Tables ----------
CREATE TABLE public.music_artists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  photo_url text,
  banner_url text,
  biography text CHECK (length(biography) <= 5000),
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  pinned_track_id uuid,
  is_featured boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.music_artist_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  artist_name text NOT NULL,
  message text,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  identity_path text,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','approved','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.music_artist_members (
  artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE CASCADE,
  user_id uuid NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('admin','editor','viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (artist_id, user_id)
);
CREATE TABLE public.music_albums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  slug text NOT NULL UNIQUE,
  album_type text NOT NULL DEFAULT 'album' CHECK (album_type IN ('album','ep','single')),
  cover_url text,
  release_date date,
  description text,
  copyright_line text,
  is_featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved','rejected')),
  rejection_reason text,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.music_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE RESTRICT,
  album_id uuid REFERENCES public.music_albums(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  slug text NOT NULL UNIQUE,
  disc_number integer NOT NULL DEFAULT 1 CHECK (disc_number > 0),
  track_number integer CHECK (track_number > 0),
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  cover_url text,
  genre text,
  language text,
  credits text,
  copyright_line text,
  release_date date,
  kids_safe boolean NOT NULL DEFAULT false,
  access text NOT NULL DEFAULT 'premium' CHECK (access IN ('free','premium')),
  rights_confirmed_at timestamptz,
  blocked_countries text[] NOT NULL DEFAULT '{}',
  audio_ready boolean NOT NULL DEFAULT false,
  preview_ready boolean NOT NULL DEFAULT false,
  is_featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved','rejected')),
  rejection_reason text,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.music_artists ADD CONSTRAINT music_artists_pinned_track_fk FOREIGN KEY (pinned_track_id) REFERENCES public.music_tracks(id) ON DELETE SET NULL;
-- Server only: never granted to a browser role.
CREATE TABLE public.music_track_files (
  track_id uuid PRIMARY KEY REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  audio_path text,
  preview_path text,
  rights_confirmed_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.music_lyrics (
  track_id uuid PRIMARY KEY REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  plain_text text,
  synced_lines jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved','rejected')),
  rejection_reason text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.music_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type IN ('artist','album','track','lyrics','takedown')),
  entity_id uuid NOT NULL,
  proposed jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_by uuid,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','approved','rejected')),
  rejection_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.music_album_artists (
  album_id uuid NOT NULL REFERENCES public.music_albums(id) ON DELETE CASCADE,
  artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'featured' CHECK (role IN ('main','featured','producer','writer')),
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (album_id, artist_id, role)
);
CREATE TABLE public.music_track_artists (
  track_id uuid NOT NULL REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'featured' CHECK (role IN ('main','featured','producer','writer')),
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (track_id, artist_id, role)
);
CREATE TABLE public.music_playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
  description text,
  cover_url text,
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (owner_user_id IS NULL OR NOT is_published)
);
COMMENT ON COLUMN public.music_playlists.owner_user_id IS 'NULL = Lettflix playlist; otherwise a private personal playlist';
CREATE TABLE public.music_playlist_tracks (
  playlist_id uuid NOT NULL REFERENCES public.music_playlists(id) ON DELETE CASCADE,
  track_id uuid NOT NULL REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (playlist_id, track_id)
);
CREATE TABLE public.music_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  track_id uuid REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  album_id uuid REFERENCES public.music_albums(id) ON DELETE CASCADE,
  playlist_id uuid REFERENCES public.music_playlists(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(track_id, album_id, playlist_id) = 1),
  UNIQUE (user_id, track_id), UNIQUE (user_id, album_id), UNIQUE (user_id, playlist_id)
);
CREATE TABLE public.music_follows (
  user_id uuid NOT NULL,
  artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, artist_id)
);
CREATE TABLE public.music_plays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  track_id uuid NOT NULL REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('artist','album','playlist','search','library','autoplay','other')),
  country text,
  seconds integer NOT NULL CHECK (seconds >= 30),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.music_feature_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE CASCADE,
  album_id uuid REFERENCES public.music_albums(id) ON DELETE CASCADE,
  track_id uuid REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  message text,
  requested_by uuid,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','approved','rejected')),
  rejection_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(album_id, track_id) = 1)
);
CREATE TABLE public.music_royalty_statements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE RESTRICT,
  period_start date NOT NULL,
  period_end date NOT NULL CHECK (period_end >= period_start),
  plays bigint NOT NULL CHECK (plays >= 0),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','paid')),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (artist_id, period_start, currency)
);

CREATE INDEX ON public.music_artists (sort_order, id);
CREATE INDEX ON public.music_artists (pinned_track_id);
CREATE INDEX ON public.music_artist_applications (user_id);
CREATE INDEX ON public.music_albums (primary_artist_id);
CREATE INDEX ON public.music_tracks (primary_artist_id);
CREATE INDEX ON public.music_tracks (album_id, disc_number, track_number);
CREATE INDEX ON public.music_revisions (artist_id);
CREATE INDEX ON public.music_album_artists (artist_id);
CREATE INDEX ON public.music_track_artists (artist_id);
CREATE INDEX ON public.music_playlists (owner_user_id);
CREATE INDEX ON public.music_playlist_tracks (track_id);
CREATE INDEX ON public.music_library (track_id);
CREATE INDEX ON public.music_library (album_id);
CREATE INDEX ON public.music_library (playlist_id);
CREATE INDEX ON public.music_follows (artist_id);
CREATE INDEX ON public.music_plays (user_id, created_at DESC);
CREATE INDEX ON public.music_plays (track_id, created_at DESC);
CREATE INDEX ON public.music_feature_requests (artist_id);
CREATE INDEX ON public.music_feature_requests (album_id);
CREATE INDEX ON public.music_feature_requests (track_id);

-- ---------- Visibility helpers (set-returning, evaluated once per query) ----------
CREATE FUNCTION public.music_is_live() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.cms_settings WHERE key = 'features' AND value->'music' = 'true'::jsonb);
$$;
CREATE FUNCTION public.music_public_artist_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.music_artists WHERE (SELECT public.music_is_live()) AND is_published AND deleted_at IS NULL;
$$;
-- A shared album survives the removal of one main artist while another main artist is still published.
CREATE FUNCTION public.music_public_album_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT al.id FROM public.music_albums al
  WHERE al.status = 'approved' AND al.deleted_at IS NULL AND coalesce(al.release_date, current_date) <= current_date
    AND (al.primary_artist_id IN (SELECT public.music_public_artist_ids())
      OR al.id IN (SELECT l.album_id FROM public.music_album_artists l WHERE l.role = 'main' AND l.artist_id IN (SELECT public.music_public_artist_ids())));
$$;
CREATE FUNCTION public.music_public_track_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id FROM public.music_tracks t
  WHERE t.status = 'approved' AND t.deleted_at IS NULL AND coalesce(t.release_date, current_date) <= current_date
    AND t.primary_artist_id IN (SELECT public.music_public_artist_ids())
    AND (t.album_id IS NULL OR t.album_id IN (SELECT public.music_public_album_ids()));
$$;
CREATE FUNCTION public.music_my_artist_ids(_can_edit boolean DEFAULT false) RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.artist_id FROM public.music_artist_members m JOIN public.music_artists a ON a.id = m.artist_id
  WHERE m.user_id = auth.uid() AND a.deleted_at IS NULL AND (NOT _can_edit OR m.role IN ('admin','editor'));
$$;
CREATE FUNCTION public.music_editable_track_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.music_tracks WHERE primary_artist_id IN (SELECT public.music_my_artist_ids(true)) AND status IN ('draft','rejected') AND deleted_at IS NULL;
$$;
CREATE FUNCTION public.music_editable_album_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.music_albums WHERE primary_artist_id IN (SELECT public.music_my_artist_ids(true)) AND status IN ('draft','rejected') AND deleted_at IS NULL;
$$;
-- Everything the server needs to decide playback. Service role only: it returns private file paths.
CREATE FUNCTION public.music_playback_facts(_track_id uuid, _user_id uuid)
RETURNS TABLE (is_public boolean, is_admin boolean, is_own boolean, can_upload boolean, access text, blocked_countries text[], duration_seconds integer, audio_path text, preview_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id IN (SELECT public.music_public_track_ids()),
    public.has_role(_user_id, 'admin'),
    EXISTS (SELECT 1 FROM public.music_artist_members m WHERE m.artist_id = t.primary_artist_id AND m.user_id = _user_id AND a.deleted_at IS NULL),
    public.has_role(_user_id, 'admin') OR (t.status IN ('draft','rejected') AND t.deleted_at IS NULL AND EXISTS (
      SELECT 1 FROM public.music_artist_members m WHERE m.artist_id = t.primary_artist_id AND m.user_id = _user_id AND a.deleted_at IS NULL AND m.role IN ('admin','editor'))),
    t.access, t.blocked_countries, t.duration_seconds, f.audio_path, f.preview_path
  FROM public.music_tracks t JOIN public.music_artists a ON a.id = t.primary_artist_id
  LEFT JOIN public.music_track_files f ON f.track_id = t.id WHERE t.id = _track_id;
$$;

-- ---------- Review rules enforced in the database ----------
CREATE FUNCTION public.music_guard_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n jsonb := to_jsonb(NEW);
  o jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE '{"status":"draft","access":"premium","is_featured":false,"audio_ready":false,"preview_ready":false}'::jsonb END;
  privileged boolean := auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin');
  k text;
BEGIN
  IF NOT privileged THEN
    IF o->>'status' NOT IN ('draft','rejected') THEN RAISE EXCEPTION 'This item is locked. Propose a change instead'; END IF;
    IF NEW.status NOT IN ('draft','submitted') AND n->>'status' <> o->>'status' THEN RAISE EXCEPTION 'Only a Lettflix admin can approve or reject'; END IF;
    FOREACH k IN ARRAY ARRAY['access','is_featured','rights_confirmed_at','deleted_at','rejection_reason','audio_ready','preview_ready'] LOOP
      IF n ? k AND nullif(n->k, 'null'::jsonb) IS DISTINCT FROM nullif(o->k, 'null'::jsonb) THEN RAISE EXCEPTION 'Only a Lettflix admin can change %', k; END IF;
    END LOOP;
    IF TG_OP = 'UPDATE' AND n->>'primary_artist_id' IS DISTINCT FROM o->>'primary_artist_id' THEN RAISE EXCEPTION 'The main artist cannot be changed'; END IF;
    IF TG_TABLE_NAME = 'music_tracks' AND n->>'album_id' IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.music_albums WHERE id = (n->>'album_id')::uuid AND primary_artist_id = (n->>'primary_artist_id')::uuid)
    THEN RAISE EXCEPTION 'That album belongs to another artist'; END IF;
  END IF;

  IF NEW.status IN ('submitted','approved') THEN NEW.rejection_reason := NULL; END IF;
  IF NEW.status = 'rejected' AND coalesce(trim(NEW.rejection_reason), '') = '' THEN RAISE EXCEPTION 'Give a reason when sending an item back'; END IF;

  IF NEW.status = 'approved' AND TG_TABLE_NAME = 'music_tracks' THEN
    IF n->>'rights_confirmed_at' IS NULL THEN RAISE EXCEPTION '"%" needs its rights confirmed', n->>'title'; END IF;
    IF coalesce(n->>'cover_url', (SELECT cover_url FROM public.music_albums WHERE id = (n->>'album_id')::uuid), '') = '' THEN RAISE EXCEPTION '"%" needs a cover', n->>'title'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.music_track_files WHERE track_id = (n->>'id')::uuid AND audio_path IS NOT NULL AND preview_path IS NOT NULL)
    THEN RAISE EXCEPTION '"%" needs its song file and 30-second preview', n->>'title'; END IF;
  ELSIF NEW.status = 'approved' AND TG_TABLE_NAME = 'music_albums' AND o->>'status' <> 'approved' THEN
    IF coalesce(n->>'cover_url', '') = '' THEN RAISE EXCEPTION '"%" needs a cover', n->>'title'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.music_tracks WHERE album_id = (n->>'id')::uuid AND status = 'approved' AND deleted_at IS NULL)
    THEN RAISE EXCEPTION '"%" needs at least one published song', n->>'title'; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER music_albums_guard BEFORE INSERT OR UPDATE ON public.music_albums FOR EACH ROW EXECUTE FUNCTION public.music_guard_item();
CREATE TRIGGER music_tracks_guard BEFORE INSERT OR UPDATE ON public.music_tracks FOR EACH ROW EXECUTE FUNCTION public.music_guard_item();
CREATE TRIGGER music_lyrics_guard BEFORE INSERT OR UPDATE ON public.music_lyrics FOR EACH ROW EXECUTE FUNCTION public.music_guard_item();
CREATE TRIGGER music_artists_updated BEFORE UPDATE ON public.music_artists FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER music_playlists_updated BEFORE UPDATE ON public.music_playlists FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER music_applications_updated BEFORE UPDATE ON public.music_artist_applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.music_sync_file_flags() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.music_tracks SET audio_ready = NEW.audio_path IS NOT NULL, preview_ready = NEW.preview_path IS NOT NULL
  WHERE id = NEW.track_id AND (audio_ready, preview_ready) IS DISTINCT FROM (NEW.audio_path IS NOT NULL, NEW.preview_path IS NOT NULL);
  RETURN NEW;
END $$;
CREATE TRIGGER music_track_files_flags AFTER INSERT OR UPDATE ON public.music_track_files FOR EACH ROW EXECUTE FUNCTION public.music_sync_file_flags();

CREATE FUNCTION public.music_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n jsonb := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  changed jsonb := '[]'::jsonb;
BEGIN
  IF n->>'owner_user_id' IS NOT NULL THEN RETURN NULL; END IF; -- personal playlists stay private
  IF TG_OP = 'UPDATE' THEN
    SELECT coalesce(jsonb_agg(e.key), '[]'::jsonb) INTO changed FROM jsonb_each(n) e WHERE e.key <> 'updated_at' AND e.value IS DISTINCT FROM to_jsonb(OLD)->e.key;
    IF changed = '[]'::jsonb THEN RETURN NULL; END IF;
    IF TG_TABLE_NAME = 'music_tracks' AND changed ? 'rights_confirmed_at' THEN
      INSERT INTO public.music_track_files (track_id, rights_confirmed_by) VALUES ((n->>'id')::uuid, CASE WHEN n->>'rights_confirmed_at' IS NOT NULL THEN auth.uid() END)
      ON CONFLICT (track_id) DO UPDATE SET rights_confirmed_by = excluded.rights_confirmed_by;
    END IF;
  END IF;
  INSERT INTO public.audit_log (actor_id, action, resource_type, resource_id, metadata)
  VALUES (auth.uid(), TG_TABLE_NAME || '.' || lower(TG_OP), TG_TABLE_NAME, coalesce(n->>'id', n->>'track_id', n->>'artist_id'),
    jsonb_strip_nulls(jsonb_build_object('name', coalesce(n->>'title', n->>'name'), 'status', n->>'status', 'reason', n->>'rejection_reason', 'changed', changed)));
  RETURN NULL;
END $$;
CREATE TRIGGER music_artists_audit AFTER INSERT OR UPDATE OR DELETE ON public.music_artists FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_members_audit AFTER INSERT OR UPDATE OR DELETE ON public.music_artist_members FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_albums_audit AFTER INSERT OR UPDATE OR DELETE ON public.music_albums FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_tracks_audit AFTER INSERT OR UPDATE OR DELETE ON public.music_tracks FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_lyrics_audit AFTER INSERT OR UPDATE OR DELETE ON public.music_lyrics FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_playlists_audit AFTER INSERT OR UPDATE OR DELETE ON public.music_playlists FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_revisions_audit AFTER INSERT OR UPDATE ON public.music_revisions FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_features_audit AFTER INSERT OR UPDATE ON public.music_feature_requests FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_applications_audit AFTER INSERT OR UPDATE ON public.music_artist_applications FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE TRIGGER music_royalties_audit AFTER INSERT OR UPDATE ON public.music_royalty_statements FOR EACH ROW EXECUTE FUNCTION public.music_audit();

-- ---------- Grants ----------
REVOKE ALL ON public.music_artists, public.music_artist_applications, public.music_artist_members, public.music_albums, public.music_tracks,
  public.music_track_files, public.music_lyrics, public.music_revisions, public.music_album_artists, public.music_track_artists, public.music_playlists,
  public.music_playlist_tracks, public.music_library, public.music_follows, public.music_plays, public.music_feature_requests, public.music_royalty_statements
  FROM anon, authenticated;
GRANT ALL ON public.music_artists, public.music_artist_applications, public.music_artist_members, public.music_albums, public.music_tracks,
  public.music_track_files, public.music_lyrics, public.music_revisions, public.music_album_artists, public.music_track_artists, public.music_playlists,
  public.music_playlist_tracks, public.music_library, public.music_follows, public.music_plays, public.music_feature_requests, public.music_royalty_statements
  TO service_role;
GRANT SELECT ON public.music_artists, public.music_albums, public.music_tracks, public.music_album_artists, public.music_track_artists, public.music_playlists, public.music_playlist_tracks TO anon;
-- Artists, albums and songs are removed with deleted_at, never erased from a browser.
GRANT SELECT, INSERT, UPDATE ON public.music_artists, public.music_albums, public.music_tracks, public.music_lyrics, public.music_revisions, public.music_feature_requests, public.music_royalty_statements TO authenticated;
GRANT SELECT, UPDATE ON public.music_artist_applications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.music_artist_members, public.music_album_artists, public.music_track_artists, public.music_playlists, public.music_playlist_tracks TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.music_library, public.music_follows TO authenticated;
GRANT SELECT ON public.music_plays TO authenticated;

REVOKE EXECUTE ON FUNCTION public.music_is_live(), public.music_public_artist_ids(), public.music_public_album_ids(), public.music_public_track_ids(),
  public.music_my_artist_ids(boolean), public.music_editable_track_ids(), public.music_editable_album_ids(), public.music_playback_facts(uuid, uuid),
  public.music_guard_item(), public.music_sync_file_flags(), public.music_audit() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.music_is_live(), public.music_public_artist_ids(), public.music_public_album_ids(), public.music_public_track_ids() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.music_my_artist_ids(boolean), public.music_editable_track_ids(), public.music_editable_album_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.music_playback_facts(uuid, uuid) TO service_role;

-- ---------- Row security ----------
ALTER TABLE public.music_artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_artist_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_artist_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_track_files ENABLE ROW LEVEL SECURITY; -- deliberately no policies
ALTER TABLE public.music_lyrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_album_artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_track_artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_playlist_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_plays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_feature_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_royalty_statements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public artists" ON public.music_artists FOR SELECT TO anon USING (id IN (SELECT public.music_public_artist_ids()));
CREATE POLICY "read artists" ON public.music_artists FOR SELECT TO authenticated USING (id IN (SELECT public.music_public_artist_ids()) OR id IN (SELECT public.music_my_artist_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "admins add artists" ON public.music_artists FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "admins edit artists" ON public.music_artists FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- No applicant insert yet: the sign-up page and its document retention arrive together in the next phase.
CREATE POLICY "read own application" ON public.music_artist_applications FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "admins review applications" ON public.music_artist_applications FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "read artist team" ON public.music_artist_members FOR SELECT TO authenticated USING (artist_id IN (SELECT public.music_my_artist_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "admins add team" ON public.music_artist_members FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "admins edit team" ON public.music_artist_members FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "admins remove team" ON public.music_artist_members FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "public albums" ON public.music_albums FOR SELECT TO anon USING (id IN (SELECT public.music_public_album_ids()));
CREATE POLICY "read albums" ON public.music_albums FOR SELECT TO authenticated USING (id IN (SELECT public.music_public_album_ids()) OR primary_artist_id IN (SELECT public.music_my_artist_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "add albums" ON public.music_albums FOR INSERT TO authenticated WITH CHECK (primary_artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "edit albums" ON public.music_albums FOR UPDATE TO authenticated USING (id IN (SELECT public.music_editable_album_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK (primary_artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "public tracks" ON public.music_tracks FOR SELECT TO anon USING (id IN (SELECT public.music_public_track_ids()));
CREATE POLICY "read tracks" ON public.music_tracks FOR SELECT TO authenticated USING (id IN (SELECT public.music_public_track_ids()) OR primary_artist_id IN (SELECT public.music_my_artist_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "add tracks" ON public.music_tracks FOR INSERT TO authenticated WITH CHECK (primary_artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "edit tracks" ON public.music_tracks FOR UPDATE TO authenticated USING (id IN (SELECT public.music_editable_track_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK (primary_artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- Lyrics are for signed-in listeners only.
CREATE POLICY "read lyrics" ON public.music_lyrics FOR SELECT TO authenticated USING ((status = 'approved' AND track_id IN (SELECT public.music_public_track_ids())) OR track_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id IN (SELECT public.music_my_artist_ids())) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "add lyrics" ON public.music_lyrics FOR INSERT TO authenticated WITH CHECK (track_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id IN (SELECT public.music_my_artist_ids(true))) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "edit lyrics" ON public.music_lyrics FOR UPDATE TO authenticated USING ((status IN ('draft','rejected') AND track_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id IN (SELECT public.music_my_artist_ids(true)))) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK (track_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id IN (SELECT public.music_my_artist_ids(true))) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "read revisions" ON public.music_revisions FOR SELECT TO authenticated USING (artist_id IN (SELECT public.music_my_artist_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "propose revisions" ON public.music_revisions FOR INSERT TO authenticated WITH CHECK (
  artist_id IN (SELECT public.music_my_artist_ids(true)) AND submitted_by = (SELECT auth.uid()) AND status = 'submitted' AND reviewed_by IS NULL AND reviewed_at IS NULL AND rejection_reason IS NULL
  AND (entity_id = artist_id OR entity_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id = artist_id) OR entity_id IN (SELECT al.id FROM public.music_albums al WHERE al.primary_artist_id = artist_id)));
CREATE POLICY "admins review revisions" ON public.music_revisions FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "read album credits" ON public.music_album_artists FOR SELECT TO anon, authenticated USING (album_id IN (SELECT id FROM public.music_albums) AND artist_id IN (SELECT id FROM public.music_artists));
CREATE POLICY "add album credits" ON public.music_album_artists FOR INSERT TO authenticated WITH CHECK (album_id IN (SELECT public.music_editable_album_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "edit album credits" ON public.music_album_artists FOR UPDATE TO authenticated USING (album_id IN (SELECT public.music_editable_album_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK (album_id IN (SELECT public.music_editable_album_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "remove album credits" ON public.music_album_artists FOR DELETE TO authenticated USING (album_id IN (SELECT public.music_editable_album_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "read track credits" ON public.music_track_artists FOR SELECT TO anon, authenticated USING (track_id IN (SELECT id FROM public.music_tracks) AND artist_id IN (SELECT id FROM public.music_artists));
CREATE POLICY "add track credits" ON public.music_track_artists FOR INSERT TO authenticated WITH CHECK (track_id IN (SELECT public.music_editable_track_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "edit track credits" ON public.music_track_artists FOR UPDATE TO authenticated USING (track_id IN (SELECT public.music_editable_track_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK (track_id IN (SELECT public.music_editable_track_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "remove track credits" ON public.music_track_artists FOR DELETE TO authenticated USING (track_id IN (SELECT public.music_editable_track_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- Admins manage Lettflix playlists only; personal playlists are visible to their owner alone.
CREATE POLICY "public playlists" ON public.music_playlists FOR SELECT TO anon USING (owner_user_id IS NULL AND is_published AND deleted_at IS NULL AND (SELECT public.music_is_live()));
CREATE POLICY "read playlists" ON public.music_playlists FOR SELECT TO authenticated USING (owner_user_id = (SELECT auth.uid()) OR (owner_user_id IS NULL AND ((is_published AND deleted_at IS NULL AND (SELECT public.music_is_live())) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')))));
CREATE POLICY "add playlists" ON public.music_playlists FOR INSERT TO authenticated WITH CHECK ((owner_user_id = (SELECT auth.uid()) AND (SELECT public.music_is_live())) OR (owner_user_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()), 'admin'))));
CREATE POLICY "edit playlists" ON public.music_playlists FOR UPDATE TO authenticated USING (owner_user_id = (SELECT auth.uid()) OR (owner_user_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()), 'admin')))) WITH CHECK (owner_user_id = (SELECT auth.uid()) OR (owner_user_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()), 'admin'))));
CREATE POLICY "delete own playlists" ON public.music_playlists FOR DELETE TO authenticated USING (owner_user_id = (SELECT auth.uid()));
CREATE POLICY "read playlist tracks" ON public.music_playlist_tracks FOR SELECT TO anon, authenticated USING (playlist_id IN (SELECT id FROM public.music_playlists) AND track_id IN (SELECT id FROM public.music_tracks));
CREATE POLICY "add playlist tracks" ON public.music_playlist_tracks FOR INSERT TO authenticated WITH CHECK (track_id IN (SELECT id FROM public.music_tracks) AND playlist_id IN (SELECT p.id FROM public.music_playlists p WHERE p.owner_user_id = (SELECT auth.uid()) OR (p.owner_user_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()), 'admin')))));
CREATE POLICY "edit playlist tracks" ON public.music_playlist_tracks FOR UPDATE TO authenticated USING (playlist_id IN (SELECT p.id FROM public.music_playlists p WHERE p.owner_user_id = (SELECT auth.uid()) OR (p.owner_user_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()), 'admin'))))) WITH CHECK (playlist_id IN (SELECT p.id FROM public.music_playlists p WHERE p.owner_user_id = (SELECT auth.uid()) OR (p.owner_user_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()), 'admin')))));
CREATE POLICY "remove playlist tracks" ON public.music_playlist_tracks FOR DELETE TO authenticated USING (playlist_id IN (SELECT p.id FROM public.music_playlists p WHERE p.owner_user_id = (SELECT auth.uid()) OR (p.owner_user_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()), 'admin')))));

CREATE POLICY "read own library" ON public.music_library FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "add own library" ON public.music_library FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT public.music_is_live()));
CREATE POLICY "remove own library" ON public.music_library FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "read own follows" ON public.music_follows FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "add own follows" ON public.music_follows FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND artist_id IN (SELECT public.music_public_artist_ids()));
CREATE POLICY "remove own follows" ON public.music_follows FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
-- Plays are written by the server after real listening is verified.
CREATE POLICY "read own plays" ON public.music_plays FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY "read feature requests" ON public.music_feature_requests FOR SELECT TO authenticated USING (artist_id IN (SELECT public.music_my_artist_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "request features" ON public.music_feature_requests FOR INSERT TO authenticated WITH CHECK (artist_id IN (SELECT public.music_my_artist_ids(true)) AND requested_by = (SELECT auth.uid()) AND status = 'submitted' AND reviewed_by IS NULL AND reviewed_at IS NULL AND rejection_reason IS NULL
  AND (album_id IS NULL OR album_id IN (SELECT al.id FROM public.music_albums al WHERE al.primary_artist_id = artist_id)) AND (track_id IS NULL OR track_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id = artist_id)));
CREATE POLICY "admins review features" ON public.music_feature_requests FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "read statements" ON public.music_royalty_statements FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR (status <> 'draft' AND artist_id IN (SELECT m.artist_id FROM public.music_artist_members m WHERE m.user_id = (SELECT auth.uid()) AND m.role = 'admin')));
CREATE POLICY "admins add statements" ON public.music_royalty_statements FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "admins edit statements" ON public.music_royalty_statements FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- Four launch artists: names only, unpublished.
INSERT INTO public.music_artists (name, slug, sort_order) VALUES
  ('Sister Wisdom', 'sister-wisdom', 1), ('Testimony Jaga', 'testimony-jaga', 2), ('Protek', 'protek', 3), ('Daniels Mylez', 'daniels-mylez', 4);
