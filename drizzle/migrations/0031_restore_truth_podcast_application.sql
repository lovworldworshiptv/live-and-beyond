insert into public.creator_applications (user_id, channel_name, category, status)
select '65637744-0325-499a-9fa4-60f2417ad848', 'THE TRUTH PODCAST with Alderman Joe', 'Podcasts', 'pending'
where not exists (select 1 from public.creator_applications where user_id='65637744-0325-499a-9fa4-60f2417ad848');