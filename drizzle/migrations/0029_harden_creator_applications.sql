CREATE OR REPLACE FUNCTION public.guard_creator_application()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending'; NEW.reviewed_at := NULL; NEW.reviewed_by := NULL;
      NEW.rejection_reason := NULL; NEW.onboarded_at := NULL;
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT (OLD.status = 'rejected' AND NEW.status = 'pending') THEN
        RAISE EXCEPTION 'Only admins can change application status';
      END IF;
      NEW.reviewed_at := NULL; NEW.reviewed_by := NULL; NEW.rejection_reason := NULL;
    ELSE
      NEW.reviewed_at := OLD.reviewed_at; NEW.reviewed_by := OLD.reviewed_by;
      NEW.rejection_reason := OLD.rejection_reason;
      IF OLD.status <> 'pending' AND (NEW.channel_name IS DISTINCT FROM OLD.channel_name OR NEW.category IS DISTINCT FROM OLD.category OR NEW.description IS DISTINCT FROM OLD.description) THEN
        RAISE EXCEPTION 'Application details can only change while pending or when re-applying';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS creator_applications_guard ON public.creator_applications;
CREATE TRIGGER creator_applications_guard BEFORE INSERT OR UPDATE ON public.creator_applications
  FOR EACH ROW EXECUTE FUNCTION public.guard_creator_application();

CREATE OR REPLACE FUNCTION public.after_creator_decision()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'approved' AND NEW.status <> 'approved' THEN
      DELETE FROM public.user_roles WHERE user_id = NEW.user_id AND role = 'creator';
    END IF;
    IF NEW.status = 'approved' THEN
      INSERT INTO public.notifications (user_id, kind, title, body, link)
      VALUES (NEW.user_id, 'creator_application', 'You''re approved as a creator',
        'Your creator application was approved. Set up your channel in Creator Studio.', '/studio');
    ELSIF NEW.status = 'rejected' THEN
      INSERT INTO public.notifications (user_id, kind, title, body, link)
      VALUES (NEW.user_id, 'creator_application', 'Creator application update',
        COALESCE('Reason: ' || NEW.rejection_reason, 'Your creator application was not approved.') || ' You can update it and apply again.', '/studio');
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS creator_applications_after_decision ON public.creator_applications;
CREATE TRIGGER creator_applications_after_decision AFTER UPDATE ON public.creator_applications
  FOR EACH ROW EXECUTE FUNCTION public.after_creator_decision();