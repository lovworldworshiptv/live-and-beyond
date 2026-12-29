-- LETT Music: artist sign-up, review decisions, verified plays, numbers and alerts.
ALTER TABLE public.music_tracks ADD COLUMN suggested_free boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX music_one_open_application ON public.music_artist_applications (user_id) WHERE status = 'submitted';

CREATE TABLE public.music_play_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  track_id uuid NOT NULL REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  source text NOT NULL,
  country text,
  started_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.music_play_sessions (user_id);
CREATE INDEX ON public.music_play_sessions (track_id);
GRANT ALL ON public.music_play_sessions TO service_role;
ALTER TABLE public.music_play_sessions ENABLE ROW LEVEL SECURITY; -- server only

-- One open session per listener, so songs cannot be counted in parallel.
CREATE FUNCTION public.music_begin_play(_user_id uuid, _track_id uuid, _source text, _country text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE new_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('music-play:' || _user_id::text, 0));
  DELETE FROM public.music_play_sessions WHERE user_id = _user_id;
  INSERT INTO public.music_play_sessions (user_id, track_id, source, country) VALUES (_user_id, _track_id, _source, nullif(upper(_country), '')) RETURNING id INTO new_id;
  RETURN new_id;
END $$;
CREATE FUNCTION public.music_finish_play(_user_id uuid, _session_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.music_play_sessions;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('music-play:' || _user_id::text, 0));
  SELECT * INTO s FROM public.music_play_sessions WHERE id = _session_id AND user_id = _user_id;
  IF s.id IS NULL OR s.started_at > now() - interval '30 seconds' THEN RETURN false; END IF;
  DELETE FROM public.music_play_sessions WHERE id = s.id;
  IF (SELECT count(*) FROM public.music_plays WHERE user_id = _user_id AND track_id = s.track_id AND created_at > now() - interval '1 day') >= 20 THEN RETURN false; END IF;
  INSERT INTO public.music_plays (user_id, track_id, source, country, seconds) VALUES (_user_id, s.track_id, s.source, s.country, 30);
  RETURN true;
END $$;

CREATE FUNCTION public.music_popular_tracks() RETURNS TABLE (track_id uuid, plays bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.track_id, count(*) FROM public.music_plays p WHERE p.track_id IN (SELECT public.music_public_track_ids()) AND p.created_at > now() - interval '90 days'
  GROUP BY p.track_id ORDER BY count(*) DESC, p.track_id LIMIT 50;
$$;

-- Totals only: never who listened, and no country with fewer than five listeners.
CREATE FUNCTION public.music_numbers(_artist_id uuid, _days integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR coalesce(_artist_id IN (SELECT public.music_my_artist_ids()), false)) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  WITH p AS (
    SELECT pl.*, t.title FROM public.music_plays pl JOIN public.music_tracks t ON t.id = pl.track_id
    WHERE (_artist_id IS NULL OR t.primary_artist_id = _artist_id) AND (_days IS NULL OR pl.created_at > now() - make_interval(days => _days))
  )
  SELECT jsonb_build_object(
    'plays', (SELECT count(*) FROM p),
    'listeners', (SELECT count(DISTINCT user_id) FROM p),
    'followers', (SELECT count(*) FROM public.music_follows f WHERE _artist_id IS NULL OR f.artist_id = _artist_id),
    'songs', coalesce((SELECT jsonb_agg(x) FROM (SELECT title AS name, count(*) AS plays FROM p GROUP BY track_id, title ORDER BY count(*) DESC, title LIMIT 10) x), '[]'),
    'countries', coalesce((SELECT jsonb_agg(x) FROM (SELECT country AS name, count(*) AS plays FROM p WHERE country IS NOT NULL GROUP BY country HAVING count(DISTINCT user_id) >= 5 ORDER BY count(*) DESC, country LIMIT 10) x), '[]'),
    'sources', coalesce((SELECT jsonb_agg(x) FROM (SELECT source AS name, count(*) AS plays FROM p GROUP BY source ORDER BY count(*) DESC, source) x), '[]')
  ) INTO result;
  RETURN result;
END $$;

-- ---------- Alerts ----------
CREATE FUNCTION public.music_tell_admins(_title text, _body text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, link) SELECT DISTINCT user_id, 'music_review', _title, _body, '/admin' FROM public.user_roles WHERE role = 'admin';
$$;
CREATE FUNCTION public.music_tell_artist(_artist_id uuid, _title text, _body text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, link) SELECT user_id, 'music_review', _title, _body, '/music/artist-admin' FROM public.music_artist_members WHERE artist_id = _artist_id;
$$;
CREATE FUNCTION public.music_review_alerts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n jsonb := to_jsonb(NEW);
  what text := CASE TG_TABLE_NAME WHEN 'music_albums' THEN 'album' WHEN 'music_tracks' THEN 'song' WHEN 'music_lyrics' THEN 'lyrics' WHEN 'music_feature_requests' THEN 'homepage request'
    WHEN 'music_artist_applications' THEN 'artist application' ELSE CASE WHEN n->>'entity_type' = 'takedown' THEN 'takedown request' ELSE 'change' END END;
  artist uuid := CASE WHEN TG_TABLE_NAME = 'music_lyrics' THEN (SELECT primary_artist_id FROM public.music_tracks WHERE id = (n->>'track_id')::uuid) ELSE coalesce(n->>'primary_artist_id', n->>'artist_id')::uuid END;
  label text := coalesce(n->>'title', n->>'artist_name', (SELECT title FROM public.music_tracks WHERE id = coalesce(n->>'track_id', n->>'entity_id')::uuid), (SELECT title FROM public.music_albums WHERE id = coalesce(n->>'album_id', n->>'entity_id')::uuid), (SELECT name FROM public.music_artists WHERE id = artist), 'LETT Music');
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status = OLD.status THEN RETURN NULL; END IF;
  IF NEW.status = 'submitted' THEN PERFORM public.music_tell_admins('LETT Music: new ' || what, label || ' is waiting for your decision.');
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'submitted' AND NEW.status IN ('approved','rejected') AND artist IS NOT NULL THEN
    PERFORM public.music_tell_artist(artist, CASE NEW.status WHEN 'approved' THEN 'Approved: ' ELSE 'Sent back: ' END || label, CASE NEW.status WHEN 'approved' THEN 'Your ' || what || ' was approved.' ELSE 'Reason: ' || NEW.rejection_reason END);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER music_albums_alerts AFTER INSERT OR UPDATE ON public.music_albums FOR EACH ROW EXECUTE FUNCTION public.music_review_alerts();
CREATE TRIGGER music_tracks_alerts AFTER INSERT OR UPDATE ON public.music_tracks FOR EACH ROW EXECUTE FUNCTION public.music_review_alerts();
CREATE TRIGGER music_lyrics_alerts AFTER INSERT OR UPDATE ON public.music_lyrics FOR EACH ROW EXECUTE FUNCTION public.music_review_alerts();
CREATE TRIGGER music_revisions_alerts AFTER INSERT OR UPDATE ON public.music_revisions FOR EACH ROW EXECUTE FUNCTION public.music_review_alerts();
CREATE TRIGGER music_features_alerts AFTER INSERT OR UPDATE ON public.music_feature_requests FOR EACH ROW EXECUTE FUNCTION public.music_review_alerts();
CREATE TRIGGER music_applications_alerts AFTER INSERT OR UPDATE ON public.music_artist_applications FOR EACH ROW EXECUTE FUNCTION public.music_review_alerts();

-- ---------- Decisions (admins only, each all-or-nothing) ----------
CREATE FUNCTION public.music_require_decision(_approve boolean, _reason text) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only a Lettflix admin can decide this'; END IF;
  IF NOT _approve AND coalesce(trim(_reason), '') = '' THEN RAISE EXCEPTION 'Give a reason when sending an item back'; END IF;
END $$;
CREATE FUNCTION public.music_review_application(_id uuid, _approve boolean, _artist_id uuid, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.music_artist_applications; target uuid := _artist_id; base text;
BEGIN
  PERFORM public.music_require_decision(_approve, _reason);
  SELECT * INTO a FROM public.music_artist_applications WHERE id = _id AND status = 'submitted' FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'This application was already decided'; END IF;
  IF _approve THEN
    IF EXISTS (SELECT 1 FROM public.music_artist_members WHERE user_id = a.user_id) THEN RAISE EXCEPTION 'This person already manages an artist page'; END IF;
    IF target IS NULL THEN
      base := trim(both '-' from regexp_replace(lower(a.artist_name), '[^a-z0-9]+', '-', 'g'));
      IF base = '' THEN base := 'artist'; END IF;
      IF EXISTS (SELECT 1 FROM public.music_artists WHERE slug = base) THEN base := base || '-' || left(gen_random_uuid()::text, 6); END IF;
      INSERT INTO public.music_artists (name, slug, social_links, sort_order) VALUES (a.artist_name, base, a.social_links, (SELECT coalesce(max(sort_order), 0) + 1 FROM public.music_artists)) RETURNING id INTO target;
    END IF;
    INSERT INTO public.music_artist_members (artist_id, user_id, role) VALUES (target, a.user_id, 'admin');
  END IF;
  UPDATE public.music_artist_applications SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, rejection_reason = CASE WHEN _approve THEN NULL ELSE trim(_reason) END, reviewed_by = auth.uid(), reviewed_at = now() WHERE id = _id;
  INSERT INTO public.notifications (user_id, kind, title, body, link) VALUES (a.user_id, 'music_review',
    CASE WHEN _approve THEN 'You''re approved for LETT Music' ELSE 'LETT Music application update' END,
    CASE WHEN _approve THEN 'Your artist page is ready. Add your profile and upload your first song.' ELSE 'Reason: ' || trim(_reason) || ' You can update it and apply again.' END,
    CASE WHEN _approve THEN '/music/artist-admin' ELSE '/music/join' END);
END $$;
CREATE FUNCTION public.music_review_revision(_id uuid, _approve boolean, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.music_revisions; p jsonb;
BEGIN
  PERFORM public.music_require_decision(_approve, _reason);
  SELECT * INTO r FROM public.music_revisions WHERE id = _id AND status = 'submitted' FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'This change was already decided'; END IF;
  p := r.proposed;
  IF _approve THEN
    IF r.entity_type = 'artist' THEN
      IF p ? 'pinned_track_id' AND p->>'pinned_track_id' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.music_tracks WHERE id = (p->>'pinned_track_id')::uuid AND primary_artist_id = r.artist_id) THEN RAISE EXCEPTION 'The pinned song belongs to another artist'; END IF;
      UPDATE public.music_artists SET photo_url = CASE WHEN p ? 'photo_url' THEN p->>'photo_url' ELSE photo_url END, banner_url = CASE WHEN p ? 'banner_url' THEN p->>'banner_url' ELSE banner_url END,
        biography = CASE WHEN p ? 'biography' THEN p->>'biography' ELSE biography END, social_links = CASE WHEN p ? 'social_links' THEN p->'social_links' ELSE social_links END,
        pinned_track_id = CASE WHEN p ? 'pinned_track_id' THEN (p->>'pinned_track_id')::uuid ELSE pinned_track_id END WHERE id = r.artist_id;
    ELSIF r.entity_type = 'album' THEN
      UPDATE public.music_albums SET title = coalesce(p->>'title', title), cover_url = coalesce(p->>'cover_url', cover_url), release_date = CASE WHEN p ? 'release_date' THEN (p->>'release_date')::date ELSE release_date END,
        description = CASE WHEN p ? 'description' THEN p->>'description' ELSE description END, copyright_line = CASE WHEN p ? 'copyright_line' THEN p->>'copyright_line' ELSE copyright_line END WHERE id = r.entity_id AND primary_artist_id = r.artist_id;
    ELSIF r.entity_type = 'track' THEN
      UPDATE public.music_tracks SET title = coalesce(p->>'title', title), cover_url = CASE WHEN p ? 'cover_url' THEN p->>'cover_url' ELSE cover_url END, genre = CASE WHEN p ? 'genre' THEN p->>'genre' ELSE genre END, language = CASE WHEN p ? 'language' THEN p->>'language' ELSE language END,
        credits = CASE WHEN p ? 'credits' THEN p->>'credits' ELSE credits END, copyright_line = CASE WHEN p ? 'copyright_line' THEN p->>'copyright_line' ELSE copyright_line END, release_date = CASE WHEN p ? 'release_date' THEN (p->>'release_date')::date ELSE release_date END,
        kids_safe = coalesce((p->>'kids_safe')::boolean, kids_safe), suggested_free = coalesce((p->>'suggested_free')::boolean, suggested_free) WHERE id = r.entity_id AND primary_artist_id = r.artist_id;
    ELSIF r.entity_type = 'lyrics' THEN
      IF NOT EXISTS (SELECT 1 FROM public.music_tracks WHERE id = r.entity_id AND primary_artist_id = r.artist_id) THEN RAISE EXCEPTION 'That song belongs to another artist'; END IF;
      INSERT INTO public.music_lyrics (track_id, plain_text, synced_lines, status) VALUES (r.entity_id, p->>'plain_text', nullif(p->'synced_lines', 'null'::jsonb), 'approved')
      ON CONFLICT (track_id) DO UPDATE SET plain_text = excluded.plain_text, synced_lines = excluded.synced_lines, status = 'approved';
    ELSE
      UPDATE public.music_tracks SET deleted_at = now() WHERE id = r.entity_id AND primary_artist_id = r.artist_id;
      UPDATE public.music_albums SET deleted_at = now() WHERE id = r.entity_id AND primary_artist_id = r.artist_id;
    END IF;
  END IF;
  UPDATE public.music_revisions SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, rejection_reason = CASE WHEN _approve THEN NULL ELSE trim(_reason) END, reviewed_by = auth.uid(), reviewed_at = now() WHERE id = _id;
END $$;
CREATE FUNCTION public.music_review_feature(_id uuid, _approve boolean, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.music_feature_requests;
BEGIN
  PERFORM public.music_require_decision(_approve, _reason);
  SELECT * INTO r FROM public.music_feature_requests WHERE id = _id AND status = 'submitted' FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'This request was already decided'; END IF;
  IF _approve THEN
    UPDATE public.music_albums SET is_featured = true WHERE id = r.album_id;
    UPDATE public.music_tracks SET is_featured = true WHERE id = r.track_id;
  END IF;
  UPDATE public.music_feature_requests SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, rejection_reason = CASE WHEN _approve THEN NULL ELSE trim(_reason) END, reviewed_by = auth.uid(), reviewed_at = now() WHERE id = _id;
END $$;
CREATE FUNCTION public.music_notify_followers(_album_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE al public.music_albums; sent integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF _album_id NOT IN (SELECT public.music_public_album_ids()) THEN RAISE EXCEPTION 'This release is not public yet'; END IF;
  SELECT * INTO al FROM public.music_albums WHERE id = _album_id;
  INSERT INTO public.notifications (user_id, kind, title, body, link, image_url)
  SELECT f.user_id, 'music_release', 'New music from ' || a.name, al.title || ' is out now on LETT Music.', '/music/album/' || al.slug, al.cover_url
  FROM public.music_follows f JOIN public.music_artists a ON a.id = f.artist_id WHERE f.artist_id = al.primary_artist_id
    AND NOT EXISTS (SELECT 1 FROM public.notifications n WHERE n.user_id = f.user_id AND n.kind = 'music_release' AND n.link = '/music/album/' || al.slug);
  GET DIAGNOSTICS sent = ROW_COUNT;
  RETURN sent;
END $$;

-- ---------- Artist team ----------
CREATE FUNCTION public.music_can_run_team(_artist_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin') OR EXISTS (SELECT 1 FROM public.music_artist_members WHERE artist_id = _artist_id AND user_id = auth.uid() AND role = 'admin');
$$;
CREATE FUNCTION public.music_team(_artist_id uuid) RETURNS TABLE (user_id uuid, email text, role text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.user_id, u.email::text, m.role FROM public.music_artist_members m JOIN auth.users u ON u.id = m.user_id WHERE m.artist_id = _artist_id AND public.music_can_run_team(_artist_id) ORDER BY m.created_at;
$$;
CREATE FUNCTION public.music_set_team_member(_artist_id uuid, _email text, _role text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid; existing public.music_artist_members;
BEGIN
  IF auth.uid() IS NULL OR NOT public.music_can_run_team(_artist_id) THEN RAISE EXCEPTION 'Only an artist admin can change the team'; END IF;
  IF _role NOT IN ('admin','editor','viewer','remove') THEN RAISE EXCEPTION 'Unknown role'; END IF;
  PERFORM 1 FROM public.music_artists WHERE id = _artist_id FOR UPDATE;
  SELECT id INTO target FROM auth.users WHERE lower(email) = lower(trim(_email));
  IF target IS NULL THEN RAISE EXCEPTION 'No Lettflix account uses that email. Ask them to sign up first'; END IF;
  SELECT * INTO existing FROM public.music_artist_members WHERE user_id = target;
  IF existing.artist_id <> _artist_id THEN RAISE EXCEPTION 'That person already manages another artist page'; END IF;
  IF existing.role = 'admin' AND _role <> 'admin' AND NOT public.has_role(auth.uid(), 'admin') AND (SELECT count(*) FROM public.music_artist_members WHERE artist_id = _artist_id AND role = 'admin') < 2
  THEN RAISE EXCEPTION 'An artist page needs at least one admin'; END IF;
  IF _role = 'remove' THEN DELETE FROM public.music_artist_members WHERE artist_id = _artist_id AND user_id = target;
  ELSE INSERT INTO public.music_artist_members (artist_id, user_id, role) VALUES (_artist_id, target, _role) ON CONFLICT (user_id) DO UPDATE SET role = excluded.role; END IF;
END $$;

-- Admins can try listener features while LETT Music is hidden.
ALTER POLICY "add playlists" ON public.music_playlists WITH CHECK ((owner_user_id = (SELECT auth.uid()) AND ((SELECT public.music_is_live()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')))) OR (owner_user_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()), 'admin'))));
ALTER POLICY "add own library" ON public.music_library WITH CHECK (user_id = (SELECT auth.uid()) AND ((SELECT public.music_is_live()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))));
ALTER POLICY "add own follows" ON public.music_follows WITH CHECK (user_id = (SELECT auth.uid()) AND (artist_id IN (SELECT public.music_public_artist_ids()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))));
CREATE POLICY "settings music home read" ON public.cms_settings FOR SELECT TO anon, authenticated USING (key = 'musicHome' AND (SELECT public.music_is_live()));

REVOKE EXECUTE ON FUNCTION public.music_begin_play(uuid, uuid, text, text), public.music_finish_play(uuid, uuid), public.music_popular_tracks(), public.music_numbers(uuid, integer), public.music_tell_admins(text, text), public.music_tell_artist(uuid, text, text),
  public.music_review_alerts(), public.music_require_decision(boolean, text), public.music_review_application(uuid, boolean, uuid, text), public.music_review_revision(uuid, boolean, text), public.music_review_feature(uuid, boolean, text), public.music_notify_followers(uuid),
  public.music_can_run_team(uuid), public.music_team(uuid), public.music_set_team_member(uuid, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.music_begin_play(uuid, uuid, text, text), public.music_finish_play(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.music_popular_tracks() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.music_numbers(uuid, integer), public.music_review_application(uuid, boolean, uuid, text), public.music_review_revision(uuid, boolean, text), public.music_review_feature(uuid, boolean, text), public.music_notify_followers(uuid),
  public.music_team(uuid), public.music_set_team_member(uuid, text, text) TO authenticated;
