-- ---------- Espees by hand, as in Loveworld Music Karaoke+ ----------
ALTER TABLE public.billing_plans DROP CONSTRAINT billing_plans_id_check;
ALTER TABLE public.billing_plans ADD CONSTRAINT billing_plans_id_check CHECK (id IN ('monthly','half_yearly','yearly'));
ALTER TABLE public.billing_plans ADD COLUMN usd_confirmed boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.billing_plans.usd_confirmed IS 'Dollar prices here are placeholders until the owner confirms them; dollar cards must not open before that.';
INSERT INTO public.billing_plans (id, months, price_usd_minor, price_esp_minor) VALUES ('half_yearly', 6, 1200, 2500);
UPDATE public.billing_plans SET price_esp_minor = 500 WHERE id = 'monthly';
UPDATE public.billing_plans SET price_esp_minor = 5000 WHERE id = 'yearly';
ALTER TABLE public.billing_settings ADD COLUMN espees_username text, ADD COLUMN espees_wallet text;

ALTER TABLE public.billing_orders DROP CONSTRAINT billing_orders_status_check;
ALTER TABLE public.billing_orders ADD CONSTRAINT billing_orders_status_check CHECK (status IN ('pending','submitted','paid','failed','expired','review','declined','refunded'));
ALTER TABLE public.billing_orders ADD COLUMN payer_name text, ADD COLUMN payer_kingschat text, ADD COLUMN proof_path text, ADD COLUMN proof_hash text, ADD COLUMN decided_by uuid, ADD COLUMN decided_at timestamptz, ADD COLUMN decline_reason text;
CREATE UNIQUE INDEX billing_orders_one_waiting_idx ON public.billing_orders (user_id) WHERE status = 'submitted';
CREATE UNIQUE INDEX billing_orders_proof_idx ON public.billing_orders (proof_hash) WHERE proof_hash IS NOT NULL AND status IN ('submitted','paid','refunded');

CREATE FUNCTION public.billing_plan_name(_plan_id text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE _plan_id WHEN 'monthly' THEN 'monthly' WHEN 'half_yearly' THEN '6-month' ELSE 'yearly' END;
$$;

CREATE FUNCTION public.billing_submit_espees(_user_id uuid, _plan_id text, _name text, _kingschat text, _proof_path text, _proof_hash text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.billing_settings; p public.billing_plans; new_id uuid;
BEGIN
  SELECT * INTO s FROM public.billing_settings;
  IF NOT s.is_open AND NOT public.has_role(_user_id, 'admin') THEN RAISE EXCEPTION 'Paid plans are not open yet'; END IF;
  IF NOT s.espees_enabled THEN RAISE EXCEPTION 'Espees payments are not available yet'; END IF;
  SELECT * INTO p FROM public.billing_plans WHERE id = _plan_id;
  IF p.id IS NULL THEN RAISE EXCEPTION 'Choose a plan'; END IF;
  IF length(trim(coalesce(_name, ''))) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Enter the full name used for the payment'; END IF;
  IF coalesce(_proof_hash, '') = '' OR coalesce(_proof_path, '') NOT LIKE _user_id::text || '/%' THEN RAISE EXCEPTION 'Add your proof of payment'; END IF;
  PERFORM public.billing_lock(_user_id);
  PERFORM pg_advisory_xact_lock(hashtextextended('billing-proof:' || _proof_hash, 0));
  IF EXISTS (SELECT 1 FROM public.billing_google_purchases WHERE user_id = _user_id AND expires_at > now()) THEN RAISE EXCEPTION 'You already have a plan through Google Play'; END IF;
  IF EXISTS (SELECT 1 FROM public.billing_orders WHERE user_id = _user_id AND status = 'submitted') THEN RAISE EXCEPTION 'Your last payment is still being checked'; END IF;
  IF (SELECT count(*) FROM public.billing_orders WHERE user_id = _user_id AND created_at > now() - interval '1 day') >= 5 THEN RAISE EXCEPTION 'Too many tries today. Try again tomorrow'; END IF;
  IF EXISTS (SELECT 1 FROM public.billing_orders WHERE proof_hash = _proof_hash AND status IN ('submitted','paid','refunded')) THEN RAISE EXCEPTION 'This proof was already used. Upload the one for this payment'; END IF;
  INSERT INTO public.billing_orders (user_id, plan_id, months, provider, reference, amount_minor, currency, status, payer_name, payer_kingschat, proof_path, proof_hash)
    VALUES (_user_id, p.id, p.months, 'espees', 'LE-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 12)), p.price_esp_minor, 'ESP', 'submitted', trim(_name), nullif(left(trim(coalesce(_kingschat, '')), 80), ''), _proof_path, _proof_hash) RETURNING id INTO new_id;
  INSERT INTO public.notifications (user_id, kind, title, body, link)
    SELECT DISTINCT r.user_id, 'billing', 'Espees payment to check', trim(_name) || ' sent proof for the ' || public.billing_plan_name(p.id) || ' plan (' || public.billing_money(p.price_esp_minor, 'ESP') || ').', '/admin?tab=subscriptions' FROM public.user_roles r WHERE r.role::text = 'admin';
  RETURN new_id;
END $$;

CREATE FUNCTION public.billing_admin_decide(_order_id uuid, _approve boolean, _reason text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.billing_orders;
BEGIN
  PERFORM public.billing_require_owner();
  SELECT * INTO o FROM public.billing_orders WHERE id = _order_id;
  IF o.id IS NULL THEN RAISE EXCEPTION 'Payment not found'; END IF;
  PERFORM public.billing_lock(o.user_id);
  SELECT * INTO o FROM public.billing_orders WHERE id = _order_id AND status = 'submitted' FOR UPDATE;
  IF o.id IS NULL THEN RAISE EXCEPTION 'This payment was already decided'; END IF;
  IF _approve IS TRUE THEN
    PERFORM public.billing_settle_order(o.id, o.user_id, o.reference, o.amount_minor, o.currency, NULL);
    UPDATE public.billing_orders SET decided_by = auth.uid(), decided_at = now() WHERE id = o.id;
  ELSE
    IF coalesce(trim(_reason), '') = '' THEN RAISE EXCEPTION 'Write the reason'; END IF;
    UPDATE public.billing_orders SET status = 'declined', decline_reason = left(trim(_reason), 500), decided_by = auth.uid(), decided_at = now(), updated_at = now() WHERE id = o.id;
    PERFORM public.billing_tell(o.user_id, 'We couldn''t confirm your payment', left(trim(_reason), 500));
  END IF;
  INSERT INTO public.audit_log (actor_id, action, resource_type, resource_id, metadata) VALUES (auth.uid(), CASE WHEN _approve IS TRUE THEN 'billing.payment_approved' ELSE 'billing.payment_declined' END, 'billing_orders', o.id::text, jsonb_build_object('amount', o.amount_minor, 'currency', o.currency, 'plan', o.plan_id, 'reason', _reason));
END $$;

-- ---------- Free or Premium for on-demand titles and radio ----------
CREATE FUNCTION public.billing_is_open() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT is_open FROM public.billing_settings $$;
-- An admin's choice is saved at any time; the lock itself starts and ends with paid plans, so nobody is locked out before they can pay.
ALTER TABLE public.cms_titles ADD COLUMN access text NOT NULL DEFAULT 'premium' CHECK (access IN ('free','premium'));
ALTER TABLE public.radio_settings ADD COLUMN access text NOT NULL DEFAULT 'premium' CHECK (access IN ('free','premium'));
UPDATE public.cms_titles SET access = 'free' WHERE kind = 'music';

CREATE TABLE public.private_addresses (
  kind text NOT NULL CHECK (kind IN ('title','radio')),
  item_id uuid NOT NULL,
  stream_url text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, item_id)
);
COMMENT ON TABLE public.private_addresses IS 'Real addresses of Premium titles (title id) and stations (channel id) while plans are open. The public row carries /api/public/watch/... instead.';
REVOKE ALL ON public.private_addresses FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.private_addresses TO service_role;
ALTER TABLE public.private_addresses ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.guard_item_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  what text := CASE TG_TABLE_NAME WHEN 'cms_titles' THEN 'title' ELSE 'radio' END;
  item uuid := CASE TG_TABLE_NAME WHEN 'cms_titles' THEN (to_jsonb(NEW)->>'id')::uuid ELSE (to_jsonb(NEW)->>'channel_id')::uuid END;
  prefix constant text := 'https://lettflix.com/api/public/watch/';
  staff boolean := (SELECT auth.uid()) IS NULL OR public.is_staff((SELECT auth.uid()), 'lettflix', false);
  hidden text;
BEGIN
  IF NOT staff THEN
    -- A creator's new item starts Premium; only an admin makes it Free.
    IF TG_OP = 'INSERT' THEN NEW.access := 'premium';
    ELSIF NEW.access <> OLD.access THEN RAISE EXCEPTION 'Only a Lettflix admin can change what is Free or Premium' USING ERRCODE = '42501'; END IF;
  END IF;
  IF NEW.access = 'premium' AND public.billing_is_open() THEN
    IF coalesce(btrim(NEW.stream_url), '') = '' THEN
      IF TG_OP = 'UPDATE' THEN DELETE FROM public.private_addresses WHERE kind = what AND item_id = item; END IF;
      NEW.stream_url := NULL;
    ELSIF NEW.stream_url NOT LIKE prefix || '%' THEN
      INSERT INTO public.private_addresses (kind, item_id, stream_url) VALUES (what, item, btrim(NEW.stream_url)) ON CONFLICT (kind, item_id) DO UPDATE SET stream_url = excluded.stream_url, updated_at = now();
      NEW.stream_url := prefix || what || '/' || item;
    ELSE NEW.stream_url := prefix || what || '/' || item; END IF;
  ELSIF NEW.stream_url LIKE prefix || '%' THEN
    SELECT a.stream_url INTO hidden FROM public.private_addresses a WHERE a.kind = what AND a.item_id = item;
    -- A brand-new row can't borrow a hidden address; only the item's own update restores it.
    IF TG_OP = 'UPDATE' THEN NEW.stream_url := hidden; DELETE FROM public.private_addresses WHERE kind = what AND item_id = item; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_item_access BEFORE INSERT OR UPDATE OF access, stream_url ON public.cms_titles FOR EACH ROW EXECUTE FUNCTION public.guard_item_access();
CREATE TRIGGER guard_item_access BEFORE INSERT OR UPDATE OF access, stream_url ON public.radio_settings FOR EACH ROW EXECUTE FUNCTION public.guard_item_access();

CREATE FUNCTION public.forget_private_address() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM public.private_addresses WHERE kind = CASE TG_TABLE_NAME WHEN 'cms_titles' THEN 'title' ELSE 'radio' END AND item_id = CASE TG_TABLE_NAME WHEN 'cms_titles' THEN (to_jsonb(OLD)->>'id')::uuid ELSE (to_jsonb(OLD)->>'channel_id')::uuid END;
  RETURN NULL;
END $$;
CREATE TRIGGER forget_private_address AFTER DELETE ON public.cms_titles FOR EACH ROW EXECUTE FUNCTION public.forget_private_address();
CREATE TRIGGER forget_private_address AFTER DELETE ON public.radio_settings FOR EACH ROW EXECUTE FUNCTION public.forget_private_address();

-- What the server needs to open a locked item. Managers and admins can always check their own.
CREATE FUNCTION public.premium_address(_kind text, _item_id uuid, _user_id uuid) RETURNS TABLE (allowed boolean, stream_url text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT i.access = 'free' OR NOT public.billing_is_open() OR public.viewer_plan(_user_id) <> 'none' OR public.is_staff(_user_id, 'lettflix', true) OR coalesce(public.can_manage_channel(i.channel_id, _user_id), false),
    coalesce((SELECT a.stream_url FROM public.private_addresses a WHERE a.kind = _kind AND a.item_id = _item_id), i.address)
  FROM (SELECT t.access, t.channel_id, t.stream_url AS address FROM public.cms_titles t WHERE _kind = 'title' AND t.id = _item_id AND t.deleted_at IS NULL AND (t.is_published OR public.is_staff(_user_id, 'lettflix', true) OR public.can_manage_channel(t.channel_id, _user_id))
    UNION ALL SELECT r.access, r.channel_id, r.stream_url FROM public.radio_settings r JOIN public.cms_channels c ON c.id = r.channel_id WHERE _kind = 'radio' AND r.channel_id = _item_id AND r.is_enabled AND c.is_published AND c.deleted_at IS NULL) i;
$$;

-- One place to choose Free or Premium for several items; each change is logged.
CREATE FUNCTION public.set_content_access(_kind text, _ids uuid[], _access text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE changed uuid[];
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid(), 'lettflix', false) THEN RAISE EXCEPTION 'Only a Lettflix admin can change what is Free or Premium' USING ERRCODE = '42501'; END IF;
  IF _access NOT IN ('free','premium') OR cardinality(_ids) > 500 THEN RAISE EXCEPTION 'Choose Free or Premium'; END IF;
  IF _kind = 'title' THEN WITH u AS (UPDATE public.cms_titles SET access = _access WHERE id = ANY(_ids) AND access <> _access RETURNING id) SELECT array_agg(id) INTO changed FROM u;
  ELSIF _kind = 'radio' THEN WITH u AS (UPDATE public.radio_settings SET access = _access WHERE channel_id = ANY(_ids) AND access <> _access RETURNING channel_id) SELECT array_agg(channel_id) INTO changed FROM u;
  ELSIF _kind = 'channel' THEN WITH u AS (UPDATE public.cms_channels SET access = _access WHERE id = ANY(_ids) AND access <> _access RETURNING id) SELECT array_agg(id) INTO changed FROM u;
  ELSE RAISE EXCEPTION 'Unknown content'; END IF;
  INSERT INTO public.audit_log (actor_id, action, resource_type, resource_id, metadata) SELECT auth.uid(), 'content.access_changed', _kind, x::text, jsonb_build_object('access', _access) FROM unnest(changed) x;
  RETURN coalesce(cardinality(changed), 0);
END $$;

-- ---------- LETT Music: lyrics are Premium, chosen songs are free to download ----------
CREATE FUNCTION public.can_read_lyrics() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT NOT public.billing_is_open() OR public.viewer_plan((SELECT auth.uid())) <> 'none';
$$;
CREATE POLICY "lyrics need a plan" ON public.music_lyrics AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.can_read_lyrics()) OR (SELECT public.is_staff((SELECT auth.uid()), 'music', true)) OR track_id IN (SELECT t.id FROM public.music_tracks t WHERE t.primary_artist_id IN (SELECT public.music_my_artist_ids(true))));

ALTER TABLE public.music_tracks ADD COLUMN free_download boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.music_tracks.free_download IS 'A LETT Music admin lets any signed-in listener download this song.';
CREATE FUNCTION public.guard_free_download() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.free_download AND (TG_OP = 'INSERT' OR NOT OLD.free_download) OR TG_OP = 'UPDATE' AND NEW.free_download <> OLD.free_download THEN
    IF (SELECT auth.uid()) IS NOT NULL AND NOT public.is_staff((SELECT auth.uid()), 'music', false) THEN RAISE EXCEPTION 'Only a LETT Music admin can offer a free download' USING ERRCODE = '42501'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_free_download BEFORE INSERT OR UPDATE OF free_download ON public.music_tracks FOR EACH ROW EXECUTE FUNCTION public.guard_free_download();

-- ---------- Settings, prices and lists for the overall admin ----------
CREATE FUNCTION public.billing_admin_settings(_open boolean, _espees boolean, _username text, _wallet text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE before jsonb; was boolean; u text := nullif(trim(coalesce(_username, '')), ''); w text := nullif(trim(coalesce(_wallet, '')), '');
BEGIN
  PERFORM public.billing_require_owner();
  IF _espees AND (u IS NULL OR w IS NULL) THEN RAISE EXCEPTION 'Add your Espees username and wallet address first'; END IF;
  IF w IS NOT NULL AND w !~ '^0x[0-9a-fA-F]{40}$' THEN RAISE EXCEPTION 'That wallet address is not complete. It starts with 0x and has 42 characters'; END IF;
  IF _open AND NOT _espees THEN RAISE EXCEPTION 'Turn on Espees payments first'; END IF;
  SELECT to_jsonb(s), s.is_open INTO before, was FROM public.billing_settings s FOR UPDATE;
  UPDATE public.billing_settings SET is_open = _open, espees_enabled = _espees, espees_username = u, espees_wallet = w, updated_at = now() WHERE id;
  IF was <> _open THEN -- locks or unlocks every Premium title and station together
    UPDATE public.cms_titles SET stream_url = stream_url WHERE access = 'premium' AND stream_url IS NOT NULL;
    UPDATE public.radio_settings SET stream_url = stream_url WHERE access = 'premium' AND stream_url IS NOT NULL;
  END IF;
  INSERT INTO public.audit_log (actor_id, action, resource_type, metadata) VALUES (auth.uid(), 'billing.settings_changed', 'billing_settings', jsonb_build_object('before', before, 'after', (SELECT to_jsonb(s) FROM public.billing_settings s)));
END $$;

CREATE FUNCTION public.billing_admin_set_price(_plan_id text, _esp bigint) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.billing_plans; r record; told integer := 0;
BEGIN
  PERFORM public.billing_require_owner();
  SELECT * INTO p FROM public.billing_plans WHERE id = _plan_id FOR UPDATE;
  IF p.id IS NULL OR _esp IS NULL OR _esp NOT BETWEEN 1 AND 100000000 THEN RAISE EXCEPTION 'Enter a price above zero'; END IF;
  IF _esp = p.price_esp_minor THEN RETURN 0; END IF;
  UPDATE public.billing_plans SET price_esp_minor = _esp, updated_at = now() WHERE id = _plan_id;
  INSERT INTO public.audit_log (actor_id, action, resource_type, resource_id, metadata) VALUES (auth.uid(), 'billing.price_changed', 'billing_plans', _plan_id, jsonb_build_object('before', p.price_esp_minor, 'after', _esp, 'currency', 'ESP'));
  FOR r IN SELECT s.user_id FROM public.billing_subscriptions s WHERE s.plan_id = _plan_id AND s.paid_until > now() AND s.source = 'espees' LOOP
    told := told + 1;
    PERFORM public.billing_tell(r.user_id, 'Your plan''s price is changing', 'The ' || public.billing_plan_name(_plan_id) || ' plan is now ' || public.billing_money(_esp, 'ESP') || '. The time you already paid for does not change.');
  END LOOP;
  RETURN told;
END $$;

CREATE FUNCTION public.billing_admin_payments(_search text DEFAULT '', _status text DEFAULT '', _before timestamptz DEFAULT NULL)
RETURNS TABLE (id uuid, email text, reference text, plan_id text, provider text, amount_minor bigint, currency text, status text, created_at timestamptz, period_end timestamptz, payer_name text, payer_kingschat text, has_proof boolean, note text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.billing_require_owner();
  RETURN QUERY SELECT o.id, coalesce(u.email::text, 'Deleted account'), o.reference, o.plan_id, o.provider, o.amount_minor, o.currency, o.status, o.created_at, o.period_end, o.payer_name, o.payer_kingschat, o.proof_path IS NOT NULL, coalesce(o.refund_reason, o.decline_reason)
    FROM public.billing_orders o LEFT JOIN auth.users u ON u.id = o.user_id
    WHERE (coalesce(_status, '') = '' OR o.status = _status) AND (_before IS NULL OR o.created_at < _before)
      AND (coalesce(trim(_search), '') = '' OR strpos(lower(concat_ws(' ', u.email::text, o.reference, o.payer_name, o.payer_kingschat)), lower(trim(_search))) > 0)
    ORDER BY o.created_at DESC, o.id LIMIT 50;
END $$;

CREATE OR REPLACE FUNCTION public.billing_offer() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH v AS (SELECT s.*, (SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'admin') AS owner FROM public.billing_settings s)
  SELECT jsonb_build_object('open', v.is_open, 'preview', NOT v.is_open AND v.owner, 'espees', v.espees_enabled, 'trialDays', v.trial_days,
    'wallet', CASE WHEN v.espees_enabled AND (v.is_open OR v.owner) THEN jsonb_build_object('username', v.espees_username, 'address', v.espees_wallet) END,
    'plans', CASE WHEN v.is_open OR v.owner THEN (SELECT jsonb_agg(jsonb_build_object('id', p.id, 'months', p.months, 'esp', p.price_esp_minor) ORDER BY p.months) FROM public.billing_plans p) ELSE '[]'::jsonb END,
    'premium', jsonb_build_object(
      'channels', EXISTS (SELECT 1 FROM public.cms_channels c WHERE c.access = 'premium' AND c.is_published AND c.deleted_at IS NULL),
      'titles', (SELECT coalesce(jsonb_agg(DISTINCT t.kind), '[]'::jsonb) FROM public.cms_titles t WHERE t.access = 'premium' AND t.is_published AND t.deleted_at IS NULL AND t.stream_url IS NOT NULL),
      'radio', EXISTS (SELECT 1 FROM public.radio_settings r JOIN public.cms_channels c ON c.id = r.channel_id WHERE r.access = 'premium' AND r.is_enabled AND c.is_published AND c.deleted_at IS NULL),
      'music', public.music_is_live()))
  FROM v;
$$;

CREATE OR REPLACE FUNCTION public.billing_mine() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH me AS (SELECT auth.uid() AS id),
    sub AS (SELECT s.* FROM public.billing_subscriptions s, me WHERE s.user_id = me.id),
    play AS (SELECT g.* FROM public.billing_google_purchases g, me WHERE g.user_id = me.id ORDER BY g.expires_at DESC LIMIT 1)
  SELECT CASE WHEN me.id IS NULL THEN NULL ELSE jsonb_build_object(
    'plan', public.viewer_plan(me.id),
    'planId', CASE WHEN play.expires_at > now() THEN play.plan_id ELSE sub.plan_id END,
    'source', CASE WHEN play.expires_at > now() THEN 'google' ELSE sub.source END,
    'endsAt', CASE public.viewer_plan(me.id) WHEN 'paid' THEN public.billing_paid_until(me.id) WHEN 'trial' THEN sub.trial_ends_at ELSE greatest(sub.paid_until, play.expires_at, sub.trial_ends_at) END,
    'trialUsed', EXISTS (SELECT 1 FROM public.billing_trial_claims t WHERE t.email_hash = public.billing_email_hash(me.id)),
    'orders', coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT o.id, o.reference, o.plan_id, o.provider, o.amount_minor, o.currency, o.status, o.created_at, o.paid_at, o.period_start, o.period_end, o.decline_reason, o.payer_name FROM public.billing_orders o
      WHERE o.user_id = me.id AND o.status IN ('submitted','paid','refunded','declined') ORDER BY o.created_at DESC LIMIT 36) x), '[]'::jsonb)) END
  FROM me LEFT JOIN sub ON true LEFT JOIN play ON true;
$$;

CREATE OR REPLACE FUNCTION public.billing_admin_overview() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.billing_require_owner();
  RETURN (SELECT jsonb_build_object('open', s.is_open, 'espees', s.espees_enabled, 'username', s.espees_username, 'wallet', s.espees_wallet, 'trialDays', s.trial_days,
    'plans', (SELECT jsonb_agg(jsonb_build_object('id', p.id, 'months', p.months, 'esp', p.price_esp_minor) ORDER BY p.months) FROM public.billing_plans p),
    'paid', (SELECT count(DISTINCT u.user_id) FROM (SELECT x.user_id FROM public.billing_subscriptions x WHERE x.paid_until > now() UNION ALL SELECT g.user_id FROM public.billing_google_purchases g WHERE g.expires_at > now()) u),
    'trial', (SELECT count(*) FROM public.billing_subscriptions x WHERE x.trial_ends_at > now() AND coalesce(x.paid_until, '-infinity') < now()),
    'waiting', (SELECT count(*) FROM public.billing_orders o WHERE o.status = 'submitted')) FROM public.billing_settings s);
END $$;

CREATE OR REPLACE FUNCTION public.billing_forget_user(_user_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.billing_cards WHERE user_id = _user_id;
  DELETE FROM public.billing_subscriptions WHERE user_id = _user_id;
  DELETE FROM public.billing_google_purchases WHERE user_id = _user_id;
  UPDATE public.billing_orders SET payer_name = NULL, payer_kingschat = NULL, proof_path = NULL, status = CASE WHEN status IN ('submitted','pending') THEN 'expired' ELSE status END, updated_at = now() WHERE user_id = _user_id;
$$;

-- Replaced before anything used them.
REVOKE ALL ON FUNCTION public.billing_admin_save(boolean, boolean, boolean), public.billing_admin_price(text, bigint, bigint), public.billing_admin_orders(text, text, timestamptz), public.billing_set_renewal(boolean) FROM authenticated;
COMMENT ON FUNCTION public.billing_admin_save(boolean, boolean, boolean) IS 'DEPRECATED: replaced by billing_admin_settings';
COMMENT ON FUNCTION public.billing_admin_price(text, bigint, bigint) IS 'DEPRECATED: replaced by billing_admin_set_price';
COMMENT ON FUNCTION public.billing_admin_orders(text, text, timestamptz) IS 'DEPRECATED: replaced by billing_admin_payments';

DO $$ DECLARE f record; BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig, p.proname FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('billing_plan_name','billing_submit_espees','billing_admin_decide','billing_admin_settings','billing_admin_set_price','billing_admin_payments','billing_is_open','premium_address','set_content_access','can_read_lyrics','guard_item_access','guard_free_download','forget_private_address') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
    IF f.proname LIKE 'billing\_admin\_%' OR f.proname IN ('set_content_access','can_read_lyrics') THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig); END IF;
  END LOOP;
END $$;