-- 'staff' opens Premium like a plan, but is never 'paid', so it cannot reach artist earnings.
CREATE OR REPLACE FUNCTION public.viewer_plan(_user_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN public.billing_paid_until(_user_id) > now() THEN 'paid'
    WHEN public.is_staff(_user_id, 'lettflix', true) THEN 'staff'
    WHEN (SELECT s.trial_ends_at FROM public.billing_subscriptions s WHERE s.user_id = _user_id) > now() THEN 'trial' ELSE 'none' END;
$$;

-- 'plan' keeps its three known values for app versions already in use; 'staff' is reported beside it.
CREATE OR REPLACE FUNCTION public.billing_mine() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH me AS (SELECT auth.uid() AS id, public.viewer_plan(auth.uid()) AS plan),
    sub AS (SELECT s.* FROM public.billing_subscriptions s, me WHERE s.user_id = me.id),
    play AS (SELECT g.* FROM public.billing_google_purchases g, me WHERE g.user_id = me.id ORDER BY g.expires_at DESC LIMIT 1)
  SELECT CASE WHEN me.id IS NULL THEN NULL ELSE jsonb_build_object(
    'plan', CASE me.plan WHEN 'staff' THEN 'none' ELSE me.plan END,
    'staff', me.plan = 'staff',
    'planId', CASE WHEN play.expires_at > now() THEN play.plan_id ELSE sub.plan_id END,
    'source', CASE WHEN play.expires_at > now() THEN 'google' ELSE sub.source END,
    'endsAt', CASE me.plan WHEN 'paid' THEN public.billing_paid_until(me.id) WHEN 'trial' THEN sub.trial_ends_at ELSE greatest(sub.paid_until, play.expires_at, sub.trial_ends_at) END,
    'trialUsed', EXISTS (SELECT 1 FROM public.billing_trial_claims t WHERE t.email_hash = public.billing_email_hash(me.id)),
    'orders', coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT o.id, o.reference, o.plan_id, o.provider, o.amount_minor, o.currency, o.status, o.created_at, o.paid_at, o.period_start, o.period_end, o.decline_reason, o.payer_name FROM public.billing_orders o
      WHERE o.user_id = me.id AND o.status IN ('submitted','paid','refunded','declined') ORDER BY o.created_at DESC LIMIT 36) x), '[]'::jsonb)) END
  FROM me LEFT JOIN sub ON true LEFT JOIN play ON true;
$$;

CREATE OR REPLACE FUNCTION public.billing_start_trial() RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := (SELECT auth.uid()); s public.billing_settings; h text; ends timestamptz;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO s FROM public.billing_settings;
  IF NOT s.is_open AND NOT public.has_role(me, 'admin') THEN RAISE EXCEPTION 'The free trial is not open yet'; END IF;
  PERFORM public.billing_lock(me);
  IF public.viewer_plan(me) = 'paid' THEN RAISE EXCEPTION 'You already have a plan'; END IF;
  IF public.viewer_plan(me) = 'staff' THEN RAISE EXCEPTION 'Your Lettflix role already opens everything Premium'; END IF;
  h := public.billing_email_hash(me);
  IF h IS NULL THEN RAISE EXCEPTION 'Confirm your email address first'; END IF;
  INSERT INTO public.billing_trial_claims (email_hash) VALUES (h) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'You have already used your free trial'; END IF;
  ends := now() + make_interval(days => s.trial_days);
  INSERT INTO public.billing_subscriptions (user_id, trial_ends_at) VALUES (me, ends) ON CONFLICT (user_id) DO UPDATE SET trial_ends_at = excluded.trial_ends_at, updated_at = now();
  RETURN ends;
END $$;