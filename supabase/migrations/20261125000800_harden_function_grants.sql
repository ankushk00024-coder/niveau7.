-- Niveau 7 · 0008 · function privileges (Supabase security advisor 0028/0029)
-- Postgres grants EXECUTE on new functions to PUBLIC, so revoking from anon alone is not enough.
-- Every SECURITY DEFINER function below also checks the caller internally; these grants are defence in depth.

-- 1) trigger + job functions: never callable through the API
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.purge_deleted_accounts() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.guard_certificate_update() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

-- 2) signed-in only (RLS helpers evaluated inside policies, and user actions)
revoke execute on function public.app_role(), public.is_staff(), public.is_editor(), public.is_admin(), public.is_examiner(),
  public.in_squad(uuid), public.owns_org(uuid), public.accept_invite(text, jsonb), public.request_account_deletion(),
  public.org_clients(uuid), public.admin_set_role(uuid, public.user_role), public.infra_report() from public, anon;
grant execute on function public.app_role(), public.is_staff(), public.is_editor(), public.is_admin(), public.is_examiner(),
  public.in_squad(uuid), public.owns_org(uuid), public.accept_invite(text, jsonb), public.request_account_deletion(),
  public.org_clients(uuid), public.admin_set_role(uuid, public.user_role), public.infra_report() to authenticated;

-- 3) intentionally public: invite branding preview (needs the secret token) and aggregate theme counts (no notes)
revoke execute on function public.get_invite(text), public.theme_weights(numeric) from public;
grant execute on function public.get_invite(text), public.theme_weights(numeric) to anon, authenticated;

-- new functions in public start closed
alter default privileges in schema public revoke execute on functions from public;
