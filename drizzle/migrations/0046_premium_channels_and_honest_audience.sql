ALTER TABLE public.cms_channels ADD COLUMN access text NOT NULL DEFAULT 'free' CHECK (access IN ('free', 'premium'));
COMMENT ON COLUMN public.cms_channels.access IS 'Who can watch the live stream. Premium needs an active paid plan and is enforced by /api/public/stream.';

-- Channel rows are public, so a premium channel keeps its real stream address here instead.
CREATE TABLE public.channel_private_streams (
  -- Deferred: the row is written just before the channel it belongs to.
  channel_id uuid PRIMARY KEY REFERENCES public.cms_channels(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  stream_url text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.channel_private_streams FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.channel_private_streams TO service_role;
ALTER TABLE public.channel_private_streams ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.guard_channel_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  prefix constant text := 'https://lettflix.com/api/public/stream/';
  was text := CASE WHEN TG_OP = 'UPDATE' THEN OLD.access ELSE 'free' END;
  hidden text;
BEGIN
  IF NEW.access <> was AND (SELECT auth.uid()) IS NOT NULL AND NOT public.is_staff((SELECT auth.uid()), 'lettflix', false) THEN
    RAISE EXCEPTION 'Only a Lettflix admin can change who can watch a channel.' USING ERRCODE = '42501';
  END IF;
  IF NEW.access = 'premium' THEN
    IF NEW.tv_source = 'playout' THEN
      RAISE EXCEPTION 'Automated channels can''t be Premium yet. Choose another source or keep the channel Free.' USING ERRCODE = '23514';
    END IF;
    IF coalesce(btrim(NEW.stream_url), '') = '' THEN
      DELETE FROM public.channel_private_streams WHERE channel_id = NEW.id;
      NEW.stream_url := NULL;
    ELSE
      IF NEW.stream_url NOT LIKE prefix || '%' THEN
        INSERT INTO public.channel_private_streams (channel_id, stream_url) VALUES (NEW.id, btrim(NEW.stream_url))
          ON CONFLICT (channel_id) DO UPDATE SET stream_url = EXCLUDED.stream_url, updated_at = now();
      END IF;
      NEW.stream_url := prefix || NEW.slug || '.m3u8';
    END IF;
  ELSE
    IF NEW.stream_url LIKE prefix || '%' THEN
      SELECT s.stream_url INTO hidden FROM public.channel_private_streams s WHERE s.channel_id = NEW.id;
      NEW.stream_url := hidden;
    END IF;
    IF was = 'premium' THEN DELETE FROM public.channel_private_streams WHERE channel_id = NEW.id; END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_channel_access() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_channel_access BEFORE INSERT OR UPDATE OF access, stream_url, slug, tv_source ON public.cms_channels
  FOR EACH ROW EXECUTE FUNCTION public.guard_channel_access();

-- A live broadcast's own address stays public only for free channels; owners and admins keep their own policies.
ALTER POLICY "Public can view sessions of published channels" ON public.live_sessions USING (EXISTS (
  SELECT 1 FROM public.cms_channels c WHERE c.id = live_sessions.channel_id AND c.is_published AND c.deleted_at IS NULL AND c.access = 'free'));

CREATE TABLE public.audience_limits (
  visitor text NOT NULL,
  action text NOT NULL,
  period timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 1,
  PRIMARY KEY (visitor, action, period)
);
CREATE INDEX audience_limits_period_idx ON public.audience_limits (period);
COMMENT ON TABLE public.audience_limits IS 'Short-lived counters per scrambled network address; rows are removed after a day.';
REVOKE ALL ON public.audience_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.audience_limits TO service_role;
ALTER TABLE public.audience_limits ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.record_audience_event(
  _visitor text, _kind text, _target_type text, _channel text DEFAULT NULL, _title uuid DEFAULT NULL, _creator uuid DEFAULT NULL,
  _service text DEFAULT NULL, _session text DEFAULT NULL, _platform text DEFAULT NULL, _country text DEFAULT NULL, _city text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  ch record; ti record; owner uuid; target text; n integer;
BEGIN
  IF coalesce(_visitor, '') = '' THEN RETURN false; END IF;
  IF _target_type = 'channel' AND _channel IS NULL OR _target_type = 'title' AND _title IS NULL OR _target_type = 'creator' AND _creator IS NULL THEN RETURN false; END IF;

  -- Total per network, checked first so invalid calls are limited too.
  INSERT INTO public.audience_limits AS l (visitor, action, period) VALUES (_visitor, 'all', date_trunc('minute', now()))
    ON CONFLICT (visitor, action, period) DO UPDATE SET hits = l.hits + 1 RETURNING hits INTO n;
  IF n > 60 THEN RETURN false; END IF;
  IF random() < 0.01 THEN DELETE FROM public.audience_limits WHERE period < now() - interval '1 day'; END IF;

  IF _channel IS NOT NULL THEN
    SELECT c.id, coalesce(c.creator_id, c.created_by) AS owner INTO ch FROM public.cms_channels c
      WHERE (c.slug = _channel OR c.id::text = lower(_channel)) AND c.is_published AND c.deleted_at IS NULL LIMIT 1;
    IF NOT FOUND THEN RETURN false; END IF;
    owner := ch.owner; target := ch.id::text;
  END IF;
  IF _title IS NOT NULL THEN
    PERFORM 1 FROM public.cms_titles t WHERE t.id = _title AND t.is_published AND t.deleted_at IS NULL;
    IF NOT FOUND THEN RETURN false; END IF;
    target := _title::text;
  END IF;
  IF _target_type = 'creator' THEN
    PERFORM 1 FROM public.user_roles r WHERE r.user_id = _creator AND r.role = 'creator'
      UNION ALL SELECT 1 FROM public.cms_channels c WHERE c.creator_id = _creator AND c.is_published AND c.deleted_at IS NULL;
    IF NOT FOUND THEN RETURN false; END IF;
    owner := coalesce(owner, _creator); target := _creator::text;
  END IF;

  INSERT INTO public.audience_limits AS l (visitor, action, period) VALUES (_visitor, _kind || ':' || target, date_trunc('hour', now()))
    ON CONFLICT (visitor, action, period) DO UPDATE SET hits = l.hits + 1 RETURNING hits INTO n;
  IF n > 60 THEN RETURN false; END IF;

  INSERT INTO public.audience_events (kind, target_type, channel_id, creator_id, title_id, service, session_id, platform, country, city)
    VALUES (_kind, _target_type, CASE WHEN _channel IS NOT NULL THEN ch.id END, owner, _title, _service, _session, _platform, _country, _city);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_audience_event(text, text, text, text, uuid, uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_audience_event(text, text, text, text, uuid, uuid, text, text, text, text, text) TO service_role;