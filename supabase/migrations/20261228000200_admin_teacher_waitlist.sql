-- Who tapped "Notify me" for the French teachers: name, e-mail, plan, level and when. Staff only.
create or replace function public.admin_teacher_waitlist()
returns jsonb language plpgsql stable security definer set search_path to 'public', 'private', 'auth', 'pg_temp' as $$
begin
  perform private.admin_require('users.view');
  return coalesce((select jsonb_agg(jsonb_build_object(
      'user_id', p.id, 'name', coalesce(nullif(btrim(p.display_name), ''), u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'), 'email', u.email,
      'avatar', coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'), 'role', p.role, 'plan', private.plan_status(p.id), 'at', i.created_at,
      'level', l.level, 'level_measured', coalesce(l.measured, false)) order by i.created_at desc)
    from instructor_interest i join profiles p on p.id = i.user_id join auth.users u on u.id = p.id
    -- measured skills if there are any, else the starting guess from sign-up
    left join lateral (select round(coalesce(avg(e.nclc_mean) filter (where e.source is distinct from 'placement'), avg(e.nclc_mean))::numeric, 1) as level,
                              bool_or(e.source is distinct from 'placement') as measured from level_estimates e where e.user_id = p.id) l on true), '[]'::jsonb);
end $$;
revoke all on function public.admin_teacher_waitlist() from public, anon;
grant execute on function public.admin_teacher_waitlist() to authenticated;
