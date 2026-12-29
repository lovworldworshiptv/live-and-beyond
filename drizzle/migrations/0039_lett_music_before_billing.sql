-- LETT Music, before billing: paid plays, invited teams, daily play limit and launch checks.

-- ---------- Paid plays ----------
ALTER TABLE public.music_play_sessions ADD COLUMN paid_plan boolean NOT NULL DEFAULT false;
ALTER TABLE public.music_plays ADD COLUMN paid_plan boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.music_plays.paid_plan IS 'Listener had an active PAID plan when the play started (never a trial, admin or artist team). Artist earnings use only these plays.';
DROP FUNCTION public.music_begin_play(uuid, uuid, text, text);
CREATE FUNCTION public.music_begin_play(_user_id uuid, _track_id uuid, _source text, _country text, _paid_plan boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE new_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('music-play:' || _user_id::text, 0));
  DELETE FROM public.music_play_sessions WHERE user_id = _user_id;
  INSERT INTO public.music_play_sessions (user_id, track_id, source, country, paid_plan) VALUES (_user_id, _track_id, _source, nullif(upper(_country), ''),
    coalesce(_paid_plan, false) AND NOT public.has_role(_user_id, 'admin') AND NOT EXISTS (SELECT 1 FROM public.music_artist_members WHERE user_id = _user_id)) RETURNING id INTO new_id;
  RETURN new_id;
END $$;
CREATE OR REPLACE FUNCTION public.music_finish_play(_user_id uuid, _session_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.music_play_sessions;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('music-play:' || _user_id::text, 0));
  SELECT * INTO s FROM public.music_play_sessions WHERE id = _session_id AND user_id = _user_id;
  IF s.id IS NULL OR s.started_at > now() - interval '30 seconds' THEN RETURN false; END IF;
  DELETE FROM public.music_play_sessions WHERE id = s.id;
  IF (SELECT count(*) FROM public.music_plays WHERE user_id = _user_id AND track_id = s.track_id AND created_at > now() - interval '1 day') >= 5 THEN RETURN false; END IF;
  INSERT INTO public.music_plays (user_id, track_id, source, country, seconds, paid_plan) VALUES (_user_id, s.track_id, s.source, s.country, 30, s.paid_plan);
  RETURN true;
END $$;

-- ---------- A viewer sees numbers only: no alerts naming unreleased work or review reasons ----------
CREATE OR REPLACE FUNCTION public.music_tell_artist(_artist_id uuid, _title text, _body text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, link) SELECT user_id, 'music_review', _title, _body, '/music/artist-admin' FROM public.music_artist_members WHERE artist_id = _artist_id AND role IN ('admin','editor');
$$;

-- ---------- Team invitations ----------
CREATE TABLE public.music_team_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES public.music_artists(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin','editor','viewer')),
  invited_by uuid,
  declined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (artist_id, email)
);
CREATE INDEX ON public.music_team_invites (email);
GRANT ALL ON public.music_team_invites TO service_role;
ALTER TABLE public.music_team_invites ENABLE ROW LEVEL SECURITY; -- reached only through the functions below
CREATE TRIGGER music_team_invites_audit AFTER INSERT OR UPDATE OR DELETE ON public.music_team_invites FOR EACH ROW EXECUTE FUNCTION public.music_audit();
-- Nobody, admins included, can put a person on a team directly.
DROP POLICY "admins add team" ON public.music_artist_members;
DROP POLICY "admins edit team" ON public.music_artist_members;
REVOKE INSERT, UPDATE ON public.music_artist_members FROM authenticated;

-- The answer is the same whether or not the email has an account.
CREATE FUNCTION public.music_invite_team(_artist_id uuid, _email text, _role text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE who text := lower(trim(_email)); target uuid; old public.music_team_invites;
BEGIN
  IF auth.uid() IS NULL OR NOT public.music_can_run_team(_artist_id) THEN RAISE EXCEPTION 'Only an artist admin can change the team'; END IF;
  IF _role IS NULL OR _role NOT IN ('admin','editor','viewer') THEN RAISE EXCEPTION 'Unknown role'; END IF;
  IF who IS NULL OR length(who) > 254 OR who !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' THEN RAISE EXCEPTION 'Enter a full email address'; END IF;
  PERFORM 1 FROM public.music_artists WHERE id = _artist_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.music_artist_members m JOIN auth.users u ON u.id = m.user_id WHERE m.artist_id = _artist_id AND lower(u.email) = who) THEN RAISE EXCEPTION 'That person is already on this team'; END IF;
  DELETE FROM public.music_team_invites WHERE artist_id = _artist_id AND created_at < now() - interval '14 days';
  SELECT * INTO old FROM public.music_team_invites WHERE artist_id = _artist_id AND email = who;
  IF old.id IS NOT NULL THEN UPDATE public.music_team_invites SET role = _role WHERE id = old.id; RETURN; END IF;
  IF (SELECT count(*) FROM public.music_team_invites WHERE artist_id = _artist_id) >= 20 THEN RAISE EXCEPTION 'This page already has 20 invitations waiting'; END IF;
  INSERT INTO public.music_team_invites (artist_id, email, role, invited_by) VALUES (_artist_id, who, _role, auth.uid());
  SELECT id INTO target FROM auth.users WHERE lower(email) = who AND email_confirmed_at IS NOT NULL;
  IF target IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, kind, title, body, link) SELECT target, 'music_review', 'You''re invited to a LETT Music team', 'Join the team for ' || name || '. Open this to accept or decline.', '/music/join' FROM public.music_artists WHERE id = _artist_id;
  END IF;
END $$;
-- Declined invitations stay listed as not accepted, so a reply never shows that an account exists.
CREATE FUNCTION public.music_pending_invites(_artist_id uuid) RETURNS TABLE (id uuid, email text, role text, expires_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, i.email, i.role, i.created_at + interval '14 days' FROM public.music_team_invites i WHERE i.artist_id = _artist_id AND public.music_can_run_team(_artist_id) AND i.created_at > now() - interval '14 days' ORDER BY i.created_at;
$$;
CREATE FUNCTION public.music_cancel_invite(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.music_team_invites WHERE id = _id AND public.music_can_run_team(artist_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'That invitation is no longer waiting'; END IF;
END $$;
-- Only an email address its owner has confirmed can receive an invitation.
CREATE FUNCTION public.music_my_invites() RETURNS TABLE (id uuid, artist_name text, role text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, a.name, i.role FROM auth.users u JOIN public.music_team_invites i ON i.email = lower(u.email) JOIN public.music_artists a ON a.id = i.artist_id
  WHERE u.id = auth.uid() AND u.email_confirmed_at IS NOT NULL AND i.declined_at IS NULL AND a.deleted_at IS NULL AND i.created_at > now() - interval '14 days' ORDER BY i.created_at;
$$;
CREATE FUNCTION public.music_answer_invite(_id uuid, _accept boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE i public.music_team_invites;
BEGIN
  SELECT * INTO i FROM public.music_team_invites WHERE id = _id AND id IN (SELECT m.id FROM public.music_my_invites() m) FOR UPDATE;
  IF i.id IS NULL THEN RAISE EXCEPTION 'This invitation is no longer open'; END IF;
  IF _accept IS NOT TRUE THEN UPDATE public.music_team_invites SET declined_at = now() WHERE id = i.id; RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.music_artist_members WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'You already manage an artist page'; END IF;
  INSERT INTO public.music_artist_members (artist_id, user_id, role) VALUES (i.artist_id, auth.uid(), i.role);
  DELETE FROM public.music_team_invites WHERE id = i.id;
END $$;
-- Now only changes or removes people who already accepted.
CREATE OR REPLACE FUNCTION public.music_set_team_member(_artist_id uuid, _email text, _role text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE existing public.music_artist_members;
BEGIN
  IF auth.uid() IS NULL OR NOT public.music_can_run_team(_artist_id) THEN RAISE EXCEPTION 'Only an artist admin can change the team'; END IF;
  IF _role IS NULL OR _role NOT IN ('admin','editor','viewer','remove') THEN RAISE EXCEPTION 'Unknown role'; END IF;
  PERFORM 1 FROM public.music_artists WHERE id = _artist_id FOR UPDATE;
  SELECT m.* INTO existing FROM public.music_artist_members m JOIN auth.users u ON u.id = m.user_id WHERE m.artist_id = _artist_id AND lower(u.email) = lower(trim(_email));
  IF existing.user_id IS NULL THEN RAISE EXCEPTION 'That person is not on this team'; END IF;
  IF existing.role = 'admin' AND _role <> 'admin' AND NOT public.has_role(auth.uid(), 'admin') AND (SELECT count(*) FROM public.music_artist_members WHERE artist_id = _artist_id AND role = 'admin') < 2
  THEN RAISE EXCEPTION 'An artist page needs at least one admin'; END IF;
  IF _role = 'remove' THEN DELETE FROM public.music_artist_members WHERE artist_id = _artist_id AND user_id = existing.user_id;
  ELSE UPDATE public.music_artist_members SET role = _role WHERE artist_id = _artist_id AND user_id = existing.user_id; END IF;
END $$;

-- ---------- Launch checks ----------
ALTER TABLE public.music_tracks ADD COLUMN access_confirmed_at timestamptz;
COMMENT ON COLUMN public.music_tracks.access_confirmed_at IS 'When a Lettflix admin confirmed the Free or Premium choice';
CREATE OR REPLACE FUNCTION public.music_guard_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n jsonb := to_jsonb(NEW);
  o jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE '{"status":"draft","access":"premium","is_featured":false,"audio_ready":false,"preview_ready":false}'::jsonb END;
  privileged boolean := auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin');
  k text;
BEGIN
  IF NOT privileged THEN
    IF o->>'status' NOT IN ('draft','rejected') THEN RAISE EXCEPTION 'This item is locked. Propose a change instead'; END IF;
    IF NEW.status NOT IN ('draft','submitted') AND n->>'status' <> o->>'status' THEN RAISE EXCEPTION 'Only a Lettflix admin can approve or reject'; END IF;
    FOREACH k IN ARRAY ARRAY['access','is_featured','rights_confirmed_at','access_confirmed_at','deleted_at','rejection_reason','audio_ready','preview_ready'] LOOP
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
CREATE FUNCTION public.music_payment_passed() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN EXISTS (SELECT 1 FROM public.ppv_orders WHERE status = 'paid' AND NOT sandbox AND verified_at IS NOT NULL);
END $$;

REVOKE EXECUTE ON FUNCTION public.music_begin_play(uuid, uuid, text, text, boolean), public.music_invite_team(uuid, text, text), public.music_pending_invites(uuid), public.music_cancel_invite(uuid), public.music_my_invites(), public.music_answer_invite(uuid, boolean), public.music_payment_passed() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.music_begin_play(uuid, uuid, text, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.music_invite_team(uuid, text, text), public.music_pending_invites(uuid), public.music_cancel_invite(uuid), public.music_my_invites(), public.music_answer_invite(uuid, boolean), public.music_payment_passed() TO authenticated;
