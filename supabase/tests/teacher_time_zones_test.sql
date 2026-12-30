-- Teachers' time zones are real ones (run after all migrations; everything rolls back). Ends with "TIME ZONES OK (10 checks)".
begin;
do $$
declare v uuid; r text; j jsonb; u uuid;
begin
  insert into public.instructors (slug, name, timezone) values ('zz-zone-test', 'Zone Test', 'India') returning id, timezone into v, r;
  assert r = 'Asia/Kolkata', '1 India becomes the real zone';
  update public.instructors set timezone = 'Asia/Calcutta' where id = v returning timezone into r;
  assert r = 'Asia/Kolkata', '2 old name';
  update public.instructors set timezone = 'America/Vancouver' where id = v returning timezone into r;
  assert r = 'America/Vancouver', '3 real zone kept';
  begin update public.instructors set timezone = 'Canada' where id = v; assert false, '4 a word with several zones is refused';
  exception when invalid_parameter_value then assert sqlerrm = 'bad_timezone', '4 message'; end;
  begin update public.instructors set timezone = 'EST' where id = v; assert false, '5 short code refused';
  exception when invalid_parameter_value then null; end;
  update public.instructors set timezone = ' ' where id = v returning timezone into r;
  assert r is null, '6 empty is null';
  assert not exists (select 1 from public.instructors where timezone is not null and private.instr_zone(timezone) is distinct from timezone), '7 none left wrong';
  update public.instructors set timezone = 'India' where id = v;
  j := private.instr_public((select i from public.instructors i where id = v));
  assert j->>'timezone' = 'Asia/Kolkata', '8 on the card';
  select id into u from public.profiles limit 1;
  update public.profiles set timezone = 'Asia/Calcutta' where id = u;
  assert private.instr_learner(u)->>'timezone' = 'Asia/Kolkata' and not has_function_privilege('authenticated', 'private.instr_learner(uuid)', 'execute'), '9 learner, server only';
  assert pg_get_functiondef('public.learner_thread(uuid,bigint)'::regprocedure) ~ 'instr_months_open' and pg_get_functiondef('public.learner_thread(uuid,bigint)'::regprocedure) ~ '''timezone''', '10 course months still open';
  raise exception 'TIME ZONES OK (10 checks)';
end $$;
rollback;
