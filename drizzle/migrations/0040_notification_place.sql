ALTER TABLE public.notifications ADD COLUMN place text NOT NULL DEFAULT 'both' CHECK (place IN ('lettflix','music','both'));
ALTER TABLE public.notification_campaigns ADD COLUMN place text NOT NULL DEFAULT 'both' CHECK (place IN ('lettflix','music','both'));
COMMENT ON COLUMN public.notifications.place IS 'Where the message shows: the Lettflix pages, the LETT Music pages, or both';