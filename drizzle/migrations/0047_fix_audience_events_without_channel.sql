CREATE OR REPLACE FUNCTION public.record_audience_event(
  _visitor text, _kind text, _target_type text, _channel text DEFAULT NULL, _title uuid DEFAULT NULL, _creator uuid DEFAULT NULL,
  _service text DEFAULT NULL, _session text DEFAULT NULL, _platform text DEFAULT NULL, _country text DEFAULT NULL, _city text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  found_channel uuid; owner uuid; target text; n integer;
BEGIN
  IF coalesce(_visitor, '') = '' THEN RETURN false; END IF;
  IF (_target_type = 'channel' AND _channel IS NULL) OR (_target_type = 'title' AND _title IS NULL) OR (_target_type = 'creator' AND _creator IS NULL) THEN RETURN false; END IF;

  -- Total per network, checked first so invalid calls are limited too.
  INSERT INTO public.audience_limits AS l (visitor, action, period) VALUES (_visitor, 'all', date_trunc('minute', now()))
    ON CONFLICT (visitor, action, period) DO UPDATE SET hits = l.hits + 1 RETURNING hits INTO n;
  IF n > 60 THEN RETURN false; END IF;
  IF random() < 0.01 THEN DELETE FROM public.audience_limits WHERE period < now() - interval '1 day'; END IF;

  IF _channel IS NOT NULL THEN
    SELECT c.id, coalesce(c.creator_id, c.created_by) INTO found_channel, owner FROM public.cms_channels c
      WHERE (c.slug = _channel OR c.id::text = lower(_channel)) AND c.is_published AND c.deleted_at IS NULL LIMIT 1;
    IF NOT FOUND THEN RETURN false; END IF;
    target := found_channel::text;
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
    VALUES (_kind, _target_type, found_channel, owner, _title, _service, _session, _platform, _country, _city);
  RETURN true;
END $$;