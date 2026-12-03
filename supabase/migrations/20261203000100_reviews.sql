-- Parlé 7 · Learner reviews (rating out of 5 + suggestions) and "French from zero" progress for the admin panel.
-- A learner is asked once they have used the app on 3 different days (their own time zone): a pop-up in the app and one
-- e-mail. Reviews are read by staff only, with who wrote them. Learners write only through the functions below.

-- 1. how the learner started (landing / onboarding choice), so the admin panel can follow "starting from zero" learners
alter table public.profiles add column if not exists start_mode text check (start_mode in ('zero', 'some'));

create or replace function public.learner_start_mode_set(p_mode text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_mode not in ('zero', 'some') then raise exception 'validation' using errcode = '22023'; end if;
  update public.profiles set start_mode = p_mode where id = auth.uid();
end $$;

-- 2. reviews: one per learner (they can change it later)
create table public.app_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 2000),
  source text not null default 'popup' check (source in ('popup', 'email', 'profile')),
  platform text check (platform is null or platform ~ '^[a-z_]{2,20}$'),
  locale text check (locale is null or locale in ('en', 'fr')),
  active_days int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index app_reviews_created on public.app_reviews (created_at desc);
create index app_reviews_rating on public.app_reviews (rating, created_at desc);
alter table public.app_reviews enable row level security;
create policy "app_reviews: own or staff read" on public.app_reviews for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete, truncate on public.app_reviews from anon, authenticated;

-- 3. when to ask: pop-up closes (asked again after 7 days, never after 2 closes) and the one e-mail
create table public.review_prompts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  dismissed_count int not null default 0,
  last_dismissed_at timestamptz,
  emailed_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.review_prompts enable row level security;
create policy "review_prompts: own or staff read" on public.review_prompts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete, truncate on public.review_prompts from anon, authenticated;

/** Different days (learner's time zone) with any sign of use: app opened, learning time or a finished practice. */
create or replace function private.active_days(uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  with tz as (select private.tz_of(uid) as z)
  select count(distinct d)::int from (
    select (o.opened_at at time zone (select z from tz))::date as d from public.app_opens o where o.user_id = uid
    union all select ls.day from public.learning_sessions ls where ls.user_id = uid and ls.active_seconds > 0
    union all select (pr.created_at at time zone (select z from tz))::date from public.practice_results pr where pr.user_id = uid
  ) x
$$;

create or replace function private.review_eligible(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.active_days(uid) >= 3 or coalesce((select s.current >= 3 from public.streaks s where s.user_id = uid), false)
$$;

/** What the app needs to decide on the pop-up. */
create or replace function public.review_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r public.app_reviews%rowtype; p public.review_prompts%rowtype; days int; elig boolean;
begin
  if uid is null then return jsonb_build_object('eligible', false, 'show', false); end if;
  select * into r from public.app_reviews where user_id = uid;
  select * into p from public.review_prompts where user_id = uid;
  days := private.active_days(uid);
  elig := private.review_eligible(uid);
  return jsonb_build_object(
    'eligible', elig,
    'active_days', days,
    'reviewed', r.id is not null,
    'rating', r.rating,
    'comment', r.comment,
    'dismissed', coalesce(p.dismissed_count, 0),
    'show', elig and r.id is null and not private.account_blocked(uid)
            and coalesce(p.dismissed_count, 0) < 2
            and (p.last_dismissed_at is null or p.last_dismissed_at < now() - interval '7 days'));
end $$;

/** Send or change the learner's review. Staff are told in the admin notifications. */
create or replace function public.review_submit(p_rating int, p_comment text, p_source text, p_platform text, p_locale text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); prev public.app_reviews%rowtype; c text := nullif(btrim(coalesce(p_comment, '')), ''); nm text;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'validation' using errcode = '22023'; end if;
  if c is not null and char_length(c) > 2000 then raise exception 'validation' using errcode = '22023'; end if;
  select * into prev from public.app_reviews where user_id = uid;
  if prev.id is not null and prev.updated_at > now() - interval '30 seconds' then raise exception 'rate_limited' using errcode = '54000'; end if;
  insert into public.app_reviews (user_id, rating, comment, source, platform, locale, active_days)
  values (uid, p_rating, c,
          case when p_source in ('popup', 'email', 'profile') then p_source else 'popup' end,
          case when p_platform ~ '^[a-z_]{2,20}$' then p_platform end,
          case when p_locale in ('en', 'fr') then p_locale end,
          private.active_days(uid))
  on conflict (user_id) do update set rating = excluded.rating, comment = excluded.comment, source = excluded.source,
    platform = excluded.platform, locale = excluded.locale, active_days = excluded.active_days, updated_at = now();
  select coalesce(nullif(p.display_name, ''), private.user_email(uid)) into nm from public.profiles p where p.id = uid;
  perform private.admin_notify('review', uid, 'New review: ' || p_rating || '/5', left(coalesce(nm, 'Learner') || coalesce(' — ' || c, ''), 300),
                               jsonb_build_object('rating', p_rating, 'updated', prev.id is not null), 'review:' || uid || ':' || extract(epoch from now())::bigint);
  return jsonb_build_object('ok', true, 'rating', p_rating);
end $$;

create or replace function public.review_dismiss() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.review_prompts (user_id, dismissed_count, last_dismissed_at) values (auth.uid(), 1, now())
  on conflict (user_id) do update set dismissed_count = public.review_prompts.dismissed_count + 1, last_dismissed_at = now(), updated_at = now();
end $$;

/** Server job (secret key only): learners who reached 3 days, haven't reviewed and haven't had the e-mail; 10:00–19:59 their time. */
create or replace function public.review_emails_claim(p_limit int default 200) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare res jsonb;
begin
  with cand as (
    select p.id as user_id, p.display_name, p.ui_locale, au.email
      from public.profiles p
      join auth.users au on au.id = p.id
      left join public.review_prompts rp on rp.user_id = p.id
      left join public.reminder_prefs pref on pref.user_id = p.id
     where au.email is not null
       and p.role::text = 'learner'
       and rp.emailed_at is null
       and coalesce(pref.email, true)
       and not exists (select 1 from public.app_reviews r where r.user_id = p.id)
       and not private.account_blocked(p.id)
       and (now() at time zone private.tz_of(p.id))::time between '10:00' and '19:59'
       and private.review_eligible(p.id)
     limit greatest(1, least(coalesce(p_limit, 200), 1000))
  ), mark as (
    insert into public.review_prompts (user_id, emailed_at) select user_id, now() from cand
    on conflict (user_id) do update set emailed_at = now(), updated_at = now()
    where public.review_prompts.emailed_at is null
    returning user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', c.user_id, 'email', c.email, 'name', c.display_name, 'locale', c.ui_locale)), '[]'::jsonb)
    into res from cand c join mark m on m.user_id = c.user_id;
  return res;
end $$;

-- 4. admin notifications learn a new kind ("review")
alter table public.admin_notifications drop constraint if exists admin_notifications_kind_check;
alter table public.admin_notifications add constraint admin_notifications_kind_check
  check (kind in ('registration','purchase','cancellation','payment_failed','suspension','premium_grant','unusual_activity','review'));
alter table public.admin_notification_prefs alter column kinds set default
  array['registration','purchase','cancellation','payment_failed','suspension','premium_grant','unusual_activity','review'];
update public.admin_notification_prefs set kinds = kinds || array['review'] where not ('review' = any (kinds));

create or replace function public.admin_notifications_list(p_limit int) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); ks text[];
begin
  perform private.admin_require('notifications.view');
  select kinds into ks from public.admin_notification_prefs where admin_id = uid;
  ks := coalesce(ks, array['registration','purchase','cancellation','payment_failed','suspension','premium_grant','unusual_activity','review']);
  return jsonb_build_object(
    'kinds', to_jsonb(ks),
    'unread', (select count(*) from public.admin_notifications n where n.kind = any (ks)
                 and not exists (select 1 from public.admin_notification_reads r where r.admin_id = uid and r.notification_id = n.id)),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'user_id', n.user_id, 'title', n.title, 'body', n.body, 'data', n.data,
                 'created_at', n.created_at, 'read', exists (select 1 from public.admin_notification_reads r where r.admin_id = uid and r.notification_id = n.id)) order by n.created_at desc)
               from (select * from public.admin_notifications where kind = any (ks) order by created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) n), '[]'::jsonb));
end $$;

create or replace function public.admin_notification_prefs_set(p_kinds text[]) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('notifications.view');
  insert into public.admin_notification_prefs (admin_id, kinds, updated_at)
  values (auth.uid(), array(select k from unnest(coalesce(p_kinds, '{}')) k where k in ('registration','purchase','cancellation','payment_failed','suspension','premium_grant','unusual_activity','review')), now())
  on conflict (admin_id) do update set kinds = excluded.kinds, updated_at = now();
end $$;

-- 5. admin reads
/** Reviews with who wrote them. Filter by stars (null = all), newest first. */
create or replace function public.admin_reviews(p_rating int, p_limit int, p_offset int) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare lim int := least(greatest(coalesce(p_limit, 25), 1), 200); off int := greatest(coalesce(p_offset, 0), 0);
begin
  perform private.admin_require('users.view');
  return jsonb_build_object(
    'stats', (select jsonb_build_object(
                'count', count(*), 'avg', round(avg(rating)::numeric, 2),
                'with_comment', count(*) filter (where comment is not null),
                'last_7d', count(*) filter (where created_at > now() - interval '7 days'),
                'dist', jsonb_build_array(count(*) filter (where rating = 1), count(*) filter (where rating = 2), count(*) filter (where rating = 3),
                                          count(*) filter (where rating = 4), count(*) filter (where rating = 5)),
                'asked', (select count(*) from public.review_prompts),
                'emailed', (select count(*) from public.review_prompts where emailed_at is not null))
              from public.app_reviews),
    'total', (select count(*) from public.app_reviews where p_rating is null or rating = p_rating),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
               'id', r.id, 'user_id', r.user_id, 'name', p.display_name, 'email', private.user_email(r.user_id),
               'rating', r.rating, 'comment', r.comment, 'source', r.source, 'platform', r.platform, 'locale', r.locale,
               'active_days', r.active_days, 'streak', (select s.current from public.streaks s where s.user_id = r.user_id),
               'start_mode', p.start_mode, 'created_at', r.created_at, 'updated_at', r.updated_at) order by r.updated_at desc)
             from (select * from public.app_reviews where p_rating is null or rating = p_rating order by updated_at desc limit lim offset off) r
             join public.profiles p on p.id = r.user_id), '[]'::jsonb));
end $$;

/** "French from zero": learners who chose to start from zero or took any course lesson, with their progress. */
create or replace function public.admin_beginners(p_filter text, p_search text, p_limit int, p_offset int) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare lim int := least(greatest(coalesce(p_limit, 25), 1), 200); off int := greatest(coalesce(p_offset, 0), 0);
        f text := coalesce(nullif(p_filter, ''), 'all'); q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform private.admin_require('users.view');
  if f not in ('all', 'zero', 'in_progress', 'completed', 'not_started', 'inactive') then raise exception 'validation' using errcode = '22023'; end if;
  return (
    with b as (
      select pr.user_id, split_part(pr.ref, ':', 2) as lesson, pr.correct, pr.total, pr.created_at
        from public.practice_results pr
       where pr.module = 'basics' and split_part(pr.ref, ':', 2) ~ '^(u[1-9]l[1-9]|final)$'
    ), agg as (
      select user_id,
             array_agg(distinct lesson) filter (where lesson <> 'final') as lessons,
             count(distinct lesson) filter (where lesson <> 'final') as done,
             bool_or(lesson = 'final' and total > 0 and correct::numeric / total >= 0.8) as passed,
             max(case when lesson = 'final' and total > 0 then round(correct::numeric / total, 2) end) as final_score,
             round(avg(case when lesson <> 'final' and total > 0 then correct::numeric / total end), 2) as accuracy,
             count(*) as attempts, min(created_at) as first_at, max(created_at) as last_at
        from b group by user_id
    ), people as (
      select p.id as user_id, p.display_name, p.start_mode, p.created_at as joined, private.user_email(p.id) as email,
             coalesce(a.done, 0) as done, a.lessons, coalesce(a.passed, false) as passed, a.final_score, a.accuracy, coalesce(a.attempts, 0) as attempts,
             a.first_at, a.last_at, (select s.current from public.streaks s where s.user_id = p.id) as streak
        from public.profiles p left join agg a on a.user_id = p.id
       where p.role::text = 'learner' and (p.start_mode = 'zero' or a.user_id is not null)
    ), filtered as (
      select * from people
       where (f = 'all'
          or (f = 'zero' and start_mode = 'zero')
          or (f = 'completed' and passed)
          or (f = 'in_progress' and done > 0 and not passed)
          or (f = 'not_started' and done = 0)
          or (f = 'inactive' and not passed and (last_at is null or last_at < now() - interval '7 days')))
         and (q is null or display_name ilike '%' || q || '%' or email ilike '%' || q || '%')
    )
    select jsonb_build_object(
      'stats', (select jsonb_build_object(
                  'learners', count(*), 'from_zero', count(*) filter (where start_mode = 'zero'),
                  'in_progress', count(*) filter (where done > 0 and not passed), 'completed', count(*) filter (where passed),
                  'not_started', count(*) filter (where done = 0), 'avg_done', round(avg(done)::numeric, 1),
                  'active_7d', count(*) filter (where last_at > now() - interval '7 days'),
                  'by_unit', (select jsonb_agg(c order by u) from (select u, count(*) filter (where pp.done >= u * 4) as c from people pp, generate_series(1, 7) u group by u) z))
                from people),
      'total', (select count(*) from filtered),
      'rows', coalesce((select jsonb_agg(to_jsonb(x) order by x.last_at desc nulls last, x.joined desc)
                        from (select * from filtered order by last_at desc nulls last, joined desc limit lim offset off) x), '[]'::jsonb))
  );
end $$;

-- 6. grants
revoke execute on function public.review_emails_claim(int) from public, anon, authenticated;
grant execute on function public.review_emails_claim(int) to service_role;
revoke execute on function public.review_state(), public.review_submit(int, text, text, text, text), public.review_dismiss(),
  public.learner_start_mode_set(text), public.admin_reviews(int, int, int), public.admin_beginners(text, text, int, int) from public, anon;
grant execute on function public.review_state(), public.review_submit(int, text, text, text, text), public.review_dismiss(),
  public.learner_start_mode_set(text), public.admin_reviews(int, int, int), public.admin_beginners(text, text, int, int) to authenticated;
revoke execute on function private.active_days(uuid), private.review_eligible(uuid) from public, anon, authenticated;
