-- Courses sold by the month (Jatin, 29 Dec): a bundle has a length in months, not a number of sessions. The price is earned in equal monthly
-- parts from the course's first session on; the teacher plans as many sessions as the course needs; months that haven't started go back to a
-- learner who stops. A month is a row of instructor_sessions with "month" set and no call of its own, so holding, the 48 hours, problems,
-- bank disputes and payouts by hand work exactly as they do for a session. Session packs go up to 500 sessions (was 100).

alter table public.instructor_orders add column if not exists monthly boolean not null default false;
comment on column public.instructor_orders.monthly is 'A course over months: "sessions" is its number of months';
alter table public.instructor_orders drop constraint instructor_orders_sessions_check,
  add constraint instructor_orders_sessions_check check (sessions between 1 and 500 and (not monthly or sessions <= 24));
alter table public.instructor_sessions add column if not exists month int check (month between 1 and 24),
  drop constraint instructor_sessions_minutes_check, drop constraint instructor_sessions_link,
  add constraint instructor_sessions_minutes_check check (minutes between 15 and 240 or month is not null),
  add constraint instructor_sessions_link check (meet_url is not null or demo or month is not null),
  add constraint instructor_sessions_month check (month is null or order_id is not null);
create unique index if not exists instructor_sessions_one_month on public.instructor_sessions (order_id, month) where month is not null;

/** Opens every month of a course that starts within 24 hours (the notice for a free cancellation). The first starts with the first session
 *  planned. While a month is reported or in a bank dispute, the next ones wait. */
create or replace function private.instr_months_open(p_order uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.instructor_orders; n int; first timestamptz; last_ text; s timestamptz; e timestamptz; l record;
begin
  select * into o from public.instructor_orders where id = p_order and monthly and status = 'active' for update;
  if o.id is null then return; end if;
  loop
    select count(*), min(x.starts_at), (array_agg(x.pay_status order by x.month desc))[1] into n, first, last_ from public.instructor_sessions x where x.order_id = o.id and x.month is not null;
    exit when n >= o.sessions or last_ = 'disputed';
    if n = 0 then select min(x.starts_at) into first from public.instructor_sessions x where x.order_id = o.id and x.month is null and x.status <> 'cancelled'; end if;
    s := ((first at time zone 'UTC') + make_interval(months => n)) at time zone 'UTC';
    e := ((first at time zone 'UTC') + make_interval(months => n + 1)) at time zone 'UTC';
    exit when s is null or s > now() + interval '24 hours';
    select * into l from private.instr_left(o);
    insert into public.instructor_sessions (thread_id, title, starts_at, minutes, status, order_id, month, price_cents, commission_pct, pay_status, paid_at)
    values (o.thread_id, case when length(btrim(o.title)) < 2 then 'Course' else o.title end, s, (extract(epoch from e - s) / 60)::int, 'done', o.id, n + 1,
      case when l.sessions = 1 then l.cents else round(l.cents::numeric / l.sessions)::int end, o.commission_pct, 'held', o.paid_at);
  end loop;
end $$;
revoke all on function private.instr_months_open(uuid) from public, anon, authenticated;

create or replace function private.instr_order(o public.instructor_orders) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'title', o.title, 'price_cents', o.price_cents, 'commission_pct', o.commission_pct, 'minutes', o.minutes, 'sessions', o.sessions, 'left', l.sessions,
    'status', o.status, 'refund_cents', o.refund_cents, 'refundable_cents', l.cents, 'paid_at', o.paid_at)
    || case when o.monthly then jsonb_build_object('months', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'n', s.month, 'starts_at', s.starts_at, 'ends_at', s.starts_at + make_interval(mins => s.minutes),
         'status', s.pay_status) order by s.month) from public.instructor_sessions s where s.order_id = o.id and s.month is not null), '[]')) else '{}' end
    from private.instr_left(o) l $$;

-- the money lists say which month
create or replace function private.instr_rows(p_instructor uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with t as (select t.id, t.instructor_id, i.name as instructor, coalesce(private.lb_name(p.display_name), 'Learner') as learner
               from public.instructor_threads t join public.instructors i on i.id = t.instructor_id join public.profiles p on p.id = t.learner_id where p_instructor is null or t.instructor_id = p_instructor),
  r as (
    select s.id::text id, t.instructor_id, t.instructor, t.learner, s.title, s.starts_at, s.minutes, null::int unscheduled, private.instr_session(s, 'instructor')->'pay' pay, s.month, o.sessions as months
      from t join public.instructor_sessions s on s.thread_id = t.id left join public.instructor_orders o on o.id = s.order_id and o.monthly where s.pay_status is not null
    union all select 'left:' || o.id, t.instructor_id, t.instructor, t.learner, o.title, o.paid_at, 0, l.sessions, jsonb_build_object('price_cents', l.cents, 'commission_pct', o.commission_pct, 'status', 'held', 'paid_at', o.paid_at), null, case when o.monthly then o.sessions end
      from t join public.instructor_orders o on o.thread_id = t.id cross join lateral private.instr_left(o) l where l.cents > 0
    union all select 'back:' || o.id, t.instructor_id, t.instructor, t.learner, o.title, o.paid_at, 0, null, jsonb_build_object('price_cents', o.refund_cents, 'commission_pct', o.commission_pct, 'status', 'refunded', 'refund_cents', o.refund_cents), null, null
      from t join public.instructor_orders o on o.thread_id = t.id where o.refund_cents > 0
    union all select e.id::text, e.instructor_id, i.name, 'Deleted account', e.title, e.starts_at, e.minutes, null, jsonb_build_object('price_cents', e.price_cents, 'commission_pct', e.commission_pct, 'status', e.pay_status, 'paid_at', e.paid_at, 'released_at', e.released_at), null, null
      from public.instructor_earned e join public.instructors i on i.id = e.instructor_id where p_instructor is null or e.instructor_id = p_instructor)
  select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(r)) order by r.starts_at desc), '[]') from r $$;

-- the rest changes a line or two in functions that stay as they are; every line must be found, or nothing is applied
do $$
declare
  c record; d text; hits int;
begin
  for c in select * from (values
    -- months aren't calls: never in a list or a count of sessions
    ('private.instr_thread_more(uuid,text)', 's.thread_id = p_thread)', 's.thread_id = p_thread and s.month is null)', 1),
    ('private.instr_admin_row(public.instructors)', 't.instructor_id = i.id and s.status <> ''cancelled''', 't.instructor_id = i.id and s.month is null and s.status <> ''cancelled''', 1),
    ('public.admin_instructors()', 'instructor_sessions where status <> ''cancelled''', 'instructor_sessions where month is null and status <> ''cancelled''', 1),
    ('public.admin_instructor(uuid)', 's.thread_id = t.id and s.status <> ''cancelled''', 's.thread_id = t.id and s.month is null and s.status <> ''cancelled''', 1),
    ('public.admin_instructor(uuid)', 'where t.instructor_id = i.id), ''[]''::jsonb),
    ''review_list''', 'where t.instructor_id = i.id and s.month is null), ''[]''::jsonb),
    ''review_list''', 1),
    ('public.instructor_portal(text)', 't.instructor_id = i.id and (s.status = ''done''', 't.instructor_id = i.id and s.month is null and (s.status = ''done''', 1),
    -- a month can be reported while it runs; a first session the teacher takes back before it starts closes the month it had opened
    ('private.instr_act(uuid,text,text,text)', 's.pay_status = ''held'' and past then
    update public.instructor_sessions set pay_status = ''disputed''', 's.pay_status = ''held'' and (past or (s.month is not null and s.starts_at <= now())) then
    update public.instructor_sessions set pay_status = ''disputed''', 1),
    ('private.instr_act(uuid,text,text,text)', 'elsif s.status = ''scheduled'' and p_action = ''cancel'' and not past then update public.instructor_sessions set status = ''cancelled'' where id = s.id;',
      'elsif s.status = ''scheduled'' and p_action = ''cancel'' and not past then
      update public.instructor_sessions set status = ''cancelled'' where id = s.id;
      if p_by = ''instructor'' and s.order_id is not null then delete from public.instructor_sessions where order_id = s.order_id and month = 1 and starts_at > now() and pay_status = ''held''; end if;', 1),
    -- stopping: the months that have started by now are not given back
    ('public.learner_order_stop(uuid)', 'select * into l from private.instr_left(o);', 'perform private.instr_months_open(o.id);
  select * into l from private.instr_left(o);', 1),
    ('public.learner_thread(uuid,bigint)', 'select * into i from public.instructors where id = t.instructor_id;', 'perform private.instr_months_open(o.id) from public.instructor_orders o where o.thread_id = t.id and o.monthly and o.status = ''active'';
  select * into i from public.instructors where id = t.instructor_id;', 1),
    -- buying
    ('public.instructor_pay_start(text,uuid,jsonb)', '''sessions'', greatest(1, coalesce((v->>''sessions'')::int, 1)),',
      '''sessions'', case when v->>''months'' is not null then least(24, greatest(1, (v->>''months'')::int)) else least(500, greatest(1, coalesce((v->>''sessions'')::int, 1))) end, ''monthly'', v->>''months'' is not null,', 1),
    ('public.instructor_pay_done(uuid,text,text,int,text,boolean)', 'commission_pct, minutes, sessions)', 'commission_pct, minutes, sessions, monthly)', 1),
    ('public.instructor_pay_done(uuid,text,text,int,text,boolean)', '(pay.data->>''sessions'')::int) returning', '(pay.data->>''sessions'')::int, coalesce((pay.data->>''monthly'')::boolean, false)) returning', 1),
    -- the learner's account is deleted: a month that has started belongs to the teacher
    ('private.instr_thread_gone()', 'if s.pay_status = ''held'' and not private.instr_over(s.starts_at, s.minutes) then', 'if s.pay_status = ''held'' and (case when s.month is not null then s.starts_at > now() else not private.instr_over(s.starts_at, s.minutes) end) then', 1),
    -- planning: a course takes as many sessions as it needs, without a price of their own
    ('public.instructor_portal_act(text,uuid,jsonb)', '>= 10 then raise exception ''rate_limited''', '>= (case when p->>''order_id'' is null then 10 else 60 end) then raise exception ''rate_limited''', 1),
    ('public.instructor_portal_act(text,uuid,jsonb)', '      select * into l from private.instr_left(o);
      if l.sessions <= 0 then raise exception ''bad_state'' using errcode = ''22023''; end if;
      price := case when l.sessions = 1 then l.cents else round(l.cents::numeric / l.sessions)::int end;
      insert into public.instructor_sessions (thread_id, title, starts_at, minutes, meet_url, order_id, price_cents, commission_pct, pay_status, paid_at)
      values (t.id, title, starts, mins, meet, o.id, price, o.commission_pct, ''held'', o.paid_at) returning id into sid;
', '      if o.monthly then
        if o.status <> ''active'' and not exists (select 1 from public.instructor_sessions s where s.order_id = o.id and s.month is not null and s.pay_status <> ''refunded'' and not private.instr_over(s.starts_at, s.minutes)) then
          raise exception ''bad_state'' using errcode = ''22023'';
        end if;
        insert into public.instructor_sessions (thread_id, title, starts_at, minutes, meet_url, order_id) values (t.id, title, starts, mins, meet, o.id) returning id into sid;
        perform private.instr_months_open(o.id);
      else
      select * into l from private.instr_left(o);
      if l.sessions <= 0 then raise exception ''bad_state'' using errcode = ''22023''; end if;
      price := case when l.sessions = 1 then l.cents else round(l.cents::numeric / l.sessions)::int end;
      insert into public.instructor_sessions (thread_id, title, starts_at, minutes, meet_url, order_id, price_cents, commission_pct, pay_status, paid_at)
      values (t.id, title, starts, mins, meet, o.id, price, o.commission_pct, ''held'', o.paid_at) returning id into sid;
      end if;
', 1),
    ('public.teacher_sweep()', 'delete from public.instructor_attempts where at <', 'perform private.instr_months_open(o.id) from public.instructor_orders o where o.monthly and o.status = ''active'';
  delete from public.instructor_attempts where at <', 1)
  ) v(f, a, b, want) loop
    d := pg_get_functiondef(c.f::regprocedure);
    hits := (length(d) - length(replace(d, c.a, ''))) / length(c.a);
    if hits <> c.want then raise exception 'unexpected definition of % (% hits): %', c.f, hits, c.a; end if;
    execute replace(d, c.a, c.b);
  end loop;
end $$;
