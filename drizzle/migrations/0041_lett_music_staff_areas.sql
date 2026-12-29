-- Lettflix and LETT Music each get their own admins and editors. 'admin' stays the overall admin with everything.
-- Role names are compared as text because values added to an enum cannot be used in the transaction that adds them.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'lettflix_admin';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'lettflix_editor';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'music_admin';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'music_editor';

CREATE FUNCTION public.is_staff(_user_id uuid, _area text, _editors boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id
    AND (role::text = 'admin' OR role::text = _area || '_admin' OR (_editors AND role::text = _area || '_editor')));
$$;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid, text, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid, text, boolean) TO authenticated, service_role;

-- Music tables: the same rules as before, asked of LETT Music staff. Editors prepare content; money, people and decisions stay with admins.
DO $$
DECLARE p record; editors text; pattern text := 'has_role\((\( SELECT auth\.uid\(\) AS uid\)|auth\.uid\(\)), ''admin''::(public\.)?app_role\)'; swap text;
BEGIN
  FOR p IN SELECT tablename, policyname, qual, with_check FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'music\_%' AND concat(qual, ' ', with_check) ~ 'has_role\(' LOOP
    editors := CASE WHEN p.tablename IN ('music_artist_applications','music_artist_members','music_feature_requests','music_revisions','music_royalty_statements') THEN 'false' ELSE 'true' END;
    swap := format('public.is_staff((SELECT auth.uid()), ''music'', %s)', editors);
    EXECUTE format('ALTER POLICY %I ON public.%I', p.policyname, p.tablename)
      || coalesce(' USING (' || regexp_replace(p.qual, '(public\.)?' || pattern, swap, 'g') || ')', '')
      || coalesce(' WITH CHECK (' || regexp_replace(p.with_check, '(public\.)?' || pattern, swap, 'g') || ')', '');
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'music\_%' AND concat(qual, ' ', with_check) ~ 'has_role\(') THEN RAISE EXCEPTION 'a music policy still asks for the overall admin'; END IF;
END $$;

-- Admin-only music actions, unchanged except for who counts as an admin.
DO $$
DECLARE f record; body text;
BEGIN
  FOR f IN SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
    AND p.proname IN ('music_require_decision','music_can_run_team','music_numbers','music_notify_followers','music_set_team_member','music_payment_passed') LOOP
    body := regexp_replace(pg_get_functiondef(f.oid), 'public\.has_role\(auth\.uid\(\), ?''admin''\)', 'public.is_staff(auth.uid(), ''music'', false)', 'g');
    IF body ~ 'has_role' OR body !~ 'is_staff' THEN RAISE EXCEPTION '% was not updated', f.proname; END IF;
    EXECUTE replace(body, 'Only a Lettflix admin', 'Only a LETT Music admin');
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.music_guard_item() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  n jsonb := to_jsonb(NEW);
  o jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE '{"status":"draft","access":"premium","is_featured":false,"audio_ready":false,"preview_ready":false}'::jsonb END;
  privileged boolean := auth.uid() IS NULL OR public.is_staff(auth.uid(), 'music', false);
  editor boolean := NOT privileged AND public.is_staff(auth.uid(), 'music', true);
  k text;
BEGIN
  IF NOT privileged THEN
    -- LETT Music editors may correct live items; artists propose a change instead.
    IF o->>'status' NOT IN ('draft','rejected') THEN
      IF NOT editor THEN RAISE EXCEPTION 'This item is locked. Propose a change instead'; END IF;
      IF n->>'status' <> o->>'status' THEN RAISE EXCEPTION 'Only a LETT Music admin can approve or reject'; END IF;
      FOREACH k IN ARRAY ARRAY['kids_safe','blocked_countries','primary_artist_id'] LOOP
        IF n ? k AND n->k IS DISTINCT FROM o->k THEN RAISE EXCEPTION 'Only a LETT Music admin can change % once it is submitted or live', k; END IF;
      END LOOP;
    END IF;
    IF NEW.status NOT IN ('draft','submitted') AND n->>'status' <> o->>'status' THEN RAISE EXCEPTION 'Only a LETT Music admin can approve or reject'; END IF;
    FOREACH k IN ARRAY ARRAY['access','is_featured','rights_confirmed_at','access_confirmed_at','deleted_at','rejection_reason','audio_ready','preview_ready'] LOOP
      IF n ? k AND nullif(n->k, 'null'::jsonb) IS DISTINCT FROM nullif(o->k, 'null'::jsonb) THEN RAISE EXCEPTION 'Only a LETT Music admin can change %', k; END IF;
    END LOOP;
    IF NOT editor AND TG_OP = 'UPDATE' AND n->>'primary_artist_id' IS DISTINCT FROM o->>'primary_artist_id' THEN RAISE EXCEPTION 'The main artist cannot be changed'; END IF;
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

-- Artist pages and official playlists have no approval status, so editors are stopped from publishing them here.
CREATE FUNCTION public.music_guard_publish() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n jsonb := to_jsonb(NEW); o jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE '{"is_published":false,"is_featured":false}'::jsonb END; k text;
BEGIN
  IF auth.uid() IS NULL OR n->>'owner_user_id' = auth.uid()::text OR public.is_staff(auth.uid(), 'music', false) THEN RETURN NEW; END IF;
  FOREACH k IN ARRAY ARRAY['is_published','is_featured','deleted_at'] LOOP
    IF n ? k AND nullif(n->k, 'null'::jsonb) IS DISTINCT FROM nullif(o->k, 'null'::jsonb) THEN RAISE EXCEPTION 'Only a LETT Music admin can publish, feature or remove this'; END IF;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.music_guard_publish() FROM public, anon, authenticated;
CREATE TRIGGER music_artists_guard BEFORE INSERT OR UPDATE ON public.music_artists FOR EACH ROW EXECUTE FUNCTION public.music_guard_publish();
CREATE TRIGGER music_playlists_guard BEFORE INSERT OR UPDATE ON public.music_playlists FOR EACH ROW EXECUTE FUNCTION public.music_guard_publish();

CREATE OR REPLACE FUNCTION public.music_playback_facts(_track_id uuid, _user_id uuid)
RETURNS TABLE(is_public boolean, is_admin boolean, is_own boolean, can_upload boolean, access text, blocked_countries text[], duration_seconds integer, audio_path text, preview_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT t.id IN (SELECT public.music_public_track_ids()),
    public.is_staff(_user_id, 'music', true),
    own.yes,
    public.is_staff(_user_id, 'music', false) OR (t.status IN ('draft','rejected') AND t.deleted_at IS NULL AND (own.yes OR public.is_staff(_user_id, 'music', true))),
    t.access, t.blocked_countries, t.duration_seconds, f.audio_path, f.preview_path
  FROM public.music_tracks t JOIN public.music_artists a ON a.id = t.primary_artist_id
  CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM public.music_artist_members m WHERE m.artist_id = t.primary_artist_id AND m.user_id = _user_id AND a.deleted_at IS NULL AND m.role IN ('admin','editor')) AS yes) own
  LEFT JOIN public.music_track_files f ON f.track_id = t.id WHERE t.id = _track_id;
$$;

CREATE OR REPLACE FUNCTION public.music_begin_play(_user_id uuid, _track_id uuid, _source text, _country text, _paid_plan boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE new_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('music-play:' || _user_id::text, 0));
  DELETE FROM public.music_play_sessions WHERE user_id = _user_id;
  INSERT INTO public.music_play_sessions (user_id, track_id, source, country, paid_plan) VALUES (_user_id, _track_id, _source, nullif(upper(_country), ''),
    coalesce(_paid_plan, false) AND NOT public.is_staff(_user_id, 'music', true) AND NOT EXISTS (SELECT 1 FROM public.music_artist_members WHERE user_id = _user_id)) RETURNING id INTO new_id;
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.music_tell_admins(_title text, _body text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, link)
  SELECT DISTINCT user_id, 'music_review', _title, _body, '/music/admin?tab=approvals' FROM public.user_roles WHERE role::text IN ('admin','music_admin');
$$;

-- Each side saves only its own settings. Feature switches, including the LETT Music launch, stay with the overall admin.
DROP POLICY IF EXISTS "settings admin read" ON public.cms_settings;
DROP POLICY IF EXISTS "settings admin write" ON public.cms_settings;
CREATE POLICY "settings staff read" ON public.cms_settings FOR SELECT TO authenticated USING (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (key IN ('nav','hero','footer','bottomNav','appLinks') AND (SELECT public.is_staff((SELECT auth.uid()), 'lettflix', false)))
  OR (key IN ('musicRoyalties','musicLaunch') AND (SELECT public.is_staff((SELECT auth.uid()), 'music', false)))
  OR (key = 'musicHome' AND (SELECT public.is_staff((SELECT auth.uid()), 'music', true))));
CREATE POLICY "settings staff add" ON public.cms_settings FOR INSERT TO authenticated WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (key IN ('nav','hero','footer','bottomNav','appLinks') AND (SELECT public.is_staff((SELECT auth.uid()), 'lettflix', false)))
  OR (key IN ('musicHome','musicRoyalties','musicLaunch') AND (SELECT public.is_staff((SELECT auth.uid()), 'music', false))));
CREATE POLICY "settings staff edit" ON public.cms_settings FOR UPDATE TO authenticated USING (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (key IN ('nav','hero','footer','bottomNav','appLinks') AND (SELECT public.is_staff((SELECT auth.uid()), 'lettflix', false)))
  OR (key IN ('musicHome','musicRoyalties','musicLaunch') AND (SELECT public.is_staff((SELECT auth.uid()), 'music', false)))
) WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (key IN ('nav','hero','footer','bottomNav','appLinks') AND (SELECT public.is_staff((SELECT auth.uid()), 'lettflix', false)))
  OR (key IN ('musicHome','musicRoyalties','musicLaunch') AND (SELECT public.is_staff((SELECT auth.uid()), 'music', false))));
CREATE POLICY "settings overall admin delete" ON public.cms_settings FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
