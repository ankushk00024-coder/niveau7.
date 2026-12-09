-- Sign-in codes sent by our own server (Brevo, hello@parle7.com) instead of Supabase's default mailer.
-- One row per send; only sha256 hashes of the e-mail and IP are kept. Service role only.
create table if not exists private.sign_in_code_sends (
  id bigint generated always as identity primary key,
  email_hash text not null,
  ip_hash text not null,
  sent_at timestamptz not null default now()
);
create index if not exists sign_in_code_sends_email on private.sign_in_code_sends (email_hash, sent_at desc);
create index if not exists sign_in_code_sends_ip on private.sign_in_code_sends (ip_hash, sent_at desc);

-- Takes one send if allowed: per e-mail 1 per 45 s and 6 per hour; per IP 25 per hour. Returns 'ok' or 'rate_limited'.
create or replace function public.sign_in_code_take(p_email_hash text, p_ip_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_last timestamptz;
  v_hour_email int;
  v_hour_ip int;
begin
  if p_email_hash is null or length(p_email_hash) <> 64 or p_ip_hash is null or length(p_ip_hash) <> 64 then
    raise exception 'bad_input';
  end if;
  perform pg_advisory_xact_lock(hashtext('sign_in_code:' || p_email_hash));
  select max(sent_at), count(*) filter (where sent_at > now() - interval '1 hour')
    into v_last, v_hour_email
    from private.sign_in_code_sends where email_hash = p_email_hash and sent_at > now() - interval '1 hour';
  select count(*) into v_hour_ip from private.sign_in_code_sends where ip_hash = p_ip_hash and sent_at > now() - interval '1 hour';
  if (v_last is not null and v_last > now() - interval '45 seconds') or v_hour_email >= 6 or v_hour_ip >= 25 then
    return 'rate_limited';
  end if;
  insert into private.sign_in_code_sends (email_hash, ip_hash) values (p_email_hash, p_ip_hash);
  delete from private.sign_in_code_sends where sent_at < now() - interval '2 days';
  return 'ok';
end;
$$;

revoke all on function public.sign_in_code_take(text, text) from public, anon, authenticated;
grant execute on function public.sign_in_code_take(text, text) to service_role;
