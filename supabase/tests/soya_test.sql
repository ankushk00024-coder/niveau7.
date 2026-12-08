-- Soya AI: storage, regenerate and isolation between learners. Runs on any project with two learners; rolled back.
-- Ends with "SOYA TESTS OK" raised as an exception (that is what rolls it back).
do $$
declare a uuid; b uuid; r jsonb; cid uuid; n int := 0; cnt int; ok boolean;
begin
  select id into a from public.profiles where role = 'learner' order by created_at limit 1;
  select id into b from public.profiles where role = 'learner' and id <> a order by created_at limit 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  r := public.soya_prepare(null, 'Bonjour Soya', false);
  cid := (r->>'conversation_id')::uuid;
  assert jsonb_array_length(r->'history') = 1 and r->'history'->0->>'role' = 'user', 'question stored and returned'; n := n + 1;
  perform public.soya_reply(cid, 'Bonjour !');
  r := public.soya_prepare(cid, 'Et ensuite ?', false);
  assert jsonb_array_length(r->'history') = 3, 'history grows in order'; n := n + 1;
  perform public.soya_reply(cid, 'Réponse');
  r := public.soya_prepare(cid, null, true);
  assert r->'history'->-1->>'role' = 'user' and jsonb_array_length(r->'history') = 3, 'regenerate drops the last answer'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  begin perform public.soya_prepare(cid, 'hack', false); ok := false; exception when others then ok := sqlerrm = 'not_found'; end;
  assert ok, 'other learner cannot post into A''s conversation'; n := n + 1;
  begin perform public.soya_reply(cid, 'hack'); ok := false; exception when others then ok := sqlerrm = 'not_found'; end;
  assert ok, 'other learner cannot add answers'; n := n + 1;
  execute 'set local role authenticated';
  select count(*) into cnt from public.soya_messages where conversation_id = cid;
  assert cnt = 0, 'RLS: B sees none of A''s messages'; n := n + 1;
  select count(*) into cnt from public.soya_conversations where id = cid;
  assert cnt = 0, 'RLS: B sees none of A''s conversations'; n := n + 1;
  delete from public.soya_conversations where id = cid; get diagnostics cnt = row_count;
  assert cnt = 0, 'RLS: B cannot delete A''s conversation'; n := n + 1;
  begin insert into public.soya_messages (conversation_id, user_id, role, content) values (cid, b, 'assistant', 'x'); ok := false; exception when others then ok := true; end;
  assert ok, 'no direct inserts into messages'; n := n + 1;
  execute 'reset role';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into cnt from public.soya_messages where conversation_id = cid;
  assert cnt = 3, 'A reads own messages'; n := n + 1;
  delete from public.soya_conversations where id = cid; get diagnostics cnt = row_count;
  assert cnt = 1, 'A deletes own conversation (messages cascade)'; n := n + 1;
  execute 'reset role';
  execute 'set local role anon';
  begin select count(*) into cnt from public.soya_messages; ok := cnt = 0; exception when others then ok := true; end;
  assert ok, 'anon reads nothing'; n := n + 1;
  execute 'reset role';
  raise exception 'SOYA TESTS OK (% checks)', n;
end $$;
