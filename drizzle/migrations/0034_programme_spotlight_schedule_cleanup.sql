ALTER TABLE public.hero_requests DROP CONSTRAINT hero_requests_programme_id_fkey;
ALTER TABLE public.hero_requests
  ADD CONSTRAINT hero_requests_programme_id_fkey
  FOREIGN KEY (programme_id) REFERENCES public.cms_schedule(id) ON DELETE CASCADE;