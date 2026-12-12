CREATE POLICY "hero req manager update" ON public.hero_requests FOR UPDATE TO authenticated
USING (status IN ('pending','rejected') AND public.can_manage_channel(channel_id, auth.uid()))
WITH CHECK (status = 'pending' AND reviewed_by IS NULL AND public.can_manage_channel(channel_id, auth.uid()));
DROP POLICY "hero req withdraw" ON public.hero_requests;
CREATE POLICY "hero req withdraw" ON public.hero_requests FOR DELETE TO authenticated
USING (public.has_role(auth.uid(),'admin') OR (status IN ('pending','rejected') AND public.can_manage_channel(channel_id, auth.uid())));
CREATE OR REPLACE FUNCTION public.guard_hero_request_edit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN
    NEW.channel_id := OLD.channel_id; NEW.requested_by := OLD.requested_by; NEW.ppv_event_id := OLD.ppv_event_id;
    NEW.status := 'pending'; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.admin_note := NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_hero_request_edit BEFORE UPDATE ON public.hero_requests FOR EACH ROW EXECUTE FUNCTION public.guard_hero_request_edit();