ALTER TABLE public.private_addresses DROP CONSTRAINT private_addresses_kind_check;
ALTER TABLE public.private_addresses ADD CONSTRAINT private_addresses_kind_check CHECK (kind IN ('title', 'radio', 'asset'));
COMMENT ON TABLE public.private_addresses IS 'Real addresses of Premium titles (title id), stations (channel id) and automated-channel assets (asset id) while plans are open. The public row carries /api/public/watch/... instead.';

CREATE OR REPLACE FUNCTION public.guard_channel_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  prefix constant text := 'https://lettflix.com/api/public/stream/';
  was text := CASE WHEN TG_OP = 'UPDATE' THEN OLD.access ELSE 'free' END;
  hidden text;
BEGIN
  IF NEW.access <> was AND (SELECT auth.uid()) IS NOT NULL AND NOT public.is_staff((SELECT auth.uid()), 'lettflix', false) THEN
    RAISE EXCEPTION 'Only a Lettflix admin can change who can watch a channel.' USING ERRCODE = '42501';
  END IF;
  IF NEW.access = 'premium' THEN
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

CREATE FUNCTION public.guard_asset_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  prefix constant text := 'https://lettflix.com/api/public/watch/';
  locked boolean := false;
  hidden text;
BEGIN
  SELECT (c.access = 'premium' AND public.billing_is_open()) INTO locked
  FROM public.cms_channels c WHERE c.id = NEW.channel_id;

  IF coalesce(locked, false) THEN
    IF coalesce(btrim(NEW.source_url), '') = '' THEN
      IF TG_OP = 'UPDATE' THEN DELETE FROM public.private_addresses WHERE kind = 'asset' AND item_id = NEW.id; END IF;
      NEW.source_url := NULL;
    ELSIF NEW.source_url NOT LIKE prefix || '%' THEN
      INSERT INTO public.private_addresses (kind, item_id, stream_url) VALUES ('asset', NEW.id, btrim(NEW.source_url))
        ON CONFLICT (kind, item_id) DO UPDATE SET stream_url = excluded.stream_url, updated_at = now();
      NEW.source_url := prefix || 'asset/' || NEW.id;
    ELSE
      NEW.source_url := prefix || 'asset/' || NEW.id;
    END IF;
  ELSIF NEW.source_url LIKE prefix || '%' THEN
    SELECT a.stream_url INTO hidden FROM public.private_addresses a WHERE a.kind = 'asset' AND a.item_id = NEW.id;
    IF TG_OP = 'UPDATE' THEN
      NEW.source_url := hidden;
      DELETE FROM public.private_addresses WHERE kind = 'asset' AND item_id = NEW.id;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_asset_access() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_asset_access() TO service_role;
CREATE TRIGGER guard_asset_access BEFORE INSERT OR UPDATE OF source_url, channel_id ON public.media_assets
  FOR EACH ROW EXECUTE FUNCTION public.guard_asset_access();

CREATE FUNCTION public.sync_playout_asset_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.access IS DISTINCT FROM NEW.access THEN
    UPDATE public.media_assets SET source_url = source_url WHERE channel_id = NEW.id AND source_url IS NOT NULL;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sync_playout_asset_access() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_playout_asset_access() TO service_role;
CREATE TRIGGER sync_playout_asset_access AFTER UPDATE OF access ON public.cms_channels
  FOR EACH ROW EXECUTE FUNCTION public.sync_playout_asset_access();

CREATE OR REPLACE FUNCTION public.forget_private_address() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM public.private_addresses
  WHERE kind = CASE TG_TABLE_NAME WHEN 'cms_titles' THEN 'title' WHEN 'media_assets' THEN 'asset' ELSE 'radio' END
    AND item_id = CASE TG_TABLE_NAME WHEN 'radio_settings' THEN (to_jsonb(OLD)->>'channel_id')::uuid ELSE (to_jsonb(OLD)->>'id')::uuid END;
  RETURN NULL;
END $$;
CREATE TRIGGER forget_private_address AFTER DELETE ON public.media_assets
  FOR EACH ROW EXECUTE FUNCTION public.forget_private_address();

CREATE OR REPLACE FUNCTION public.premium_address(_kind text, _item_id uuid, _user_id uuid) RETURNS TABLE (allowed boolean, stream_url text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT i.access = 'free' OR NOT public.billing_is_open() OR public.viewer_plan(_user_id) <> 'none' OR public.is_staff(_user_id, 'lettflix', true) OR coalesce(public.can_manage_channel(i.channel_id, _user_id), false),
    coalesce((SELECT a.stream_url FROM public.private_addresses a WHERE a.kind = _kind AND a.item_id = _item_id), i.address)
  FROM (
    SELECT t.access, t.channel_id, t.stream_url AS address FROM public.cms_titles t
      WHERE _kind = 'title' AND t.id = _item_id AND t.deleted_at IS NULL AND (t.is_published OR public.is_staff(_user_id, 'lettflix', true) OR public.can_manage_channel(t.channel_id, _user_id))
    UNION ALL
    SELECT r.access, r.channel_id, r.stream_url FROM public.radio_settings r JOIN public.cms_channels c ON c.id = r.channel_id
      WHERE _kind = 'radio' AND r.channel_id = _item_id AND r.is_enabled AND c.is_published AND c.deleted_at IS NULL
    UNION ALL
    SELECT c.access, m.channel_id, m.source_url FROM public.media_assets m JOIN public.cms_channels c ON c.id = m.channel_id
      WHERE _kind = 'asset' AND m.id = _item_id AND c.deleted_at IS NULL AND (c.is_published OR public.is_staff(_user_id, 'lettflix', true) OR public.can_manage_channel(m.channel_id, _user_id))
  ) i;
$$;

CREATE OR REPLACE FUNCTION public.billing_admin_settings(_open boolean, _espees boolean, _username text, _wallet text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE before jsonb; was boolean; u text := nullif(trim(coalesce(_username, '')), ''); w text := nullif(trim(coalesce(_wallet, '')), '');
BEGIN
  PERFORM public.billing_require_owner();
  IF _espees AND (u IS NULL OR w IS NULL) THEN RAISE EXCEPTION 'Add your Espees username and wallet address first'; END IF;
  IF w IS NOT NULL AND w !~ '^0x[0-9a-fA-F]{40}$' THEN RAISE EXCEPTION 'That wallet address is not complete. It starts with 0x and has 42 characters'; END IF;
  IF _open AND NOT _espees THEN RAISE EXCEPTION 'Turn on Espees payments first'; END IF;
  SELECT to_jsonb(s), s.is_open INTO before, was FROM public.billing_settings s FOR UPDATE;
  UPDATE public.billing_settings SET is_open = _open, espees_enabled = _espees, espees_username = u, espees_wallet = w, updated_at = now() WHERE id;
  IF was <> _open THEN -- locks or unlocks every Premium title, station and automated-channel asset together
    UPDATE public.cms_titles SET stream_url = stream_url WHERE access = 'premium' AND stream_url IS NOT NULL;
    UPDATE public.radio_settings SET stream_url = stream_url WHERE access = 'premium' AND stream_url IS NOT NULL;
    UPDATE public.media_assets m SET source_url = m.source_url FROM public.cms_channels c WHERE m.channel_id = c.id AND c.access = 'premium' AND m.source_url IS NOT NULL;
  END IF;
  INSERT INTO public.audit_log (actor_id, action, resource_type, metadata) VALUES (auth.uid(), 'billing.settings_changed', 'billing_settings', jsonb_build_object('before', before, 'after', (SELECT to_jsonb(s) FROM public.billing_settings s)));
END $$;

UPDATE public.cms_channels SET access = 'premium' WHERE slug = 'lettflix-movies' AND access <> 'premium';