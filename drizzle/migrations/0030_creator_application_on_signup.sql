create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare app jsonb := new.raw_user_meta_data->'creator_application';
begin
  insert into public.profiles (id, display_name, handle, avatar_url)
  values (new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'handle', '@' || split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role) values (new.id, 'viewer') on conflict do nothing;

  if app is not null and jsonb_typeof(app) = 'object' then
    insert into public.creator_applications (user_id, channel_name, category, description, status)
    values (new.id, left(nullif(trim(app->>'channel_name'), ''), 80),
      left(nullif(trim(app->>'category'), ''), 60), left(nullif(trim(app->>'description'), ''), 1000), 'pending');
  end if;
  return new;
end; $$;