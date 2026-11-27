insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', false, 52428800, array['image/jpeg', 'image/png', 'video/mp4'])
on conflict (id) do nothing;

alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts add constraint posts_status_check
  check (status in ('draft', 'uploading', 'publishing', 'published', 'partially_failed', 'failed', 'scheduled', 'cancelled'));

create or replace function public.enqueue_post(
  p_workspace uuid, p_project uuid, p_user uuid, p_content text,
  p_status text, p_scheduled_for timestamptz, p_metadata jsonb, p_targets jsonb
) returns uuid
language plpgsql set search_path = ''
as $$
declare new_id uuid;
begin
  insert into public.posts (workspace_id, project_id, created_by, content, status, scheduled_for, metadata)
  values (p_workspace, p_project, p_user, p_content, p_status, p_scheduled_for, p_metadata)
  returning id into new_id;

  insert into public.post_targets (post_id, social_account_id, platform)
  select new_id, target.social_account_id, target.platform
  from jsonb_to_recordset(p_targets) as target(social_account_id uuid, platform text);
  return new_id;
end;
$$;

revoke all on function public.enqueue_post(uuid, uuid, uuid, text, text, timestamptz, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.enqueue_post(uuid, uuid, uuid, text, text, timestamptz, jsonb, jsonb) to service_role;
