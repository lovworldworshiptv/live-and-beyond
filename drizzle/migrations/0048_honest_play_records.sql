CREATE TABLE public.audience_secret (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  secret uuid NOT NULL DEFAULT gen_random_uuid()
);
COMMENT ON TABLE public.audience_secret IS 'One random value that scrambles network addresses in audience_limits.';
REVOKE ALL ON public.audience_secret FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.audience_secret TO service_role;
ALTER TABLE public.audience_secret ENABLE ROW LEVEL SECURITY;
INSERT INTO public.audience_secret DEFAULT VALUES;

-- Adds to one counter and returns its new total.
CREATE FUNCTION public.audience_hit(_visitor text, _action text, _period timestamptz, _amount integer DEFAULT 1) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.audience_limits AS l (visitor, action, period, hits) VALUES (_visitor, _action, _period, _amount)
    ON CONFLICT (visitor, action, period) DO UPDATE SET hits = l.hits + EXCLUDED.hits RETURNING hits;
$$;
REVOKE ALL ON FUNCTION public.audience_hit(text, text, timestamptz, integer) FROM PUBLIC, anon, authenticated;

-- Apps write plays straight to this table, so the limits live here and cover old apps too.
-- Rows over a limit are skipped without an error, so playback is never disturbed.
CREATE FUNCTION public.guard_playback_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  headers json := nullif(current_setting('request.headers', true), '')::json;
  uid uuid := (SELECT auth.uid());
  today timestamptz := date_trunc('day', now());
  this_minute timestamptz := date_trunc('minute', now());
  address text; network text; viewer text; target text;
BEGIN
  IF headers IS NULL THEN RETURN NEW; END IF; -- maintenance inside the database, not an app

  NEW.created_at := now();
  NEW.user_id := coalesce(NEW.user_id, uid);
  NEW.session_id := left(NEW.session_id, 80);
  NEW.platform := left(NEW.platform, 20);
  NEW.seconds := CASE WHEN NEW.event = 'start' THEN 0 ELSE least(greatest(NEW.seconds, 0), 60) END;

  IF NEW.service NOT IN ('tv', 'radio', 'vod', 'podcast') THEN RETURN NULL; END IF;
  IF NEW.title_id IS NULL AND NEW.channel_id IS NULL THEN RETURN NULL; END IF;
  IF NEW.channel_id IS NOT NULL THEN
    PERFORM 1 FROM public.cms_channels c WHERE c.id = NEW.channel_id AND c.is_published AND c.deleted_at IS NULL;
    IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  IF NEW.title_id IS NOT NULL THEN
    PERFORM 1 FROM public.cms_titles t WHERE t.id = NEW.title_id AND t.is_published AND t.deleted_at IS NULL;
    IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  target := coalesce(NEW.title_id, NEW.channel_id)::text;

  IF uid IS NULL THEN
    -- Set by the network edge, so a caller can't choose it. An IPv6 home owns a whole /64.
    address := btrim(headers ->> 'cf-connecting-ip');
    BEGIN
      IF address LIKE '%:%' THEN address := host(network(set_masklen(address::inet, 64))); END IF;
    EXCEPTION WHEN OTHERS THEN address := NULL;
    END;
    SELECT 'net:' || encode(sha256(convert_to(s.secret::text || today::text || coalesce(address, 'unknown'), 'UTF8')), 'hex') INTO network FROM public.audience_secret s;
    NEW.session_id := coalesce(NEW.session_id, left(network, 40));
    viewer := network || ':' || NEW.session_id;
    PERFORM 1 FROM public.audience_limits l WHERE l.visitor = viewer AND l.action = 'viewer:' || target AND l.period = today;
    IF NOT FOUND THEN
      IF public.audience_hit(network, 'viewers:' || target, today) > 50 THEN RETURN NULL; END IF;
      PERFORM public.audience_hit(viewer, 'viewer:' || target, today);
    END IF;
  ELSE
    viewer := 'user:' || uid::text;
  END IF;

  IF NEW.event = 'start' THEN
    IF public.audience_hit(viewer, 'plays:' || target, today) > 5 THEN RETURN NULL; END IF;
    IF uid IS NULL AND public.audience_hit(network, 'plays:' || target, today) > 50 THEN RETURN NULL; END IF;
  ELSE
    IF public.audience_hit(viewer, 'watch', this_minute, greatest(NEW.seconds, 1)) > (CASE WHEN uid IS NULL THEN 90 ELSE 300 END) THEN RETURN NULL; END IF;
    IF uid IS NULL AND public.audience_hit(network, 'watch', this_minute, greatest(NEW.seconds, 1)) > 1800 THEN RETURN NULL; END IF;
  END IF;

  IF random() < 0.01 THEN DELETE FROM public.audience_limits WHERE period < now() - interval '1 day'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_playback_event() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_playback_event BEFORE INSERT ON public.playback_events
  FOR EACH ROW EXECUTE FUNCTION public.guard_playback_event();