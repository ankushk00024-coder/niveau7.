-- Admin → Clients: permissions, validation, the stats key never leaving the database, manual + automatic numbers,
-- one automatic snapshot per hour, history per day, errors kept, key dropped with the link, audit, support can't edit.
-- Runs in one transaction and always rolls back (raises at the end with the report). Last run 2026-12-14: ok=15 bad=0.
do $$
declare sa uuid; ln uuid; sup uuid; cid uuid; r jsonb; ok int := 0; bad int := 0; log text[] := '{}';
begin
  select id into sa from profiles where role = 'super_admin' limit 1;
  select id into ln from profiles where role = 'learner' limit 1;
  select id into sup from profiles where role = 'support' limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', ln, 'role', 'authenticated')::text, true);
  begin perform admin_clients_list(); bad := bad + 1; log := log || '1 learner list'; exception when others then ok := ok + 1; end;
  begin perform admin_client_save('{"name":"X","admin_url":"https://x.com"}'); bad := bad + 1; log := log || '2 learner save'; exception when others then ok := ok + 1; end;
  perform set_config('request.jwt.claims', json_build_object('sub', sa, 'role', 'authenticated')::text, true);
  begin perform admin_client_save('{"name":"Acme","admin_url":"http://x.com"}'); bad := bad + 1; log := log || '3 http allowed'; exception when others then if sqlerrm like '%bad_admin_url%' then ok := ok + 1; else bad := bad + 1; log := log || ('3 ' || sqlerrm); end if; end;
  begin perform admin_client_save('{"name":"A","admin_url":"https://x.com"}'); bad := bad + 1; log := log || '4 short name'; exception when others then ok := ok + 1; end;
  begin perform admin_client_save('{"name":"Acme","admin_url":"https://x.com","stats_url":"https://x.com/api/platform/stats","stats_key":"short"}'); bad := bad + 1; log := log || '5 short key'; exception when others then ok := ok + 1; end;
  cid := admin_client_save('{"name":"Acme Test","admin_url":"https://admin.acme.test","stats_url":"https://acme.test/api/platform/stats","stats_key":"0123456789abcdef0123"}');
  r := admin_clients_list();
  if (select count(*) from jsonb_array_elements(r) e where e->>'id' = cid::text and (e->>'has_key')::boolean) = 1 then ok := ok + 1; else bad := bad + 1; log := log || '6 has_key'; end if;
  if r::text not like '%0123456789abcdef0123%' then ok := ok + 1; else bad := bad + 1; log := log || '7 key leaked'; end if;
  if (b2b_client_targets(cid)->0->>'stats_key') = '0123456789abcdef0123' then ok := ok + 1; else bad := bad + 1; log := log || '8 targets'; end if;
  begin perform admin_client_manual_snapshot(cid, 10, 20, 5); bad := bad + 1; log := log || '9 paying>users'; exception when others then ok := ok + 1; end;
  perform admin_client_manual_snapshot(cid, 100, 20, 40, 'hand');
  perform b2b_client_record(cid, platform_stats(), null);
  perform b2b_client_record(cid, platform_stats(), null);
  if (select count(*) from b2b_client_snapshots where client_id = cid and source = 'auto') = 1 then ok := ok + 1; else bad := bad + 1; log := log || '10 one auto per hour'; end if;
  r := admin_client_detail(cid);
  if (r#>>'{client,latest,source}') = 'auto' and (r#>>'{client,latest,users}')::int = (platform_stats()#>>'{users,total}')::int then ok := ok + 1; else bad := bad + 1; log := log || '11 latest'; end if;
  if jsonb_array_length(r->'history') = 1 then ok := ok + 1; else bad := bad + 1; log := log || '12 history per day'; end if;
  perform b2b_client_record(cid, null, 'timeout');
  if (select last_error from b2b_clients where id = cid) = 'timeout' then ok := ok + 1; else bad := bad + 1; log := log || '13 error kept'; end if;
  perform admin_client_save(jsonb_build_object('id', cid, 'name', 'Acme Test', 'admin_url', 'https://admin.acme.test', 'stats_url', ''));
  if not exists (select 1 from private.b2b_client_keys where client_id = cid) then ok := ok + 1; else bad := bad + 1; log := log || '14 key dropped'; end if;
  if (select count(*) from admin_audit_logs where action like 'client.%' and created_at > now() - interval '1 minute') >= 3 then ok := ok + 1; else bad := bad + 1; log := log || '15 audit'; end if;
  if sup is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', sup, 'role', 'authenticated')::text, true);
    begin perform admin_client_save(jsonb_build_object('id', cid, 'name', 'Hack', 'admin_url', 'https://evil.test')); bad := bad + 1; log := log || '16 support edit'; exception when others then ok := ok + 1; end;
  end if;
  raise exception 'REPORT ok=% bad=% %', ok, bad, array_to_string(log, ' | ');
end $$;
