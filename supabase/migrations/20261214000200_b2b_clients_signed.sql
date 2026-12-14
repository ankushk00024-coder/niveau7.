-- Clients: no stats key needed. The main Parlé 7 server signs each stats request (ECDSA P-256 key pair generated once on the
-- server and kept in Vault as `p7_stats_signer`); every client platform (same code) checks the signature with the public key
-- served by www.parle7.com. The stats link defaults to <admin link's site>/api/platform/stats.

create or replace function public.stats_signer_get() returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'p7_stats_signer'
$$;

create or replace function public.stats_signer_set(v text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from vault.secrets where name = 'p7_stats_signer') then
    perform vault.create_secret(v, 'p7_stats_signer', 'Signs stats requests to client platforms (ECDSA P-256, JWK)');
  end if;
  return (select decrypted_secret from vault.decrypted_secrets where name = 'p7_stats_signer');
end $$;

revoke execute on function public.stats_signer_get(), public.stats_signer_set(text) from public, anon, authenticated;
grant execute on function public.stats_signer_get(), public.stats_signer_set(text) to service_role;

/** Where to fetch: the saved stats link, else the admin link's site + /api/platform/stats. Key only when one was saved. */
create or replace function public.b2b_client_targets(p_id uuid default null) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id,
           'stats_url', coalesce(c.stats_url, substring(c.admin_url from '^(https://[^/?#]+)') || '/api/platform/stats'),
           'stats_key', k.stats_key)), '[]'::jsonb)
    from public.b2b_clients c left join private.b2b_client_keys k on k.client_id = c.id
   where (case when p_id is null then c.status = 'active' else c.id = p_id end)
$$;
revoke execute on function public.b2b_client_targets(uuid) from public, anon, authenticated;
grant execute on function public.b2b_client_targets(uuid) to service_role;

create or replace function public.admin_client_can_refresh(p_id uuid) returns boolean
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('analytics.view');
  perform private.admin_rate('clients.refresh', 30);
  return exists (select 1 from public.b2b_clients where id = p_id);
end $$;
