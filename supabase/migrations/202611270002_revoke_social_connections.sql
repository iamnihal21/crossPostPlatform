create or replace function public.revoke_social_connection(p_connection uuid, p_user uuid)
returns boolean
language plpgsql set search_path = ''
as $$
begin
  update public.social_connections as connection
  set status = 'revoked', access_token_ciphertext = '', refresh_token_ciphertext = null,
      scopes = '{}', updated_at = now()
  where connection.id = p_connection and exists (
    select 1 from public.workspace_members as member
    where member.workspace_id = connection.workspace_id and member.user_id = p_user
      and member.role in ('owner', 'admin')
  );
  if not found then return false; end if;

  update public.social_accounts set account_token_ciphertext = null, updated_at = now()
  where connection_id = p_connection;

  -- Reconnecting must not silently resume posts scheduled before disconnection.
  update public.posts as post set status = 'cancelled', updated_at = now()
  where post.status = 'scheduled' and exists (
    select 1 from public.post_targets as target
    join public.social_accounts as account on account.id = target.social_account_id
    where target.post_id = post.id and account.connection_id = p_connection
  );
  return true;
end;
$$;

revoke all on function public.revoke_social_connection(uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_social_connection(uuid, uuid) to service_role;
