-- LETT Music editors never change anything submitted or live. Like artists, they propose, and a LETT Music admin decides.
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
    -- Submitted and live items change only through an approved proposal, for LETT Music editors as for artists.
    IF o->>'status' NOT IN ('draft','rejected') THEN RAISE EXCEPTION 'This item is locked. Propose a change instead'; END IF;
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

-- Published artist pages and published official playlists are live, so editors are locked out of them entirely.
CREATE OR REPLACE FUNCTION public.music_guard_publish() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n jsonb := to_jsonb(NEW); o jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE '{"is_published":false,"is_featured":false}'::jsonb END; k text;
BEGIN
  IF auth.uid() IS NULL OR n->>'owner_user_id' = auth.uid()::text OR public.is_staff(auth.uid(), 'music', false) THEN RETURN NEW; END IF;
  FOREACH k IN ARRAY ARRAY['is_published','is_featured','deleted_at'] LOOP
    IF n ? k AND nullif(n->k, 'null'::jsonb) IS DISTINCT FROM nullif(o->k, 'null'::jsonb) THEN RAISE EXCEPTION 'Only a LETT Music admin can publish, feature or remove this'; END IF;
  END LOOP;
  IF (o->>'is_published')::boolean THEN RAISE EXCEPTION 'This item is locked. Propose a change instead'; END IF;
  RETURN NEW;
END $$;

-- Credited artists and playlist songs are part of the item they belong to.
CREATE FUNCTION public.music_guard_parts() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE part jsonb;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_staff(auth.uid(), 'music', false) THEN
    FOREACH part IN ARRAY CASE TG_OP WHEN 'INSERT' THEN ARRAY[to_jsonb(NEW)] WHEN 'DELETE' THEN ARRAY[to_jsonb(OLD)] ELSE ARRAY[to_jsonb(OLD), to_jsonb(NEW)] END LOOP
      IF (TG_TABLE_NAME = 'music_track_artists' AND EXISTS (SELECT 1 FROM public.music_tracks WHERE id = (part->>'track_id')::uuid AND status NOT IN ('draft','rejected')))
        OR (TG_TABLE_NAME = 'music_album_artists' AND EXISTS (SELECT 1 FROM public.music_albums WHERE id = (part->>'album_id')::uuid AND status NOT IN ('draft','rejected')))
        OR (TG_TABLE_NAME = 'music_playlist_tracks' AND EXISTS (SELECT 1 FROM public.music_playlists WHERE id = (part->>'playlist_id')::uuid AND owner_user_id IS NULL AND is_published))
      THEN RAISE EXCEPTION 'This item is locked. Propose a change instead'; END IF;
    END LOOP;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER music_track_artists_guard BEFORE INSERT OR UPDATE OR DELETE ON public.music_track_artists FOR EACH ROW EXECUTE FUNCTION public.music_guard_parts();
CREATE TRIGGER music_album_artists_guard BEFORE INSERT OR UPDATE OR DELETE ON public.music_album_artists FOR EACH ROW EXECUTE FUNCTION public.music_guard_parts();
CREATE TRIGGER music_playlist_tracks_guard BEFORE INSERT OR UPDATE OR DELETE ON public.music_playlist_tracks FOR EACH ROW EXECUTE FUNCTION public.music_guard_parts();

-- Editors can propose changes and follow their own proposals. Deciding stays with admins.
ALTER POLICY "propose revisions" ON public.music_revisions WITH CHECK (
  (artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.is_staff((SELECT auth.uid()), 'music', true)))
  AND submitted_by = (SELECT auth.uid()) AND status = 'submitted' AND reviewed_by IS NULL AND reviewed_at IS NULL AND rejection_reason IS NULL
  AND (entity_id = artist_id OR entity_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id = artist_id) OR entity_id IN (SELECT al.id FROM public.music_albums al WHERE al.primary_artist_id = artist_id)));
ALTER POLICY "read revisions" ON public.music_revisions USING (artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.is_staff((SELECT auth.uid()), 'music', false))
  OR (submitted_by = (SELECT auth.uid()) AND (SELECT public.is_staff((SELECT auth.uid()), 'music', true))));

CREATE OR REPLACE FUNCTION public.music_review_revision(_id uuid, _approve boolean, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.music_revisions; p jsonb;
BEGIN
  PERFORM public.music_require_decision(_approve, _reason);
  SELECT * INTO r FROM public.music_revisions WHERE id = _id AND status = 'submitted' FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'This change was already decided'; END IF;
  p := r.proposed;
  IF _approve THEN
    IF r.entity_type = 'artist' THEN
      IF p ? 'pinned_track_id' AND p->>'pinned_track_id' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.music_tracks WHERE id = (p->>'pinned_track_id')::uuid AND primary_artist_id = r.artist_id) THEN RAISE EXCEPTION 'The pinned song belongs to another artist'; END IF;
      UPDATE public.music_artists SET name = coalesce(p->>'name', name), slug = coalesce(p->>'slug', slug), photo_url = CASE WHEN p ? 'photo_url' THEN p->>'photo_url' ELSE photo_url END, banner_url = CASE WHEN p ? 'banner_url' THEN p->>'banner_url' ELSE banner_url END,
        biography = CASE WHEN p ? 'biography' THEN p->>'biography' ELSE biography END, social_links = CASE WHEN p ? 'social_links' THEN p->'social_links' ELSE social_links END,
        pinned_track_id = CASE WHEN p ? 'pinned_track_id' THEN (p->>'pinned_track_id')::uuid ELSE pinned_track_id END WHERE id = r.artist_id;
    ELSIF r.entity_type = 'album' THEN
      UPDATE public.music_albums SET title = coalesce(p->>'title', title), album_type = coalesce(p->>'album_type', album_type), cover_url = coalesce(p->>'cover_url', cover_url), release_date = CASE WHEN p ? 'release_date' THEN (p->>'release_date')::date ELSE release_date END,
        description = CASE WHEN p ? 'description' THEN p->>'description' ELSE description END, copyright_line = CASE WHEN p ? 'copyright_line' THEN p->>'copyright_line' ELSE copyright_line END WHERE id = r.entity_id AND primary_artist_id = r.artist_id;
      IF FOUND AND p ? 'artists' THEN
        DELETE FROM public.music_album_artists WHERE album_id = r.entity_id;
        INSERT INTO public.music_album_artists (album_id, artist_id, role, position) SELECT r.entity_id, (c->>'artist_id')::uuid, c->>'role', n FROM jsonb_array_elements(p->'artists') WITH ORDINALITY x(c, n) ON CONFLICT DO NOTHING;
      END IF;
    ELSIF r.entity_type = 'track' THEN
      UPDATE public.music_tracks SET title = coalesce(p->>'title', title), cover_url = CASE WHEN p ? 'cover_url' THEN p->>'cover_url' ELSE cover_url END, genre = CASE WHEN p ? 'genre' THEN p->>'genre' ELSE genre END, language = CASE WHEN p ? 'language' THEN p->>'language' ELSE language END,
        credits = CASE WHEN p ? 'credits' THEN p->>'credits' ELSE credits END, copyright_line = CASE WHEN p ? 'copyright_line' THEN p->>'copyright_line' ELSE copyright_line END, release_date = CASE WHEN p ? 'release_date' THEN (p->>'release_date')::date ELSE release_date END,
        kids_safe = coalesce((p->>'kids_safe')::boolean, kids_safe), suggested_free = coalesce((p->>'suggested_free')::boolean, suggested_free) WHERE id = r.entity_id AND primary_artist_id = r.artist_id;
      IF FOUND AND p ? 'artists' THEN
        DELETE FROM public.music_track_artists WHERE track_id = r.entity_id;
        INSERT INTO public.music_track_artists (track_id, artist_id, role, position) SELECT r.entity_id, (c->>'artist_id')::uuid, c->>'role', n FROM jsonb_array_elements(p->'artists') WITH ORDINALITY x(c, n) ON CONFLICT DO NOTHING;
      END IF;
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

CREATE OR REPLACE FUNCTION public.music_review_alerts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n jsonb := to_jsonb(NEW);
  what text := CASE TG_TABLE_NAME WHEN 'music_albums' THEN 'album' WHEN 'music_tracks' THEN 'song' WHEN 'music_lyrics' THEN 'lyrics' WHEN 'music_feature_requests' THEN 'homepage request'
    WHEN 'music_artist_applications' THEN 'artist application' ELSE CASE WHEN n->>'entity_type' = 'takedown' THEN 'takedown request' ELSE 'change' END END;
  artist uuid := CASE WHEN TG_TABLE_NAME = 'music_lyrics' THEN (SELECT primary_artist_id FROM public.music_tracks WHERE id = (n->>'track_id')::uuid) ELSE coalesce(n->>'primary_artist_id', n->>'artist_id')::uuid END;
  label text := coalesce(n->>'title', n->>'artist_name', (SELECT title FROM public.music_tracks WHERE id = coalesce(n->>'track_id', n->>'entity_id')::uuid), (SELECT title FROM public.music_albums WHERE id = coalesce(n->>'album_id', n->>'entity_id')::uuid), (SELECT name FROM public.music_artists WHERE id = artist), 'LETT Music');
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status = OLD.status THEN RETURN NULL; END IF;
  IF NEW.status = 'submitted' THEN PERFORM public.music_tell_admins('LETT Music: new ' || what, label || ' is waiting for your decision.');
  ELSIF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'music_revisions' AND NEW.status IN ('approved','rejected') AND NOT EXISTS (SELECT 1 FROM public.music_artist_members WHERE artist_id = artist AND user_id = (n->>'submitted_by')::uuid) THEN
    -- The person who proposed it is LETT Music staff, so they get the answer rather than the artist.
    IF n->>'submitted_by' IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, kind, title, body, link) VALUES ((n->>'submitted_by')::uuid, 'music_review', CASE NEW.status WHEN 'approved' THEN 'Approved: ' ELSE 'Sent back: ' END || label, CASE NEW.status WHEN 'approved' THEN 'Your ' || what || ' was approved.' ELSE 'Reason: ' || NEW.rejection_reason END, '/music/admin');
    END IF;
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'submitted' AND NEW.status IN ('approved','rejected') AND artist IS NOT NULL THEN
    PERFORM public.music_tell_artist(artist, CASE NEW.status WHEN 'approved' THEN 'Approved: ' ELSE 'Sent back: ' END || label, CASE NEW.status WHEN 'approved' THEN 'Your ' || what || ' was approved.' ELSE 'Reason: ' || NEW.rejection_reason END);
  END IF;
  RETURN NULL;
END $$;

-- Official playlists belong to no artist, so their proposals are kept apart.
CREATE TABLE public.music_playlist_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id uuid NOT NULL REFERENCES public.music_playlists(id) ON DELETE CASCADE,
  proposed jsonb NOT NULL,
  submitted_by uuid NOT NULL,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','approved','rejected')),
  rejection_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.music_playlist_revisions (playlist_id);
CREATE INDEX ON public.music_playlist_revisions (submitted_by, created_at DESC);
REVOKE ALL ON public.music_playlist_revisions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.music_playlist_revisions TO authenticated;
GRANT ALL ON public.music_playlist_revisions TO service_role;
ALTER TABLE public.music_playlist_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read playlist changes" ON public.music_playlist_revisions FOR SELECT TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()), 'music', false)) OR (submitted_by = (SELECT auth.uid()) AND (SELECT public.is_staff((SELECT auth.uid()), 'music', true))));
CREATE POLICY "propose playlist changes" ON public.music_playlist_revisions FOR INSERT TO authenticated WITH CHECK (
  (SELECT public.is_staff((SELECT auth.uid()), 'music', true)) AND submitted_by = (SELECT auth.uid()) AND status = 'submitted' AND reviewed_by IS NULL AND reviewed_at IS NULL AND rejection_reason IS NULL
  AND playlist_id IN (SELECT id FROM public.music_playlists WHERE owner_user_id IS NULL));
CREATE TRIGGER music_playlist_revisions_audit AFTER INSERT OR UPDATE ON public.music_playlist_revisions FOR EACH ROW EXECUTE FUNCTION public.music_audit();
CREATE FUNCTION public.music_playlist_revision_alert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM public.music_tell_admins('LETT Music: new playlist change', (SELECT title FROM public.music_playlists WHERE id = NEW.playlist_id) || ' is waiting for your decision.');
  RETURN NULL;
END $$;
CREATE TRIGGER music_playlist_revisions_alert AFTER INSERT ON public.music_playlist_revisions FOR EACH ROW EXECUTE FUNCTION public.music_playlist_revision_alert();
CREATE FUNCTION public.music_review_playlist_revision(_id uuid, _approve boolean, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.music_playlist_revisions; p jsonb; label text;
BEGIN
  PERFORM public.music_require_decision(_approve, _reason);
  SELECT * INTO r FROM public.music_playlist_revisions WHERE id = _id AND status = 'submitted' FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'This change was already decided'; END IF;
  p := r.proposed;
  IF _approve THEN
    UPDATE public.music_playlists SET title = coalesce(p->>'title', title), description = CASE WHEN p ? 'description' THEN p->>'description' ELSE description END, cover_url = CASE WHEN p ? 'cover_url' THEN p->>'cover_url' ELSE cover_url END WHERE id = r.playlist_id AND owner_user_id IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'That playlist is no longer available'; END IF;
    IF p ? 'songs' THEN
      DELETE FROM public.music_playlist_tracks WHERE playlist_id = r.playlist_id;
      INSERT INTO public.music_playlist_tracks (playlist_id, track_id, position) SELECT r.playlist_id, t.id, x.n FROM jsonb_array_elements(p->'songs') WITH ORDINALITY x(song, n) JOIN public.music_tracks t ON t.id = (x.song->>'id')::uuid ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  UPDATE public.music_playlist_revisions SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, rejection_reason = CASE WHEN _approve THEN NULL ELSE trim(_reason) END, reviewed_by = auth.uid(), reviewed_at = now() WHERE id = _id;
  SELECT title INTO label FROM public.music_playlists WHERE id = r.playlist_id;
  INSERT INTO public.notifications (user_id, kind, title, body, link) VALUES (r.submitted_by, 'music_review', CASE WHEN _approve THEN 'Approved: ' ELSE 'Sent back: ' END || label, CASE WHEN _approve THEN 'Your playlist change was approved.' ELSE 'Reason: ' || trim(_reason) END, '/music/admin');
END $$;
REVOKE EXECUTE ON FUNCTION public.music_guard_parts(), public.music_playlist_revision_alert(), public.music_review_playlist_revision(uuid, boolean, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.music_review_playlist_revision(uuid, boolean, text) TO authenticated;

-- A Pay-Per-View order proves nothing about subscriptions, and no subscription can be paid for yet. Billing replaces this body.
CREATE OR REPLACE FUNCTION public.music_payment_passed() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid(), 'music', false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN false;
END $$;
COMMENT ON FUNCTION public.music_payment_passed() IS 'True only when a real, confirmed SUBSCRIPTION payment exists. Always false until billing is built; never answer it from ppv_orders.';
