ALTER TABLE public.hero_requests
  ADD COLUMN programme_id uuid REFERENCES public.cms_schedule(id) ON DELETE SET NULL;

ALTER TABLE public.hero_requests DROP CONSTRAINT hero_requests_content_kind_check;
ALTER TABLE public.hero_requests
  ADD CONSTRAINT hero_requests_content_kind_check CHECK (content_kind IN ('movie','series','show','podcast','music','upcoming','programme','ppv')),
  ADD CONSTRAINT hero_requests_programme_link_check CHECK (
    (content_kind = 'programme' AND programme_id IS NOT NULL)
    OR (content_kind <> 'programme' AND programme_id IS NULL)
  );

CREATE FUNCTION public.validate_programme_spotlight_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE programme_start timestamptz;
BEGIN
  IF NEW.content_kind = 'programme' THEN
    SELECT s.starts_at INTO programme_start
    FROM public.cms_schedule s
    JOIN public.cms_channels c ON c.id = s.channel_id
    WHERE s.id = NEW.programme_id
      AND s.channel_id = NEW.channel_id
      AND s.is_published
      AND s.deleted_at IS NULL
      AND s.ends_at > now()
      AND c.is_published
      AND c.deleted_at IS NULL;
    IF programme_start IS NULL THEN
      RAISE EXCEPTION 'Choose a published current or upcoming programme from this channel';
    END IF;
    NEW.starts_at := programme_start;
    NEW.content_slug := NULL;
  ELSE
    NEW.programme_id := NULL;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER validate_programme_spotlight
  BEFORE INSERT OR UPDATE ON public.hero_requests
  FOR EACH ROW EXECUTE FUNCTION public.validate_programme_spotlight_request();

REVOKE ALL ON FUNCTION public.validate_programme_spotlight_request() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_programme_spotlight_request() TO authenticated, service_role;

CREATE INDEX hero_requests_programme_id_idx ON public.hero_requests(programme_id) WHERE programme_id IS NOT NULL;