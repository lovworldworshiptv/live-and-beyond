-- Found while testing staff access: any signed-in viewer could open a channel in their own name without being an approved creator.
CREATE POLICY "Only creators and admins open channels" ON public.cms_channels AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'creator')) OR (SELECT public.is_staff((SELECT auth.uid()), 'lettflix', false)));