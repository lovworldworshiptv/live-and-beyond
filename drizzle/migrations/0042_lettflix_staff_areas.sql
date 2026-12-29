-- Lettflix side of the split. Users, feature switches, payments and security logs stay with the overall admin.
DO $$
DECLARE p record; editors text; swap text; pattern text := '(public\.)?has_role\((\( SELECT auth\.uid\(\) AS uid\)|auth\.uid\(\)), ''admin''::(public\.)?app_role\)';
BEGIN
  FOR p IN SELECT tablename, policyname, qual, with_check FROM pg_policies WHERE schemaname = 'public' AND concat(qual, ' ', with_check) ~ 'has_role'
    AND tablename IN ('audience_events','channel_members','channel_services','cms_channels','cms_collections','cms_events','cms_schedule','cms_sponsors','cms_titles','creator_applications','enterprise_leads','hero_requests','live_inputs','live_sessions','media_assets','playlist_items','playlists','playout_schedules','profiles') LOOP
    -- Editors read unpublished content; the "manage" policies below stay with admins.
    editors := CASE WHEN p.policyname IN ('Channels authed read','Titles authed read','Collections authed read','Events authed read','Schedule authed read') THEN 'true' ELSE 'false' END;
    swap := format('public.is_staff((SELECT auth.uid()), ''lettflix'', %s)', editors);
    EXECUTE format('ALTER POLICY %I ON public.%I', p.policyname, p.tablename)
      || coalesce(' USING (' || regexp_replace(p.qual, pattern, swap, 'g') || ')', '')
      || coalesce(' WITH CHECK (' || regexp_replace(p.with_check, pattern, swap, 'g') || ')', '');
  END LOOP;
END $$;

-- Lettflix editors add and change on-demand titles, schedules, events and collections, but never delete.
CREATE POLICY "Editors add titles" ON public.cms_titles FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true)));
CREATE POLICY "Editors edit titles" ON public.cms_titles FOR UPDATE TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true))) WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true)));
CREATE POLICY "Editors add schedule" ON public.cms_schedule FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true)));
CREATE POLICY "Editors edit schedule" ON public.cms_schedule FOR UPDATE TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true))) WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true)));
CREATE POLICY "Editors add events" ON public.cms_events FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true)));
CREATE POLICY "Editors edit events" ON public.cms_events FOR UPDATE TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true))) WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true)));
CREATE POLICY "Editors add collections" ON public.cms_collections FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true)));
CREATE POLICY "Editors edit collections" ON public.cms_collections FOR UPDATE TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true))) WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true)));

DO $$
DECLARE f record; body text;
BEGIN
  FOR f IN SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
    AND p.proname IN ('can_manage_channel','channel_view_stats','review_ppv_spotlight','guard_hero_request_edit','guard_creator_application') LOOP
    body := regexp_replace(pg_get_functiondef(f.oid), 'public\.has_role\((auth\.uid\(\)|_user_id), ?''admin''\)', 'public.is_staff(\1, ''lettflix'', false)', 'g');
    IF body ~ 'has_role' OR body !~ 'is_staff' THEN RAISE EXCEPTION '% was not updated', f.proname; END IF;
    EXECUTE body;
  END LOOP;
END $$;

ALTER POLICY "Admins read notification campaigns" ON public.notification_campaigns USING (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (place = 'lettflix' AND (SELECT public.is_staff((SELECT auth.uid()), 'lettflix', false)))
  OR (place = 'music' AND (SELECT public.is_staff((SELECT auth.uid()), 'music', false))));

-- LETT Music staff add pictures only to the music folder.
ALTER POLICY media_write_staff ON storage.objects WITH CHECK (bucket_id = 'media' AND (
  (SELECT public.has_role((SELECT auth.uid()), 'creator')) OR (SELECT public.is_staff((SELECT auth.uid()), 'lettflix', true))
  OR ((storage.foldername(name))[1] = 'music' AND (SELECT public.is_staff((SELECT auth.uid()), 'music', true)))));
