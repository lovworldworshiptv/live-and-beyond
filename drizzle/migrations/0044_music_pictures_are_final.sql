-- Pictures used by live music cannot be swapped or deleted behind an approval: new uploads get new addresses.
ALTER POLICY media_update_owner_or_admin ON storage.objects
  USING (bucket_id = 'media' AND ((owner_id = (SELECT auth.uid())::text AND (storage.foldername(name))[1] IS DISTINCT FROM 'music') OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))))
  WITH CHECK (bucket_id = 'media' AND ((owner_id = (SELECT auth.uid())::text AND (storage.foldername(name))[1] IS DISTINCT FROM 'music') OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))));
ALTER POLICY media_delete_staff ON storage.objects
  USING (bucket_id = 'media' AND ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR ((SELECT public.has_role((SELECT auth.uid()), 'creator')) AND (storage.foldername(name))[1] IS DISTINCT FROM 'music')));
