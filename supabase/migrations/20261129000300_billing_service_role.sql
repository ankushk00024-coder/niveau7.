-- Billing server functions: authorise by the Supabase service role (the server's secret API key) instead of a
-- separate shared secret. Only `service_role` may execute them; inside, the caller's JWT role is checked again.
-- `p_secret` stays in the signatures (ignored) so the functions keep their names and grants.

create or replace function private.billing_auth(p_secret text) returns void
language plpgsql security definer set search_path = private, pg_temp as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'billing_forbidden' using errcode = '42501';
  end if;
end $$;
revoke all on function private.billing_auth(text) from public, anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array['billing_customer_get(text,uuid,boolean)', 'billing_customer_put(text,uuid,text,boolean)', 'billing_checkout_begin(text,uuid,text,boolean)',
                           'billing_checkout_opened(text,uuid,text,text,timestamptz)', 'billing_checkout_failed(text,uuid)',
                           'billing_event_claim(text,text,text,text,boolean,text,bigint)', 'billing_event_finish(text,text,text,text)',
                           'billing_apply_subscription(text,jsonb)', 'billing_apply_invoice(text,jsonb)', 'billing_apply_checkout(text,jsonb)',
                           'billing_apply_refund(text,jsonb)', 'billing_apply_dispute(text,jsonb)', 'billing_reconcile_targets(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- the shared-secret hash is no longer used
delete from private.billing_config where true;
insert into private.billing_config (secret_hash) values ('\x00'::bytea);
comment on column private.billing_config.secret_hash is 'Unused since 20261129000300 (service-role authorisation).';
