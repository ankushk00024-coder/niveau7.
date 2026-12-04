-- /admin/product report + Pro filter. Needs one super admin and one learner. Rolled back by the final exception.
do $$
declare a uuid; l uuid; r jsonb; ok boolean;
begin
  select id into a from public.profiles where role = 'super_admin' limit 1;
  select id into l from public.profiles where role = 'learner' order by created_at limit 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  r := public.admin_product('America/Toronto');
  assert r ? 'plans' and r ? 'vocab' and r ? 'pdfs' and r ? 'mocks' and r ? 'free_use' and r ? 'subs' and r ? 'ai_today', 'report shape';
  assert (public.admin_users(null, 'pro', null, null, 5, 0) ? 'rows'), 'pro filter works';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', l, 'role', 'authenticated')::text, true);
  begin perform public.admin_product('UTC'); ok := false; exception when others then ok := sqlerrm = 'forbidden'; end;
  assert ok, 'learners are refused';
  raise exception 'ADMIN PRODUCT TESTS OK';
end $$;
