CREATE TABLE public.channel_contacts (
  -- Deferred: the row can be written just before the channel it belongs to.
  channel_id uuid PRIMARY KEY REFERENCES public.cms_channels(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  contact_email text,
  contact_phone text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.channel_contacts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.channel_contacts TO authenticated;
GRANT ALL ON public.channel_contacts TO service_role;
ALTER TABLE public.channel_contacts ENABLE ROW LEVEL SECURITY;

-- Answers only for the person asking, so nobody can probe who runs a channel.
CREATE FUNCTION public.can_see_channel_contact(_channel_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.cms_channels c WHERE c.id = _channel_id AND c.creator_id = (SELECT auth.uid()))
    OR EXISTS (SELECT 1 FROM public.channel_members m WHERE m.channel_id = _channel_id AND m.user_id = (SELECT auth.uid()))
    OR public.has_role((SELECT auth.uid()), 'admin');
$$;
REVOKE ALL ON FUNCTION public.can_see_channel_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_see_channel_contact(uuid) TO authenticated, service_role;

CREATE POLICY "Channel team and overall admins read contacts" ON public.channel_contacts
  FOR SELECT TO authenticated USING (public.can_see_channel_contact(channel_id));
CREATE POLICY "Channel team and overall admins add contacts" ON public.channel_contacts
  FOR INSERT TO authenticated WITH CHECK (public.can_see_channel_contact(channel_id));
CREATE POLICY "Channel team and overall admins change contacts" ON public.channel_contacts
  FOR UPDATE TO authenticated USING (public.can_see_channel_contact(channel_id)) WITH CHECK (public.can_see_channel_contact(channel_id));

INSERT INTO public.channel_contacts (channel_id, contact_email, contact_phone)
  SELECT id, nullif(btrim(contact_email), ''), nullif(btrim(contact_phone), '') FROM public.cms_channels
  WHERE nullif(btrim(contact_email), '') IS NOT NULL OR nullif(btrim(contact_phone), '') IS NOT NULL;
UPDATE public.cms_channels SET contact_email = NULL, contact_phone = NULL WHERE contact_email IS NOT NULL OR contact_phone IS NOT NULL;
SET CONSTRAINTS ALL IMMEDIATE;

-- Older apps still save contacts on the channel row. Blank values are ignored, so saving a row read back empty erases nothing.
CREATE FUNCTION public.hide_channel_contact() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF nullif(btrim(NEW.contact_email), '') IS NOT NULL OR nullif(btrim(NEW.contact_phone), '') IS NOT NULL THEN
    INSERT INTO public.channel_contacts AS k (channel_id, contact_email, contact_phone)
      VALUES (NEW.id, nullif(btrim(NEW.contact_email), ''), nullif(btrim(NEW.contact_phone), ''))
      ON CONFLICT (channel_id) DO UPDATE SET
        contact_email = coalesce(EXCLUDED.contact_email, k.contact_email),
        contact_phone = coalesce(EXCLUDED.contact_phone, k.contact_phone), updated_at = now();
  END IF;
  NEW.contact_email := NULL;
  NEW.contact_phone := NULL;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.hide_channel_contact() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER hide_channel_contact BEFORE INSERT OR UPDATE OF contact_email, contact_phone ON public.cms_channels
  FOR EACH ROW EXECUTE FUNCTION public.hide_channel_contact();
ALTER TABLE public.cms_channels ADD CONSTRAINT cms_channels_no_public_contact CHECK (contact_email IS NULL AND contact_phone IS NULL);
COMMENT ON COLUMN public.cms_channels.contact_email IS 'DEPRECATED: always empty; replaced by channel_contacts.contact_email';
COMMENT ON COLUMN public.cms_channels.contact_phone IS 'DEPRECATED: always empty; replaced by channel_contacts.contact_phone';

CREATE VIEW public.public_channels WITH (security_invoker = true) AS
  SELECT id, slug, name, tagline, description, category, language, country, logo_url, banner_url, kind, is_live, is_published,
    created_at, updated_at, deleted_at, stream_url, region, viewers, popularity, is_trending, now_playing, video_library, podcast_library,
    featured_content, creator_id, display_order, website, social_links, playout_enabled, fallback_playlist_id, tv_source,
    library_filter_mode, access
  FROM public.cms_channels WHERE is_published AND deleted_at IS NULL;
REVOKE ALL ON public.public_channels FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_channels TO anon, authenticated, service_role;
NOTIFY pgrst, 'reload schema';