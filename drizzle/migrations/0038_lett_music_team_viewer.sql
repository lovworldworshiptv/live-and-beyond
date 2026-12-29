-- LETT Music: a team "viewer" sees numbers only, admin alerts open the Music screen, and music settings are audited.
ALTER POLICY "read albums" ON public.music_albums USING (id IN (SELECT public.music_public_album_ids()) OR primary_artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
ALTER POLICY "read tracks" ON public.music_tracks USING (id IN (SELECT public.music_public_track_ids()) OR primary_artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
ALTER POLICY "read lyrics" ON public.music_lyrics USING ((status = 'approved' AND track_id IN (SELECT public.music_public_track_ids())) OR track_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id IN (SELECT public.music_my_artist_ids(true))) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
ALTER POLICY "read revisions" ON public.music_revisions USING (artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
ALTER POLICY "read feature requests" ON public.music_feature_requests USING (artist_id IN (SELECT public.music_my_artist_ids(true)) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
-- The team list itself is served by music_team(), which only artist admins may use.
ALTER POLICY "read artist team" ON public.music_artist_members USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.music_playback_facts(_track_id uuid, _user_id uuid)
RETURNS TABLE (is_public boolean, is_admin boolean, is_own boolean, can_upload boolean, access text, blocked_countries text[], duration_seconds integer, audio_path text, preview_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id IN (SELECT public.music_public_track_ids()),
    public.has_role(_user_id, 'admin'),
    EXISTS (SELECT 1 FROM public.music_artist_members m WHERE m.artist_id = t.primary_artist_id AND m.user_id = _user_id AND a.deleted_at IS NULL AND m.role IN ('admin','editor')),
    public.has_role(_user_id, 'admin') OR (t.status IN ('draft','rejected') AND t.deleted_at IS NULL AND EXISTS (
      SELECT 1 FROM public.music_artist_members m WHERE m.artist_id = t.primary_artist_id AND m.user_id = _user_id AND a.deleted_at IS NULL AND m.role IN ('admin','editor'))),
    t.access, t.blocked_countries, t.duration_seconds, f.audio_path, f.preview_path
  FROM public.music_tracks t JOIN public.music_artists a ON a.id = t.primary_artist_id
  LEFT JOIN public.music_track_files f ON f.track_id = t.id WHERE t.id = _track_id;
$$;

CREATE OR REPLACE FUNCTION public.music_tell_admins(_title text, _body text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, link) SELECT DISTINCT user_id, 'music_review', _title, _body, '/admin?tab=music' FROM public.user_roles WHERE role = 'admin';
$$;

CREATE FUNCTION public.music_audit_setting() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.value IS NOT DISTINCT FROM OLD.value THEN RETURN NULL; END IF;
  INSERT INTO public.audit_log (actor_id, action, resource_type, resource_id, metadata)
  VALUES (auth.uid(), 'music_settings.' || lower(TG_OP), 'cms_settings', NEW.key,
    jsonb_strip_nulls(jsonb_build_object('before', CASE WHEN TG_OP = 'UPDATE' THEN OLD.value END, 'after', NEW.value)));
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.music_audit_setting() FROM public, anon, authenticated;
CREATE TRIGGER music_settings_audit AFTER INSERT OR UPDATE ON public.cms_settings FOR EACH ROW WHEN (NEW.key IN ('musicHome', 'musicRoyalties', 'features')) EXECUTE FUNCTION public.music_audit_setting();
