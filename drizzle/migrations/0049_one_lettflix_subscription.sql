-- One Lettflix subscription. Every table is server-only; browsers use the functions below. Closed until the overall admin opens it.

CREATE TABLE public.billing_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  is_open boolean NOT NULL DEFAULT false,
  card_enabled boolean NOT NULL DEFAULT false,
  espees_enabled boolean NOT NULL DEFAULT false,
  trial_days integer NOT NULL DEFAULT 3 CHECK (trial_days BETWEEN 1 AND 30),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN public.billing_settings.card_enabled IS 'On only after Squad has approved dollar payments.';
INSERT INTO public.billing_settings DEFAULT VALUES;

CREATE TABLE public.billing_plans (
  id text PRIMARY KEY CHECK (id IN ('monthly','yearly')),
  months integer NOT NULL CHECK (months > 0),
  price_usd_minor bigint NOT NULL CHECK (price_usd_minor > 0),
  price_esp_minor bigint NOT NULL CHECK (price_esp_minor > 0),
  previous_usd_minor bigint,
  usd_changed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.billing_plans (id, months, price_usd_minor, price_esp_minor) VALUES ('monthly', 1, 200, 200), ('yearly', 12, 2000, 2000);

CREATE TABLE public.billing_subscriptions (
  user_id uuid PRIMARY KEY,
  plan_id text REFERENCES public.billing_plans(id),
  source text CHECK (source IN ('squad','espees')),
  paid_until timestamptz,
  auto_renew boolean NOT NULL DEFAULT false,
  trial_ends_at timestamptz,
  reminded_week timestamptz, reminded_day timestamptz, told_ended timestamptz, told_trial_ended timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX billing_subscriptions_paid_until_idx ON public.billing_subscriptions (paid_until);
CREATE INDEX billing_subscriptions_plan_idx ON public.billing_subscriptions (plan_id);
CREATE INDEX billing_subscriptions_trial_idx ON public.billing_subscriptions (trial_ends_at) WHERE trial_ends_at IS NOT NULL;

CREATE TABLE public.billing_cards (
  user_id uuid PRIMARY KEY,
  token_id text NOT NULL,
  label text,
  sandbox boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.billing_cards IS 'Squad''s renewal token only; never card details.';

CREATE TABLE public.billing_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan_id text NOT NULL REFERENCES public.billing_plans(id),
  months integer NOT NULL,
  kind text NOT NULL DEFAULT 'purchase' CHECK (kind IN ('purchase','renewal')),
  provider text NOT NULL CHECK (provider IN ('squad','espees','google')),
  reference text NOT NULL UNIQUE,
  provider_ref text,
  sandbox boolean NOT NULL DEFAULT false,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL,
  fee_minor bigint CHECK (fee_minor >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','expired','review','refunded')),
  renews boolean NOT NULL DEFAULT false,
  renewal_consent_at timestamptz,
  checkout_url text,
  checkout_expires_at timestamptz NOT NULL DEFAULT now() + interval '30 minutes',
  renews_from timestamptz,
  period_start timestamptz,
  period_end timestamptz,
  paid_at timestamptz,
  refunded_at timestamptz,
  refund_reason text,
  refunded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX billing_orders_provider_ref_idx ON public.billing_orders (provider, provider_ref) WHERE provider_ref IS NOT NULL;
CREATE UNIQUE INDEX billing_orders_one_renewal_idx ON public.billing_orders (user_id, renews_from) WHERE kind = 'renewal' AND status = 'pending';
CREATE INDEX billing_orders_user_idx ON public.billing_orders (user_id, created_at DESC);
CREATE INDEX billing_orders_plan_idx ON public.billing_orders (plan_id);
CREATE INDEX billing_orders_pending_idx ON public.billing_orders (created_at) WHERE status = 'pending';
CREATE INDEX billing_orders_paid_idx ON public.billing_orders (paid_at) WHERE paid_at IS NOT NULL;

CREATE TABLE public.billing_google_purchases (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL,
  plan_id text NOT NULL REFERENCES public.billing_plans(id),
  expires_at timestamptz NOT NULL,
  auto_renew boolean NOT NULL DEFAULT false,
  sandbox boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX billing_google_user_idx ON public.billing_google_purchases (user_id, expires_at DESC);
CREATE INDEX billing_google_plan_idx ON public.billing_google_purchases (plan_id);

CREATE TABLE public.billing_trial_claims (
  email_hash text PRIMARY KEY,
  claimed_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.billing_trial_claims IS 'One-way hashes of emails that used the free trial. Kept after an account is deleted.';

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['billing_settings','billing_plans','billing_subscriptions','billing_cards','billing_orders','billing_google_purchases','billing_trial_claims'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- ---------- What someone has right now ----------
CREATE FUNCTION public.billing_paid_until(_user_id uuid) RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT greatest((SELECT s.paid_until FROM public.billing_subscriptions s WHERE s.user_id = _user_id), (SELECT max(g.expires_at) FROM public.billing_google_purchases g WHERE g.user_id = _user_id));
$$;
-- No grace period: a plan is over at the exact moment its time ends.
CREATE FUNCTION public.viewer_plan(_user_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN public.billing_paid_until(_user_id) > now() THEN 'paid'
    WHEN (SELECT s.trial_ends_at FROM public.billing_subscriptions s WHERE s.user_id = _user_id) > now() THEN 'trial' ELSE 'none' END;
$$;

CREATE FUNCTION public.billing_money(_minor bigint, _currency text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE WHEN _currency = 'USD' THEN '$' || trim(to_char(_minor / 100.0, 'FM999999990.00')) ELSE trim(to_char(_minor / 100.0, 'FM999999990.00')) || ' ' || CASE _currency WHEN 'ESP' THEN 'Espees' ELSE _currency END END;
$$;
CREATE FUNCTION public.billing_tell(_user_id uuid, _title text, _body text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, link) VALUES (_user_id, 'billing', _title, _body, '/account?section=billing');
$$;
CREATE FUNCTION public.billing_lock(_user_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT pg_advisory_xact_lock(hashtextextended('billing:' || _user_id::text, 0));
$$;
CREATE FUNCTION public.billing_require_owner() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT public.has_role((SELECT auth.uid()), 'admin') THEN RAISE EXCEPTION 'Only the overall admin can do this' USING ERRCODE = '42501'; END IF;
END $$;

-- ---------- Buying ----------
CREATE FUNCTION public.billing_prepare_order(_user_id uuid, _plan_id text, _provider text, _reference text, _sandbox boolean, _renews boolean)
RETURNS public.billing_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.billing_settings; p public.billing_plans; sub public.billing_subscriptions; o public.billing_orders; price bigint; cur text; google_until timestamptz;
BEGIN
  SELECT * INTO s FROM public.billing_settings;
  IF NOT s.is_open AND NOT public.has_role(_user_id, 'admin') THEN RAISE EXCEPTION 'Paid plans are not open yet'; END IF;
  IF _provider NOT IN ('squad','espees') OR (_provider = 'squad' AND NOT s.card_enabled) OR (_provider = 'espees' AND NOT s.espees_enabled) THEN RAISE EXCEPTION 'This way to pay is not available'; END IF;
  SELECT * INTO p FROM public.billing_plans WHERE id = _plan_id;
  IF p.id IS NULL THEN RAISE EXCEPTION 'Choose a plan'; END IF;
  PERFORM public.billing_lock(_user_id);
  SELECT * INTO sub FROM public.billing_subscriptions WHERE user_id = _user_id;
  SELECT max(expires_at) INTO google_until FROM public.billing_google_purchases WHERE user_id = _user_id;
  IF google_until > now() THEN RAISE EXCEPTION 'You already have a plan through Google Play'; END IF;
  IF sub.paid_until > now() THEN
    IF sub.auto_renew AND EXISTS (SELECT 1 FROM public.billing_cards WHERE user_id = _user_id) THEN RAISE EXCEPTION 'Your plan already renews by itself'; END IF;
    IF sub.source <> _provider AND sub.paid_until > now() + interval '7 days' THEN RAISE EXCEPTION 'You already have a plan. You can change how you pay in its last 7 days'; END IF;
  END IF;
  price := CASE _provider WHEN 'squad' THEN p.price_usd_minor ELSE p.price_esp_minor END;
  cur := CASE _provider WHEN 'squad' THEN 'USD' ELSE 'ESP' END;
  _renews := _provider = 'squad' AND coalesce(_renews, false);
  SELECT * INTO o FROM public.billing_orders WHERE user_id = _user_id AND kind = 'purchase' AND status = 'pending' AND provider = _provider AND plan_id = _plan_id AND amount_minor = price
    AND renews = _renews AND sandbox = _sandbox AND checkout_url IS NOT NULL AND checkout_expires_at > now() + interval '2 minutes' ORDER BY created_at DESC LIMIT 1;
  IF o.id IS NOT NULL THEN RETURN o; END IF;
  IF (SELECT count(*) FROM public.billing_orders WHERE user_id = _user_id AND created_at > now() - interval '1 hour') >= 10 THEN RAISE EXCEPTION 'Too many tries. Wait an hour, then try again'; END IF;
  INSERT INTO public.billing_orders (user_id, plan_id, months, provider, reference, sandbox, amount_minor, currency, renews, renewal_consent_at)
    VALUES (_user_id, p.id, p.months, _provider, _reference, _sandbox, price, cur, _renews, CASE WHEN _renews THEN now() END) RETURNING * INTO o;
  RETURN o;
END $$;

-- The only way a Squad or Espees payment becomes access. Called after our server has asked the provider.
CREATE FUNCTION public.billing_settle_order(_order_id uuid, _user_id uuid, _reference text, _amount bigint, _currency text, _fee bigint DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.billing_orders; starts timestamptz; ends timestamptz;
BEGIN
  PERFORM public.billing_lock(_user_id);
  SELECT * INTO o FROM public.billing_orders WHERE id = _order_id AND user_id = _user_id FOR UPDATE;
  IF o.id IS NULL OR o.provider = 'google' THEN RAISE EXCEPTION 'Payment not found'; END IF;
  IF o.status IN ('paid','refunded') THEN
    IF _fee IS NOT NULL AND o.fee_minor IS NULL THEN UPDATE public.billing_orders SET fee_minor = _fee, updated_at = now() WHERE id = o.id; END IF;
    RETURN o.status;
  END IF;
  IF o.reference IS DISTINCT FROM _reference OR o.amount_minor IS DISTINCT FROM _amount OR o.currency IS DISTINCT FROM _currency THEN
    UPDATE public.billing_orders SET status = 'review', updated_at = now() WHERE id = o.id;
    INSERT INTO public.audit_log (action, resource_type, resource_id, metadata) VALUES ('billing.payment_mismatch', 'billing_orders', o.id::text, jsonb_build_object('amount', _amount, 'currency', _currency, 'reference', _reference));
    RETURN 'review';
  END IF;
  INSERT INTO public.billing_subscriptions (user_id) VALUES (o.user_id) ON CONFLICT DO NOTHING;
  -- An early renewal starts where the current time ends, so nobody loses days.
  SELECT greatest(now(), paid_until) INTO starts FROM public.billing_subscriptions WHERE user_id = o.user_id FOR UPDATE;
  ends := starts + make_interval(months => o.months);
  UPDATE public.billing_orders SET status = 'paid', paid_at = now(), period_start = starts, period_end = ends, fee_minor = coalesce(_fee, fee_minor), updated_at = now() WHERE id = o.id;
  UPDATE public.billing_subscriptions SET plan_id = o.plan_id, source = o.provider, paid_until = ends,
    auto_renew = CASE WHEN o.kind = 'renewal' THEN auto_renew ELSE o.renews END, updated_at = now() WHERE user_id = o.user_id;
  PERFORM public.billing_tell(o.user_id, 'Payment confirmed', public.billing_money(o.amount_minor, o.currency) || ' received. Your plan runs until ' || to_char(ends AT TIME ZONE 'UTC', 'FMDD Month YYYY') || '.');
  RETURN 'paid';
END $$;

CREATE FUNCTION public.billing_save_card(_order_id uuid, _token_id text, _label text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.billing_cards (user_id, token_id, label, sandbox)
    SELECT o.user_id, _token_id, _label, o.sandbox FROM public.billing_orders o WHERE o.id = _order_id AND o.status = 'paid' AND o.renews AND length(_token_id) BETWEEN 1 AND 200
  ON CONFLICT (user_id) DO UPDATE SET token_id = excluded.token_id, label = excluded.label, sandbox = excluded.sandbox, updated_at = now();
$$;

-- Takes back whatever time of a payment has not been used yet.
CREATE FUNCTION public.billing_revoke_order(_order_id uuid, _reason text, _by uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.billing_orders; unused interval;
BEGIN
  SELECT * INTO o FROM public.billing_orders WHERE id = _order_id;
  PERFORM public.billing_lock(o.user_id);
  SELECT * INTO o FROM public.billing_orders WHERE id = _order_id AND status = 'paid' FOR UPDATE;
  IF o.id IS NULL THEN RAISE EXCEPTION 'Only a confirmed payment can be refunded'; END IF;
  unused := o.period_end - greatest(now(), o.period_start);
  UPDATE public.billing_orders SET status = 'refunded', refunded_at = now(), refund_reason = _reason, refunded_by = _by, updated_at = now() WHERE id = o.id;
  UPDATE public.billing_subscriptions SET paid_until = CASE WHEN unused > interval '0' THEN paid_until - unused ELSE paid_until END, auto_renew = false, updated_at = now() WHERE user_id = o.user_id;
  INSERT INTO public.audit_log (actor_id, action, resource_type, resource_id, metadata) VALUES (_by, 'billing.refunded', 'billing_orders', o.id::text, jsonb_build_object('reason', _reason, 'amount', o.amount_minor, 'currency', o.currency));
  PERFORM public.billing_tell(o.user_id, 'Payment refunded', public.billing_money(o.amount_minor, o.currency) || ' was refunded, so the time it paid for has been removed.');
END $$;

-- ---------- Card renewals: first try 24 hours before the end, then every 6 hours ----------
CREATE FUNCTION public.billing_due_renewals(_limit integer) RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.user_id FROM public.billing_subscriptions s JOIN public.billing_cards c ON c.user_id = s.user_id
  WHERE s.auto_renew AND s.source = 'squad' AND s.paid_until > now() AND s.paid_until <= now() + interval '24 hours'
    AND NOT EXISTS (SELECT 1 FROM public.billing_orders o WHERE o.user_id = s.user_id AND o.kind = 'renewal' AND o.renews_from = s.paid_until AND (o.status IN ('pending','review') OR o.updated_at > now() - interval '6 hours'))
  ORDER BY s.paid_until LIMIT _limit;
$$;
-- A renewal that is still unanswered is never charged again; it is checked until the provider says yes or no.
CREATE FUNCTION public.billing_prepare_renewal(_user_id uuid, _reference text) RETURNS TABLE (order_id uuid, reference text, amount_minor bigint, sandbox boolean, token_id text) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE sub public.billing_subscriptions; c public.billing_cards; p public.billing_plans; o public.billing_orders;
BEGIN
  PERFORM public.billing_lock(_user_id);
  IF _user_id NOT IN (SELECT public.billing_due_renewals(1000000)) THEN RETURN; END IF;
  SELECT * INTO sub FROM public.billing_subscriptions WHERE user_id = _user_id;
  SELECT * INTO c FROM public.billing_cards WHERE user_id = _user_id;
  SELECT * INTO p FROM public.billing_plans WHERE id = sub.plan_id;
  -- A new price reaches current subscribers only a week after they were told.
  INSERT INTO public.billing_orders (user_id, plan_id, months, kind, provider, reference, sandbox, amount_minor, currency, renews, renews_from)
    VALUES (_user_id, p.id, p.months, 'renewal', 'squad', _reference, c.sandbox, CASE WHEN p.usd_changed_at > now() - interval '7 days' THEN coalesce(p.previous_usd_minor, p.price_usd_minor) ELSE p.price_usd_minor END, 'USD', true, sub.paid_until)
    RETURNING * INTO o;
  RETURN QUERY SELECT o.id, o.reference, o.amount_minor, o.sandbox, c.token_id;
END $$;

-- Hourly: closes abandoned payments, sends reminders, and says when time has ended.
CREATE FUNCTION public.billing_housekeeping() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE closed integer; r record; told integer := 0;
BEGIN
  UPDATE public.billing_orders SET status = 'expired', updated_at = now() WHERE status = 'pending' AND created_at < now() - interval '48 hours';
  GET DIAGNOSTICS closed = ROW_COUNT;
  FOR r IN SELECT s.*, (s.auto_renew AND EXISTS (SELECT 1 FROM public.billing_cards c WHERE c.user_id = s.user_id)) AS renewing, to_char(s.paid_until AT TIME ZONE 'UTC', 'FMDD Month YYYY') AS day
    FROM public.billing_subscriptions s WHERE s.paid_until BETWEEN now() - interval '7 days' AND now() + interval '7 days' LOOP
    IF r.paid_until <= now() THEN
      IF r.told_ended IS DISTINCT FROM r.paid_until THEN
        UPDATE public.billing_subscriptions SET told_ended = r.paid_until WHERE user_id = r.user_id; told := told + 1;
        PERFORM public.billing_tell(r.user_id, 'Your Lettflix plan has ended', CASE WHEN r.renewing THEN 'We couldn''t renew it with your saved card. Pay again to get Premium back straight away.' ELSE 'Pay again to get Premium back straight away.' END);
      END IF;
    ELSIF NOT r.renewing AND r.paid_until <= now() + interval '1 day' THEN
      IF r.reminded_day IS DISTINCT FROM r.paid_until THEN
        UPDATE public.billing_subscriptions SET reminded_day = r.paid_until, reminded_week = r.paid_until WHERE user_id = r.user_id; told := told + 1;
        PERFORM public.billing_tell(r.user_id, 'Your Lettflix plan ends within a day', 'It does not renew by itself. Renew now and the new time is added to the end.');
      END IF;
    ELSIF NOT r.renewing AND r.reminded_week IS DISTINCT FROM r.paid_until THEN
      UPDATE public.billing_subscriptions SET reminded_week = r.paid_until WHERE user_id = r.user_id; told := told + 1;
      PERFORM public.billing_tell(r.user_id, 'Your Lettflix plan ends on ' || r.day, 'It does not renew by itself. Renew any time and the new time is added to the end.');
    END IF;
  END LOOP;
  FOR r IN UPDATE public.billing_subscriptions SET told_trial_ended = trial_ends_at WHERE trial_ends_at BETWEEN now() - interval '7 days' AND now() AND told_trial_ended IS DISTINCT FROM trial_ends_at AND coalesce(paid_until, '-infinity') < now() RETURNING user_id LOOP
    told := told + 1; PERFORM public.billing_tell(r.user_id, 'Your free trial has ended', 'You were not charged. Choose a plan to keep Premium.');
  END LOOP;
  RETURN jsonb_build_object('closed', closed, 'told', told);
END $$;

-- ---------- Google Play: the app sells it, our server records what Google confirmed ----------
CREATE FUNCTION public.billing_apply_google(_token_hash text, _user_id uuid, _plan_id text, _expires_at timestamptz, _auto_renew boolean, _sandbox boolean, _order_ref text, _amount bigint, _currency text, _replaces text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE owner uuid;
BEGIN
  PERFORM public.billing_lock(_user_id);
  SELECT user_id INTO owner FROM public.billing_google_purchases WHERE token_hash IN (_token_hash, _replaces) AND user_id <> _user_id LIMIT 1;
  IF owner IS NOT NULL THEN RAISE EXCEPTION 'This purchase belongs to another account'; END IF;
  INSERT INTO public.billing_google_purchases (token_hash, user_id, plan_id, expires_at, auto_renew, sandbox) VALUES (_token_hash, _user_id, _plan_id, _expires_at, _auto_renew, _sandbox)
    ON CONFLICT (token_hash) DO UPDATE SET plan_id = excluded.plan_id, expires_at = excluded.expires_at, auto_renew = excluded.auto_renew, updated_at = now();
  UPDATE public.billing_google_purchases SET expires_at = least(expires_at, now()), auto_renew = false, updated_at = now() WHERE token_hash = _replaces AND _replaces <> _token_hash;
  IF _order_ref IS NOT NULL AND _amount > 0 AND _expires_at > now() THEN
    INSERT INTO public.billing_orders (user_id, plan_id, months, provider, reference, provider_ref, sandbox, amount_minor, currency, status, renews, paid_at, period_start, period_end)
      SELECT _user_id, p.id, p.months, 'google', 'GP-' || _order_ref, _order_ref, _sandbox, _amount, _currency, 'paid', _auto_renew, now(), _expires_at - make_interval(months => p.months), _expires_at FROM public.billing_plans p WHERE p.id = _plan_id
      ON CONFLICT DO NOTHING;
  END IF;
END $$;
CREATE FUNCTION public.billing_void_google(_token_hash text, _order_ref text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.billing_google_purchases SET expires_at = least(expires_at, now()), auto_renew = false, updated_at = now() WHERE token_hash = _token_hash;
  UPDATE public.billing_orders SET status = 'refunded', refunded_at = now(), refund_reason = 'Refunded by Google Play', updated_at = now() WHERE provider = 'google' AND provider_ref = _order_ref AND status = 'paid';
$$;

-- A deleted account stops renewing. Payment records stay, as accounts must; so does the trial hash.
CREATE FUNCTION public.billing_forget_user(_user_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.billing_cards WHERE user_id = _user_id;
  DELETE FROM public.billing_subscriptions WHERE user_id = _user_id;
  DELETE FROM public.billing_google_purchases WHERE user_id = _user_id;
$$;

-- ---------- What people can call ----------
CREATE FUNCTION public.billing_offer() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('open', s.is_open, 'preview', NOT s.is_open AND (SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'admin'),
    'card', s.card_enabled, 'espees', s.espees_enabled, 'trialDays', s.trial_days,
    'plans', (SELECT jsonb_agg(jsonb_build_object('id', p.id, 'months', p.months, 'usd', p.price_usd_minor, 'esp', p.price_esp_minor) ORDER BY p.months) FROM public.billing_plans p),
    'premiumChannels', EXISTS (SELECT 1 FROM public.cms_channels c WHERE c.access = 'premium' AND c.is_published AND c.deleted_at IS NULL),
    'premiumSongs', EXISTS (SELECT 1 FROM public.music_tracks t WHERE t.access = 'premium' AND t.id IN (SELECT public.music_public_track_ids())))
  FROM public.billing_settings s;
$$;

CREATE FUNCTION public.billing_email_hash(_user_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  -- Small spelling tricks of one inbox (name+tag, dots at Gmail) count as the same email.
  SELECT encode(sha256(convert_to((SELECT a.secret::text FROM public.audience_secret a) || '|trial|' ||
    CASE WHEN x.host IN ('gmail.com','googlemail.com') THEN replace(split_part(x.name, '+', 1), '.', '') || '@gmail.com' ELSE split_part(x.name, '+', 1) || '@' || x.host END, 'UTF8')), 'hex')
  FROM (SELECT split_part(lower(trim(u.email)), '@', 1) AS name, split_part(lower(trim(u.email)), '@', 2) AS host FROM auth.users u WHERE u.id = _user_id AND u.email_confirmed_at IS NOT NULL AND u.email LIKE '%@%') x;
$$;

CREATE FUNCTION public.billing_start_trial() RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := (SELECT auth.uid()); s public.billing_settings; h text; ends timestamptz;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO s FROM public.billing_settings;
  IF NOT s.is_open AND NOT public.has_role(me, 'admin') THEN RAISE EXCEPTION 'The free trial is not open yet'; END IF;
  PERFORM public.billing_lock(me);
  IF public.viewer_plan(me) = 'paid' THEN RAISE EXCEPTION 'You already have a plan'; END IF;
  h := public.billing_email_hash(me);
  IF h IS NULL THEN RAISE EXCEPTION 'Confirm your email address first'; END IF;
  INSERT INTO public.billing_trial_claims (email_hash) VALUES (h) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'You have already used your free trial'; END IF;
  ends := now() + make_interval(days => s.trial_days);
  INSERT INTO public.billing_subscriptions (user_id, trial_ends_at) VALUES (me, ends) ON CONFLICT (user_id) DO UPDATE SET trial_ends_at = excluded.trial_ends_at, updated_at = now();
  RETURN ends;
END $$;

CREATE FUNCTION public.billing_set_renewal(_on boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := (SELECT auth.uid());
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  PERFORM public.billing_lock(me);
  UPDATE public.billing_subscriptions SET auto_renew = _on, updated_at = now() WHERE user_id = me AND source = 'squad' AND paid_until > now() AND (NOT _on OR EXISTS (SELECT 1 FROM public.billing_cards WHERE user_id = me));
  IF NOT FOUND THEN RAISE EXCEPTION 'There is no card renewal to change'; END IF;
END $$;

CREATE FUNCTION public.billing_mine() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH me AS (SELECT auth.uid() AS id),
    sub AS (SELECT s.* FROM public.billing_subscriptions s, me WHERE s.user_id = me.id),
    play AS (SELECT g.* FROM public.billing_google_purchases g, me WHERE g.user_id = me.id ORDER BY g.expires_at DESC LIMIT 1),
    card AS (SELECT c.* FROM public.billing_cards c, me WHERE c.user_id = me.id)
  SELECT CASE WHEN me.id IS NULL THEN NULL ELSE jsonb_build_object(
    'plan', public.viewer_plan(me.id),
    'planId', CASE WHEN play.expires_at > now() THEN play.plan_id ELSE sub.plan_id END,
    'source', CASE WHEN play.expires_at > now() THEN 'google' ELSE sub.source END,
    'endsAt', CASE public.viewer_plan(me.id) WHEN 'paid' THEN public.billing_paid_until(me.id) WHEN 'trial' THEN sub.trial_ends_at ELSE greatest(sub.paid_until, play.expires_at, sub.trial_ends_at) END,
    'renews', CASE WHEN play.expires_at > now() THEN play.auto_renew ELSE coalesce(sub.auto_renew, false) AND card.user_id IS NOT NULL END,
    'card', card.label, 'hasCard', card.user_id IS NOT NULL,
    'trialUsed', EXISTS (SELECT 1 FROM public.billing_trial_claims t WHERE t.email_hash = public.billing_email_hash(me.id)),
    'orders', coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT o.id, o.reference, o.plan_id, o.provider, o.amount_minor, o.currency, o.status, o.sandbox, o.created_at, o.paid_at, o.period_start, o.period_end FROM public.billing_orders o
      WHERE o.user_id = me.id AND (o.status IN ('paid','refunded','review') OR (o.status = 'pending' AND o.created_at > now() - interval '48 hours')) ORDER BY o.created_at DESC LIMIT 36) x), '[]'::jsonb)) END
  FROM me LEFT JOIN sub ON true LEFT JOIN play ON true LEFT JOIN card ON true;
$$;

-- ---------- Overall admin ----------
CREATE FUNCTION public.billing_admin_save(_open boolean, _card boolean, _espees boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE before jsonb;
BEGIN
  PERFORM public.billing_require_owner();
  IF _open AND NOT (_card OR _espees) THEN RAISE EXCEPTION 'Turn on at least one way to pay first'; END IF;
  SELECT to_jsonb(s) INTO before FROM public.billing_settings s;
  UPDATE public.billing_settings SET is_open = _open, card_enabled = _card, espees_enabled = _espees, updated_at = now() WHERE id;
  INSERT INTO public.audit_log (actor_id, action, resource_type, metadata) VALUES (auth.uid(), 'billing.settings_changed', 'billing_settings', jsonb_build_object('before', before, 'after', jsonb_build_object('is_open', _open, 'card_enabled', _card, 'espees_enabled', _espees)));
END $$;

CREATE FUNCTION public.billing_admin_price(_plan_id text, _usd bigint, _esp bigint) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.billing_plans; r record; told integer := 0;
BEGIN
  PERFORM public.billing_require_owner();
  SELECT * INTO p FROM public.billing_plans WHERE id = _plan_id FOR UPDATE;
  IF p.id IS NULL OR _usd IS NULL OR _esp IS NULL OR _usd NOT BETWEEN 1 AND 100000000 OR _esp NOT BETWEEN 1 AND 100000000 THEN RAISE EXCEPTION 'Enter a price above zero'; END IF;
  UPDATE public.billing_plans SET price_usd_minor = _usd, price_esp_minor = _esp, updated_at = now(),
    previous_usd_minor = CASE WHEN _usd = p.price_usd_minor THEN previous_usd_minor WHEN p.usd_changed_at > now() - interval '7 days' THEN previous_usd_minor ELSE p.price_usd_minor END,
    usd_changed_at = CASE WHEN _usd = p.price_usd_minor THEN usd_changed_at ELSE now() END WHERE id = _plan_id;
  INSERT INTO public.audit_log (actor_id, action, resource_type, resource_id, metadata) VALUES (auth.uid(), 'billing.price_changed', 'billing_plans', _plan_id, jsonb_build_object('before', jsonb_build_object('usd', p.price_usd_minor, 'esp', p.price_esp_minor), 'after', jsonb_build_object('usd', _usd, 'esp', _esp)));
  FOR r IN SELECT s.user_id, s.source, s.auto_renew FROM public.billing_subscriptions s WHERE s.plan_id = _plan_id AND s.paid_until > now() AND ((s.source = 'squad' AND _usd <> p.price_usd_minor) OR (s.source = 'espees' AND _esp <> p.price_esp_minor)) LOOP
    told := told + 1;
    PERFORM public.billing_tell(r.user_id, 'Your plan''s price is changing', 'The ' || _plan_id || ' plan is now ' || CASE r.source WHEN 'squad' THEN public.billing_money(_usd, 'USD') ELSE public.billing_money(_esp, 'ESP') END || '. '
      || CASE WHEN r.auto_renew THEN 'Card renewals in the next 7 days keep the old price.' ELSE 'The time you already paid for does not change.' END);
  END LOOP;
  RETURN told;
END $$;

CREATE FUNCTION public.billing_admin_overview() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.billing_require_owner();
  RETURN (SELECT jsonb_build_object('open', s.is_open, 'card', s.card_enabled, 'espees', s.espees_enabled, 'trialDays', s.trial_days,
    'plans', (SELECT jsonb_agg(jsonb_build_object('id', p.id, 'usd', p.price_usd_minor, 'esp', p.price_esp_minor) ORDER BY p.months) FROM public.billing_plans p),
    'paid', (SELECT count(DISTINCT u.user_id) FROM (SELECT x.user_id FROM public.billing_subscriptions x WHERE x.paid_until > now() UNION ALL SELECT g.user_id FROM public.billing_google_purchases g WHERE g.expires_at > now()) u),
    'trial', (SELECT count(*) FROM public.billing_subscriptions x WHERE x.trial_ends_at > now() AND coalesce(x.paid_until, '-infinity') < now()),
    'review', (SELECT count(*) FROM public.billing_orders o WHERE o.status = 'review'),
    'realPayment', EXISTS (SELECT 1 FROM public.billing_orders o WHERE o.status = 'paid' AND NOT o.sandbox AND o.provider IN ('squad','espees'))) FROM public.billing_settings s);
END $$;

CREATE FUNCTION public.billing_admin_orders(_search text DEFAULT '', _status text DEFAULT '', _before timestamptz DEFAULT NULL)
RETURNS TABLE (id uuid, email text, reference text, plan_id text, kind text, provider text, amount_minor bigint, currency text, status text, sandbox boolean, created_at timestamptz, period_end timestamptz, refund_reason text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.billing_require_owner();
  RETURN QUERY SELECT o.id, coalesce(u.email::text, 'Deleted account'), o.reference, o.plan_id, o.kind, o.provider, o.amount_minor, o.currency, o.status, o.sandbox, o.created_at, o.period_end, o.refund_reason
    FROM public.billing_orders o LEFT JOIN auth.users u ON u.id = o.user_id
    WHERE (coalesce(_status, '') = '' OR o.status = _status) AND (_before IS NULL OR o.created_at < _before)
      AND (coalesce(trim(_search), '') = '' OR strpos(lower(coalesce(u.email::text, '')), lower(trim(_search))) > 0 OR strpos(lower(o.reference), lower(trim(_search))) > 0)
    ORDER BY o.created_at DESC, o.id LIMIT 50;
END $$;

CREATE FUNCTION public.billing_admin_refund(_order_id uuid, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.billing_require_owner();
  IF coalesce(trim(_reason), '') = '' THEN RAISE EXCEPTION 'Write the reason for the refund'; END IF;
  IF EXISTS (SELECT 1 FROM public.billing_orders WHERE id = _order_id AND provider = 'google') THEN RAISE EXCEPTION 'Refund this one in Google Play'; END IF;
  PERFORM public.billing_revoke_order(_order_id, left(trim(_reason), 500), auth.uid());
END $$;

-- ---------- Artist earnings ----------
CREATE FUNCTION public.billing_month_income(_month date) RETURNS TABLE (currency text, gross_minor bigint, refunds_minor bigint, known_fees_minor bigint, payments bigint, missing_fees bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE a timestamptz := date_trunc('month', _month::timestamp) AT TIME ZONE 'UTC'; b timestamptz := (date_trunc('month', _month::timestamp) + interval '1 month') AT TIME ZONE 'UTC';
BEGIN
  PERFORM public.billing_require_owner();
  RETURN QUERY SELECT o.currency, coalesce(sum(o.amount_minor) FILTER (WHERE o.paid_at >= a AND o.paid_at < b), 0)::bigint, coalesce(sum(o.amount_minor) FILTER (WHERE o.refunded_at >= a AND o.refunded_at < b), 0)::bigint,
      coalesce(sum(o.fee_minor) FILTER (WHERE o.paid_at >= a AND o.paid_at < b), 0)::bigint, count(*) FILTER (WHERE o.paid_at >= a AND o.paid_at < b), count(*) FILTER (WHERE o.paid_at >= a AND o.paid_at < b AND o.fee_minor IS NULL)
    FROM public.billing_orders o WHERE NOT o.sandbox AND o.paid_at IS NOT NULL AND ((o.paid_at >= a AND o.paid_at < b) OR (o.refunded_at >= a AND o.refunded_at < b)) GROUP BY o.currency ORDER BY o.currency;
END $$;

-- Lettflix never sends money: this only writes drafts for the admin to check and pay by hand.
CREATE FUNCTION public.billing_draft_statements(_month date, _currency text, _fees bigint) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE first_day date := date_trunc('month', _month::timestamp)::date; last_day date := (date_trunc('month', _month::timestamp) + interval '1 month - 1 day')::date;
  a timestamptz := first_day::timestamp AT TIME ZONE 'UTC'; b timestamptz := (last_day + 1)::timestamp AT TIME ZONE 'UTC'; share numeric; net numeric; total bigint; made integer;
BEGIN
  PERFORM public.billing_require_owner();
  SELECT (value->>'percent')::numeric INTO share FROM public.cms_settings WHERE key = 'musicRoyalties';
  IF share IS NULL OR share <= 0 OR share > 100 THEN RAISE EXCEPTION 'Set the artist share first'; END IF;
  IF b > now() THEN RAISE EXCEPTION 'That month is not over yet'; END IF;
  IF _fees IS NULL OR _fees < 0 THEN RAISE EXCEPTION 'Enter the payment fees for the month, or 0'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('billing-statements:' || first_day || _currency, 0));
  IF EXISTS (SELECT 1 FROM public.music_royalty_statements WHERE period_start = first_day AND currency = _currency AND status <> 'draft') THEN RAISE EXCEPTION 'Some statements for this month are already approved'; END IF;
  SELECT i.gross_minor - i.refunds_minor - _fees INTO net FROM public.billing_month_income(first_day) i WHERE i.currency = _currency;
  IF net IS NULL OR net <= 0 THEN RAISE EXCEPTION 'There is no income to share for this month'; END IF;
  SELECT count(*) INTO total FROM public.music_plays p WHERE p.paid_plan AND p.created_at >= a AND p.created_at < b;
  IF total = 0 THEN RAISE EXCEPTION 'No paying subscriber played a song this month'; END IF;
  DELETE FROM public.music_royalty_statements WHERE period_start = first_day AND currency = _currency AND status = 'draft';
  INSERT INTO public.music_royalty_statements (artist_id, period_start, period_end, plays, amount_minor, currency)
    SELECT t.primary_artist_id, first_day, last_day, count(*), floor(net * share / 100 * count(*) / total)::bigint, _currency
    FROM public.music_plays p JOIN public.music_tracks t ON t.id = p.track_id WHERE p.paid_plan AND p.created_at >= a AND p.created_at < b GROUP BY t.primary_artist_id;
  GET DIAGNOSTICS made = ROW_COUNT;
  INSERT INTO public.audit_log (actor_id, action, resource_type, metadata) VALUES (auth.uid(), 'billing.statements_drafted', 'music_royalty_statements', jsonb_build_object('month', first_day, 'currency', _currency, 'net', net, 'fees', _fees, 'percent', share, 'plays', total));
  RETURN made;
END $$;

CREATE OR REPLACE FUNCTION public.music_payment_passed() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid(), 'music', false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN EXISTS (SELECT 1 FROM public.billing_orders WHERE status = 'paid' AND NOT sandbox AND provider IN ('squad','espees'));
END $$;
COMMENT ON FUNCTION public.music_payment_passed() IS 'True only when a real, confirmed SUBSCRIPTION payment made on the website exists. Never answer it from ppv_orders.';

DO $$ DECLARE f record; BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig, p.proname FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND (p.proname LIKE 'billing\_%' OR p.proname = 'viewer_plan') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
    IF f.proname IN ('billing_offer','billing_mine','billing_start_trial','billing_set_renewal','billing_admin_save','billing_admin_price','billing_admin_overview','billing_admin_orders','billing_admin_refund','billing_month_income','billing_draft_statements') THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig);
    END IF;
  END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.billing_offer() TO anon;