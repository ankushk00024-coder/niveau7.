-- Parlé 7 · Admin Control Center hardening (advisor follow-up): pin search_path on helper functions and keep is_blocked()
-- for signed-in users only (it is only used inside RLS policies).
alter function private.role_perms(text) set search_path = '';
alter function private.role_rank(text) set search_path = '';
alter function private.known_module(text) set search_path = '';
alter function private.audit_guard() set search_path = '';
revoke execute on function public.is_blocked() from public, anon;
grant execute on function public.is_blocked() to authenticated;
