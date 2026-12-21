-- 2026-12-21 Instructor marketplace v1 (no payments yet): staff-added instructors, public applications with a review queue,
-- learner ↔ instructor chat that stays on Parlé 7, live sessions (Google Meet links only through the session tool), shared notes,
-- reviews, and a private instructor dashboard reached by a link that staff issue (key in the #fragment, sha256 stored here).
--
-- Keeping everything on Parlé 7 (anti off-platform): every message goes through private.contact_scan, which hides phone numbers,
-- e-mail addresses, links, social/messaging handles and payment apps ("•••"), and records the original in instructor_message_flags
-- (staff only) so admins see who tried. Meet links are accepted only as session cards (validated meet.google.com codes). Reviews
-- need a past session. Admins see conversation counts, sessions and flags, never ordinary message text.
--
-- Access: all tables RLS-on with no direct grants; learners use SECURITY DEFINER functions (auth.uid()), the instructor dashboard
-- uses service-role functions that take the key hash, staff use admin_* functions (users.view to see, users.manage to change).

-- 1. tables ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.instructors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  status text not null default 'draft' check (status in ('draft', 'live', 'paused', 'archived')),
  featured boolean not null default false,
  name text not null check (length(btrim(name)) between 2 and 80),
  headline text check (length(headline) <= 140),
  photo_path text check (photo_path is null or photo_path ~ '^photos/[A-Za-z0-9_./-]{1,120}$'),
  bio text check (length(bio) <= 4000),
  years_teaching int check (years_teaching between 0 and 60),
  learners_taught int check (learners_taught between 0 and 100000),
  languages text[] not null default '{}',
  specialties text[] not null default '{}',
  levels text[] not null default '{}',
  exams text[] not null default '{}',
  formats text[] not null default '{}',
  country text check (length(country) <= 60),
  city text check (length(city) <= 60),
  timezone text check (length(timezone) <= 60),
  teaching_style text check (length(teaching_style) <= 2000),
  availability text check (length(availability) <= 600),
  intro_video_url text check (intro_video_url is null or intro_video_url ~ '^https://(www\.)?(youtube\.com|youtu\.be|vimeo\.com|player\.vimeo\.com)/'),
  qualifications jsonb not null default '[]' check (jsonb_typeof(qualifications) = 'array'),
  results jsonb not null default '[]' check (jsonb_typeof(results) = 'array'),
  highlights text[] not null default '{}',
  -- private (staff only)
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (length(phone) <= 40),
  resume_path text check (resume_path is null or resume_path ~ '^resumes/[A-Za-z0-9_./-]{1,120}$'),
  internal_notes text check (length(internal_notes) <= 4000),
  application_id uuid,
  portal_token_hash text unique check (portal_token_hash is null or portal_token_hash ~ '^[0-9a-f]{64}$'),
  portal_sent_at timestamptz,
  portal_sent_to text,
  portal_opened_at timestamptz,
  portal_opens int not null default 0,
  notified_at timestamptz,
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.instructor_applications (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'submitted' check (status in ('submitted', 'in_review', 'needs_info', 'approved', 'declined')),
  name text not null check (length(btrim(name)) between 2 and 80),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  country text not null check (length(btrim(country)) between 2 and 60),
  website text check (website is null or (website ~ '^https://' and length(website) <= 300)),
  experience text not null check (length(btrim(experience)) between 20 and 3000),
  qualifications text not null check (length(btrim(qualifications)) between 10 and 2000),
  evidence_links text[] not null default '{}' check (cardinality(evidence_links) between 1 and 5),
  offer_type text not null check (offer_type in ('course', 'one_on_one', 'other')),
  offer_other text check (length(offer_other) <= 120),
  offer_title text not null check (length(btrim(offer_title)) between 3 and 120),
  offer_description text not null check (length(btrim(offer_description)) between 20 and 3000),
  locale text not null default 'en' check (locale in ('en', 'fr')),
  reviewer_id uuid,
  decision_reason text check (length(decision_reason) <= 1000),
  history jsonb not null default '[]',
  instructor_id uuid references public.instructors(id) on delete set null,
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists instructor_applications_status on public.instructor_applications (status, created_at desc);
create index if not exists instructor_applications_email on public.instructor_applications (lower(email));

create table if not exists public.instructor_threads (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  learner_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'closed')),
  learner_unread int not null default 0,
  instructor_unread int not null default 0,
  last_message_at timestamptz not null default now(),
  learner_notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (instructor_id, learner_id)
);
create index if not exists instructor_threads_learner on public.instructor_threads (learner_id, last_message_at desc);
create index if not exists instructor_threads_instructor on public.instructor_threads (instructor_id, last_message_at desc);

create table if not exists public.instructor_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.instructor_threads(id) on delete cascade,
  sender text not null check (sender in ('learner', 'instructor', 'system')),
  kind text not null default 'text' check (kind in ('text', 'session', 'note', 'system')),
  body text not null default '' check (length(body) <= 4000),
  data jsonb not null default '{}',
  flagged boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists instructor_messages_thread on public.instructor_messages (thread_id, id);

create table if not exists public.instructor_message_flags (
  message_id bigint primary key references public.instructor_messages(id) on delete cascade,
  thread_id uuid not null references public.instructor_threads(id) on delete cascade,
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  sender text not null,
  reasons text[] not null,
  excerpt text not null,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists instructor_message_flags_instr on public.instructor_message_flags (instructor_id, created_at desc);

create table if not exists public.instructor_sessions (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.instructor_threads(id) on delete cascade,
  title text not null check (length(btrim(title)) between 2 and 120),
  starts_at timestamptz not null,
  minutes int not null check (minutes between 15 and 240),
  meet_url text not null check (meet_url ~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$'),
  status text not null default 'scheduled' check (status in ('scheduled', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists instructor_sessions_thread on public.instructor_sessions (thread_id, starts_at);

create table if not exists public.instructor_notes (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.instructor_threads(id) on delete cascade,
  title text not null check (length(btrim(title)) between 2 and 120),
  body text not null check (length(btrim(body)) between 1 and 20000),
  created_at timestamptz not null default now()
);

create table if not exists public.instructor_reviews (
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  learner_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text check (length(body) <= 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (instructor_id, learner_id)
);

create table if not exists public.instructor_interest (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.instructors enable row level security;
alter table public.instructor_applications enable row level security;
alter table public.instructor_threads enable row level security;
alter table public.instructor_messages enable row level security;
alter table public.instructor_message_flags enable row level security;
alter table public.instructor_sessions enable row level security;
alter table public.instructor_notes enable row level security;
alter table public.instructor_reviews enable row level security;
alter table public.instructor_interest enable row level security;
revoke all on public.instructors, public.instructor_applications, public.instructor_threads, public.instructor_messages,
  public.instructor_message_flags, public.instructor_sessions, public.instructor_notes, public.instructor_reviews,
  public.instructor_interest from anon, authenticated;

-- 2. storage: public photos, private résumés (staff with users.manage upload; résumés read by staff via signed links) ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('instructor-media', 'instructor-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('instructor-files', 'instructor-files', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "instructor-media: staff write" on storage.objects;
create policy "instructor-media: staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'instructor-media' and (select public.admin_can('users.manage')) and (storage.foldername(name))[1] = 'photos');
drop policy if exists "instructor-media: staff delete" on storage.objects;
create policy "instructor-media: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'instructor-media' and (select public.admin_can('users.manage')));
drop policy if exists "instructor-files: staff read" on storage.objects;
create policy "instructor-files: staff read" on storage.objects for select to authenticated
  using (bucket_id = 'instructor-files' and (select public.admin_can('users.view')));
drop policy if exists "instructor-files: staff write" on storage.objects;
create policy "instructor-files: staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'instructor-files' and (select public.admin_can('users.manage')) and (storage.foldername(name))[1] = 'resumes');
drop policy if exists "instructor-files: staff delete" on storage.objects;
create policy "instructor-files: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'instructor-files' and (select public.admin_can('users.manage')));

-- 3. the contact guard (kept in step with apps/web/lib/instructors/guard.ts) ───────────────────────────────────────────────
create or replace function private.contact_scan(p_text text) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare t text := coalesce(p_text, ''); reasons text[] := '{}'; m text; n int;
begin
  -- e-mail addresses
  if t ~* '[A-Za-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[A-Za-z0-9.-]+\s*(\.|\(dot\)|\[dot\])\s*[A-Za-z]{2,}' then
    t := regexp_replace(t, '[A-Za-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[A-Za-z0-9.-]+\s*(\.|\(dot\)|\[dot\])\s*[A-Za-z]{2,}', '•••', 'gi');
    reasons := array_append(reasons, 'email');
  end if;
  -- links (parle7.com stays)
  if t ~* '(https?://|www\.)[^\s]+' or t ~* '\m[a-z0-9-]{2,}\.(com|ca|in|net|org|io|me|co|app|link|ly|gg|fr|be|ch|us|uk|info|biz|xyz|site|online)\M(/[^\s]*)?' then
    n := 0;
    for m in select (regexp_matches(t, '((https?://|www\.)[^\s]+|\m[a-z0-9-]{2,}\.(com|ca|in|net|org|io|me|co|app|link|ly|gg|fr|be|ch|us|uk|info|biz|xyz|site|online)\M(/[^\s]*)?)', 'gi'))[1] loop
      if m !~* '(^|//|\.)parle7\.com' then t := replace(t, m, '•••'); n := n + 1; end if;
    end loop;
    if n > 0 then reasons := array_append(reasons, 'link'); end if;
  end if;
  -- phone numbers: 9+ digits with spaces, dots, dashes or brackets between them (dates like 2026-12-21 are left alone)
  n := 0;
  for m in select (regexp_matches(t, '(\+?\d[\d\s().\-]{6,}\d)', 'g'))[1] loop
    if length(regexp_replace(m, '\D', '', 'g')) >= 9
       and m !~ '^\d{4}[-./]\d{1,2}[-./]\d{1,2}' and m !~ '^\d{1,2}[-./]\d{1,2}[-./]\d{2,4}' then
      t := replace(t, m, '•••'); n := n + 1;
    end if;
  end loop;
  if n > 0 then reasons := array_append(reasons, 'phone'); end if;
  -- messaging and social apps
  if t ~* '\m(whats\s?app|watsapp|whatsap|wa\.me|telegram|t\.me|signal app|instagram|insta|snapchat|snap|facebook|messenger|skype|discord|wechat|viber|zoom)\M' then
    t := regexp_replace(t, '\m(whats\s?app|watsapp|whatsap|wa\.me|telegram|t\.me|signal app|instagram|insta|snapchat|snap|facebook|messenger|skype|discord|wechat|viber|zoom)\M', '•••', 'gi');
    reasons := array_append(reasons, 'app');
  end if;
  -- outside payments
  if t ~* '\m(paypal|venmo|upi|gpay|google\s?pay|phonepe|phone\s?pe|paytm|interac|e-?transfer|zelle|cash\s?app|western union|bank transfer|wire transfer|iban|swift code|ifsc|account number)\M' then
    t := regexp_replace(t, '\m(paypal|venmo|upi|gpay|google\s?pay|phonepe|phone\s?pe|paytm|interac|e-?transfer|zelle|cash\s?app|western union|bank transfer|wire transfer|iban|swift code|ifsc|account number)\M', '•••', 'gi');
    reasons := array_append(reasons, 'payment');
  end if;
  -- @handles
  if t ~ '(^|\s)@[A-Za-z0-9_.]{3,}' then
    t := regexp_replace(t, '(^|\s)@[A-Za-z0-9_.]{3,}', '\1•••', 'g');
    reasons := array_append(reasons, 'handle');
  end if;
  return jsonb_build_object('text', t, 'reasons', to_jsonb(reasons));
end $$;

-- 4. helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function private.instr_public(i public.instructors) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'headline', i.headline, 'photo_path', i.photo_path,
    'years_teaching', i.years_teaching, 'learners_taught', i.learners_taught, 'languages', to_jsonb(i.languages), 'specialties', to_jsonb(i.specialties),
    'levels', to_jsonb(i.levels), 'exams', to_jsonb(i.exams), 'formats', to_jsonb(i.formats), 'country', i.country, 'city', i.city,
    'featured', i.featured, 'highlights', to_jsonb(i.highlights),
    'rating', (select round(avg(r.rating)::numeric, 1) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden),
    'reviews', (select count(*) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden),
    'learners', (select count(*) from public.instructor_threads t where t.instructor_id = i.id))
$$;

/** Sends one message into a thread (guarded). Returns the stored message. */
create or replace function private.instr_post(p_thread uuid, p_sender text, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare th public.instructor_threads; scan jsonb; clean text; reasons text[]; msg public.instructor_messages;
begin
  select * into th from public.instructor_threads where id = p_thread for update;
  if th.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if th.status <> 'open' then raise exception 'closed' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_body, ''))) = 0 then raise exception 'empty' using errcode = '22023'; end if;
  if length(p_body) > 4000 then raise exception 'too_long' using errcode = '22023'; end if;
  if (select count(*) from public.instructor_messages m where m.thread_id = p_thread and m.sender = p_sender and m.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  scan := private.contact_scan(btrim(p_body));
  clean := scan->>'text';
  select coalesce(array_agg(x), '{}') into reasons from jsonb_array_elements_text(scan->'reasons') x;
  insert into public.instructor_messages (thread_id, sender, kind, body, flagged)
  values (p_thread, p_sender, 'text', clean, cardinality(reasons) > 0) returning * into msg;
  if cardinality(reasons) > 0 then
    insert into public.instructor_message_flags (message_id, thread_id, instructor_id, sender, reasons, excerpt)
    values (msg.id, p_thread, th.instructor_id, p_sender, reasons, left(btrim(p_body), 600));
  end if;
  update public.instructor_threads set last_message_at = now(),
    learner_unread = learner_unread + case when p_sender = 'instructor' then 1 else 0 end,
    instructor_unread = instructor_unread + case when p_sender = 'learner' then 1 else 0 end
   where id = p_thread;
  return jsonb_build_object('id', msg.id, 'sender', msg.sender, 'kind', msg.kind, 'body', msg.body, 'data', msg.data,
                            'flagged', msg.flagged, 'reasons', to_jsonb(reasons), 'created_at', msg.created_at);
end $$;

create or replace function private.instr_messages(p_thread uuid, p_after bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'sender', m.sender, 'kind', m.kind, 'body', m.body, 'flagged', m.flagged,
           'created_at', m.created_at,
           'data', case m.kind
             when 'session' then m.data || coalesce((select jsonb_build_object('status', s.status, 'starts_at', s.starts_at, 'minutes', s.minutes,
                                    'title', s.title, 'meet_url', s.meet_url) from public.instructor_sessions s where s.id = (m.data->>'session_id')::uuid), '{}')
             when 'note' then m.data || coalesce((select jsonb_build_object('title', n.title, 'body', n.body) from public.instructor_notes n
                                    where n.id = (m.data->>'note_id')::uuid), '{}')
             else m.data end) order by m.id), '[]'::jsonb)
    from (select * from public.instructor_messages m where m.thread_id = p_thread and m.id > coalesce(p_after, 0) order by m.id desc limit 200) m
$$;

-- 5. learner side ────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.instructors_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'live', coalesce((select jsonb_agg(private.instr_public(i) order by i.featured desc, i.published_at nulls last, i.name)
                        from public.instructors i where i.status = 'live'), '[]'::jsonb),
    'interested', exists (select 1 from public.instructor_interest x where x.user_id = auth.uid()),
    'unread', coalesce((select sum(t.learner_unread) from public.instructor_threads t where t.learner_id = auth.uid()), 0))
$$;

create or replace function public.instructor_get(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); i public.instructors;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into i from public.instructors where slug = lower(p_slug) and status in ('live', 'paused');
  if i.id is null then return null; end if;
  return private.instr_public(i) || jsonb_build_object('bio', i.bio, 'teaching_style', i.teaching_style, 'availability', i.availability,
    'intro_video_url', i.intro_video_url, 'qualifications', i.qualifications, 'results', i.results, 'timezone', i.timezone,
    'status', i.status,
    'review_list', coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(private.lb_name(p.display_name), 'Learner'), 'rating', r.rating,
                     'body', r.body, 'created_at', r.created_at, 'me', r.learner_id = uid) order by r.created_at desc)
                     from (select * from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden order by r.created_at desc limit 20) r
                     join public.profiles p on p.id = r.learner_id), '[]'::jsonb),
    'my_thread', (select t.id from public.instructor_threads t where t.instructor_id = i.id and t.learner_id = uid),
    'can_review', exists (select 1 from public.instructor_threads t join public.instructor_sessions s on s.thread_id = t.id
                          where t.instructor_id = i.id and t.learner_id = uid and s.status <> 'cancelled' and s.starts_at < now()));
end $$;

create or replace function public.instructor_interest_add() returns void
language sql security definer set search_path = '' as $$
  insert into public.instructor_interest (user_id) select auth.uid() where auth.uid() is not null on conflict do nothing;
$$;

create or replace function public.instructor_connect(p_instructor uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); i public.instructors; tid uuid; msg jsonb;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into i from public.instructors where id = p_instructor;
  if i.id is null or i.status <> 'live' then raise exception 'not_available' using errcode = '22023'; end if;
  select id into tid from public.instructor_threads where instructor_id = i.id and learner_id = uid;
  if tid is null then
    if (select count(*) from public.instructor_threads where learner_id = uid and created_at > now() - interval '1 day') >= 5 then
      raise exception 'rate_limited' using errcode = '54000';
    end if;
    insert into public.instructor_threads (instructor_id, learner_id) values (i.id, uid) returning id into tid;
    insert into public.instructor_messages (thread_id, sender, kind, body)
    values (tid, 'system', 'system', 'connected');
  end if;
  msg := private.instr_post(tid, 'learner', p_body);
  return jsonb_build_object('thread', tid, 'message', msg);
end $$;

create or replace function public.learner_threads() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'status', t.status, 'unread', t.learner_unread, 'last_message_at', t.last_message_at,
           'instructor', jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'photo_path', i.photo_path, 'headline', i.headline, 'status', i.status),
           'last', (select jsonb_build_object('sender', m.sender, 'kind', m.kind, 'body', left(m.body, 140)) from public.instructor_messages m
                     where m.thread_id = t.id and m.kind <> 'system' order by m.id desc limit 1),
           'next_session', (select jsonb_build_object('id', s.id, 'title', s.title, 'starts_at', s.starts_at, 'minutes', s.minutes, 'meet_url', s.meet_url)
                     from public.instructor_sessions s where s.thread_id = t.id and s.status = 'scheduled' and s.starts_at + make_interval(mins => s.minutes) > now()
                     order by s.starts_at limit 1)) order by t.last_message_at desc), '[]'::jsonb)
    from public.instructor_threads t join public.instructors i on i.id = t.instructor_id
   where t.learner_id = auth.uid()
$$;

create or replace function public.learner_thread(p_thread uuid, p_after bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.instructor_threads; i public.instructors;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into t from public.instructor_threads where id = p_thread and learner_id = uid;
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into i from public.instructors where id = t.instructor_id;
  if t.learner_unread > 0 then update public.instructor_threads set learner_unread = 0 where id = t.id; end if;
  return jsonb_build_object('id', t.id, 'status', t.status,
    'instructor', jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'photo_path', i.photo_path, 'headline', i.headline, 'status', i.status),
    'messages', private.instr_messages(t.id, p_after),
    'notes', case when coalesce(p_after, 0) = 0 then coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body, 'created_at', n.created_at)
                        order by n.created_at desc) from public.instructor_notes n where n.thread_id = t.id), '[]'::jsonb) end,
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'starts_at', s.starts_at, 'minutes', s.minutes,
                        'meet_url', s.meet_url, 'status', s.status) order by s.starts_at) from public.instructor_sessions s where s.thread_id = t.id), '[]'::jsonb));
end $$;

create or replace function public.learner_thread_send(p_thread uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.instructor_threads where id = p_thread and learner_id = uid) then raise exception 'not_found' using errcode = 'P0002'; end if;
  return private.instr_post(p_thread, 'learner', p_body);
end $$;

create or replace function public.instructor_review_save(p_instructor uuid, p_rating int, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); scan jsonb;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_rating not between 1 and 5 then raise exception 'validation' using errcode = '22023'; end if;
  if not exists (select 1 from public.instructor_threads t join public.instructor_sessions s on s.thread_id = t.id
                  where t.instructor_id = p_instructor and t.learner_id = uid and s.status <> 'cancelled' and s.starts_at < now()) then
    raise exception 'no_session' using errcode = '22023';
  end if;
  scan := private.contact_scan(left(btrim(coalesce(p_body, '')), 1000));
  insert into public.instructor_reviews (instructor_id, learner_id, rating, body)
  values (p_instructor, uid, p_rating, nullif(scan->>'text', ''))
  on conflict (instructor_id, learner_id) do update set rating = excluded.rating, body = excluded.body, updated_at = now();
end $$;

-- 6. instructor dashboard (service role; the route hashes the key from the link) ───────────────────────────────────────────
create or replace function private.instr_by_hash(p_hash text) returns public.instructors
language plpgsql stable security definer set search_path = '' as $$
declare i public.instructors;
begin
  if p_hash !~ '^[0-9a-f]{64}$' then return null; end if;
  select * into i from public.instructors where portal_token_hash = p_hash and status <> 'archived';
  return i;
end $$;

create or replace function public.instructor_portal(p_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.instructors;
begin
  i := private.instr_by_hash(p_hash);
  if i.id is null then return null; end if;
  update public.instructors set portal_opens = portal_opens + 1, portal_opened_at = now() where id = i.id
     and (portal_opened_at is null or portal_opened_at < now() - interval '10 minutes');
  return jsonb_build_object(
    'profile', private.instr_public(i) || jsonb_build_object('status', i.status, 'bio', i.bio, 'availability', i.availability, 'timezone', i.timezone),
    'stats', jsonb_build_object(
      'learners', (select count(*) from public.instructor_threads t where t.instructor_id = i.id),
      'new_7d', (select count(*) from public.instructor_threads t where t.instructor_id = i.id and t.created_at > now() - interval '7 days'),
      'unread', (select coalesce(sum(t.instructor_unread), 0) from public.instructor_threads t where t.instructor_id = i.id),
      'sessions_upcoming', (select count(*) from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id
                             where t.instructor_id = i.id and s.status = 'scheduled' and s.starts_at > now()),
      'sessions_done', (select count(*) from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id
                         where t.instructor_id = i.id and (s.status = 'done' or (s.status = 'scheduled' and s.starts_at < now()))),
      'notes', (select count(*) from public.instructor_notes n join public.instructor_threads t on t.id = n.thread_id where t.instructor_id = i.id),
      'flags', (select count(*) from public.instructor_message_flags f where f.instructor_id = i.id and f.sender = 'instructor')),
    'threads', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'status', t.status, 'unread', t.instructor_unread, 'last_message_at', t.last_message_at,
                 'created_at', t.created_at, 'learner', private.instr_learner(t.learner_id),
                 'last', (select jsonb_build_object('sender', m.sender, 'kind', m.kind, 'body', left(m.body, 140)) from public.instructor_messages m
                           where m.thread_id = t.id and m.kind <> 'system' order by m.id desc limit 1)) order by t.last_message_at desc)
                 from public.instructor_threads t where t.instructor_id = i.id), '[]'::jsonb),
    'upcoming', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'thread_id', s.thread_id, 'title', s.title, 'starts_at', s.starts_at, 'minutes', s.minutes,
                 'meet_url', s.meet_url, 'learner', private.instr_learner(t.learner_id)) order by s.starts_at)
                 from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id
                 where t.instructor_id = i.id and s.status = 'scheduled' and s.starts_at + make_interval(mins => s.minutes) > now()), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(private.lb_name(p.display_name), 'Learner'), 'rating', r.rating, 'body', r.body,
                 'created_at', r.created_at) order by r.created_at desc)
                 from public.instructor_reviews r join public.profiles p on p.id = r.learner_id where r.instructor_id = i.id and not r.hidden), '[]'::jsonb));
end $$;

/** What an instructor sees about a learner: first name + initial, exam goal and month, how long they've been on Parlé 7. Never e-mail. */
create or replace function private.instr_learner(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', coalesce(private.lb_name(p.display_name), 'Learner'),
    'exam', (select g.exam::text from public.goals g where g.user_id = p.id and g.is_active limit 1),
    'exam_date', (select g.exam_date from public.goals g where g.user_id = p.id and g.is_active limit 1),
    'since', p.created_at)
    from public.profiles p where p.id = p_user
$$;

create or replace function public.instructor_portal_thread(p_hash text, p_thread uuid, p_after bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.instructors; t public.instructor_threads;
begin
  i := private.instr_by_hash(p_hash);
  if i.id is null then return null; end if;
  select * into t from public.instructor_threads where id = p_thread and instructor_id = i.id;
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if t.instructor_unread > 0 then update public.instructor_threads set instructor_unread = 0 where id = t.id; end if;
  return jsonb_build_object('id', t.id, 'status', t.status, 'learner', private.instr_learner(t.learner_id),
    'messages', private.instr_messages(t.id, p_after),
    'notes', case when coalesce(p_after, 0) = 0 then coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body, 'created_at', n.created_at)
                        order by n.created_at desc) from public.instructor_notes n where n.thread_id = t.id), '[]'::jsonb) end,
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'starts_at', s.starts_at, 'minutes', s.minutes,
                        'meet_url', s.meet_url, 'status', s.status) order by s.starts_at) from public.instructor_sessions s where s.thread_id = t.id), '[]'::jsonb));
end $$;

/** Instructor actions: send | session | note | session_status. Returns {message, learner_id} so the route can notify the learner. */
create or replace function public.instructor_portal_act(p_hash text, p_thread uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.instructors; t public.instructor_threads; act text := p->>'action'; sid uuid; nid uuid; msg jsonb; m public.instructor_messages;
        meet text; starts timestamptz; mins int; title text; scan jsonb; notify boolean := false;
begin
  i := private.instr_by_hash(p_hash);
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into t from public.instructor_threads where id = p_thread and instructor_id = i.id;
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if act = 'send' then
    msg := private.instr_post(t.id, 'instructor', p->>'body');
  elsif act = 'session' then
    if t.status <> 'open' then raise exception 'closed' using errcode = '22023'; end if;
    meet := lower(btrim(coalesce(p->>'meet_url', '')));
    meet := regexp_replace(meet, '^(https?://)?(meet\.google\.com/)', 'https://meet.google.com/');
    meet := regexp_replace(meet, '\?.*$', '');
    if meet !~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$' then raise exception 'bad_meet' using errcode = '22023'; end if;
    begin starts := (p->>'starts_at')::timestamptz; exception when others then raise exception 'bad_time' using errcode = '22023'; end;
    if starts is null or starts < now() - interval '1 hour' or starts > now() + interval '120 days' then raise exception 'bad_time' using errcode = '22023'; end if;
    mins := coalesce((p->>'minutes')::int, 60);
    if mins not between 15 and 240 then raise exception 'bad_minutes' using errcode = '22023'; end if;
    scan := private.contact_scan(left(btrim(coalesce(p->>'title', 'Live session')), 120));
    title := coalesce(nullif(btrim(scan->>'text'), ''), 'Live session');
    if length(title) < 2 then title := 'Live session'; end if;
    if (select count(*) from public.instructor_sessions s where s.thread_id = t.id and s.created_at > now() - interval '1 hour') >= 10 then
      raise exception 'rate_limited' using errcode = '54000';
    end if;
    insert into public.instructor_sessions (thread_id, title, starts_at, minutes, meet_url) values (t.id, title, starts, mins, meet) returning id into sid;
    insert into public.instructor_messages (thread_id, sender, kind, body, data) values (t.id, 'instructor', 'session', title, jsonb_build_object('session_id', sid))
      returning * into m;
    update public.instructor_threads set last_message_at = now(), learner_unread = learner_unread + 1 where id = t.id;
    msg := jsonb_build_object('id', m.id, 'kind', 'session', 'session_id', sid);
  elsif act = 'note' then
    if t.status <> 'open' then raise exception 'closed' using errcode = '22023'; end if;
    if length(btrim(coalesce(p->>'title', ''))) < 2 or length(btrim(coalesce(p->>'body', ''))) < 1 then raise exception 'validation' using errcode = '22023'; end if;
    scan := private.contact_scan(left(p->>'body', 20000));
    insert into public.instructor_notes (thread_id, title, body)
    values (t.id, left(btrim((private.contact_scan(p->>'title'))->>'text'), 120), scan->>'text') returning id into nid;
    if jsonb_array_length(scan->'reasons') > 0 then
      insert into public.instructor_messages (thread_id, sender, kind, body, data, flagged)
      values (t.id, 'instructor', 'note', left(btrim(p->>'title'), 120), jsonb_build_object('note_id', nid), true) returning * into m;
      insert into public.instructor_message_flags (message_id, thread_id, instructor_id, sender, reasons, excerpt)
      select m.id, t.id, i.id, 'instructor', array(select jsonb_array_elements_text(scan->'reasons')), left(p->>'body', 600);
    else
      insert into public.instructor_messages (thread_id, sender, kind, body, data)
      values (t.id, 'instructor', 'note', left(btrim(p->>'title'), 120), jsonb_build_object('note_id', nid)) returning * into m;
    end if;
    update public.instructor_threads set last_message_at = now(), learner_unread = learner_unread + 1 where id = t.id;
    msg := jsonb_build_object('id', m.id, 'kind', 'note', 'note_id', nid, 'reasons', scan->'reasons');
  elsif act = 'session_status' then
    if (p->>'status') not in ('done', 'cancelled', 'scheduled') then raise exception 'validation' using errcode = '22023'; end if;
    update public.instructor_sessions s set status = p->>'status' where s.id = (p->>'session_id')::uuid and s.thread_id = t.id;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
    msg := jsonb_build_object('ok', true);
  else
    raise exception 'validation' using errcode = '22023';
  end if;
  -- push the learner at most once every 3 minutes per conversation
  if act in ('send', 'session', 'note') then
    update public.instructor_threads set learner_notified_at = now()
     where id = t.id and (learner_notified_at is null or learner_notified_at < now() - interval '3 minutes');
    notify := found;
  end if;
  return jsonb_build_object('message', msg, 'learner_id', t.learner_id, 'instructor_name', i.name, 'notify', notify, 'kind', act);
end $$;

-- 7. applications (public form → service role) ──────────────────────────────────────────────────────────────────────────
create or replace function public.instructor_apply(p jsonb, p_ip_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.instructor_applications; links text[]; em text := lower(btrim(coalesce(p->>'email', '')));
begin
  if p_ip_hash is not null and (select count(*) from public.instructor_applications where ip_hash = p_ip_hash and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  select * into a from public.instructor_applications where lower(email) = em and status in ('submitted', 'in_review', 'needs_info') order by created_at desc limit 1;
  if a.id is not null then return jsonb_build_object('duplicate', true, 'status', a.status, 'name', a.name, 'email', a.email, 'locale', a.locale); end if;
  select coalesce(array_agg(btrim(x)), '{}') into links from jsonb_array_elements_text(coalesce(p->'evidence_links', '[]')) x where btrim(x) ~ '^https://\S+$';
  insert into public.instructor_applications (name, email, country, website, experience, qualifications, evidence_links, offer_type, offer_other,
    offer_title, offer_description, locale, ip_hash, history)
  values (btrim(p->>'name'), em, btrim(p->>'country'), nullif(btrim(coalesce(p->>'website', '')), ''), btrim(p->>'experience'),
    btrim(p->>'qualifications'), links[1:5], p->>'offer_type', nullif(btrim(coalesce(p->>'offer_other', '')), ''), btrim(p->>'offer_title'),
    btrim(p->>'offer_description'), case when p->>'locale' = 'fr' then 'fr' else 'en' end, p_ip_hash,
    jsonb_build_array(jsonb_build_object('at', now(), 'status', 'submitted')))
  returning * into a;
  return jsonb_build_object('duplicate', false, 'id', a.id, 'name', a.name, 'email', a.email, 'locale', a.locale);
end $$;

-- 8. staff ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function private.instr_admin_row(i public.instructors) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(i) - 'portal_token_hash' || jsonb_build_object('has_portal', i.portal_token_hash is not null) || jsonb_build_object(
    'stats', jsonb_build_object(
      'learners', (select count(*) from public.instructor_threads t where t.instructor_id = i.id),
      'active_7d', (select count(*) from public.instructor_threads t where t.instructor_id = i.id and t.last_message_at > now() - interval '7 days'),
      'messages', (select count(*) from public.instructor_messages m join public.instructor_threads t on t.id = m.thread_id where t.instructor_id = i.id and m.kind <> 'system'),
      'sessions', (select count(*) from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.instructor_id = i.id and s.status <> 'cancelled'),
      'notes', (select count(*) from public.instructor_notes n join public.instructor_threads t on t.id = n.thread_id where t.instructor_id = i.id),
      'flags', (select count(*) from public.instructor_message_flags f where f.instructor_id = i.id),
      'flags_open', (select count(*) from public.instructor_message_flags f where f.instructor_id = i.id and not f.reviewed),
      'unanswered', (select count(*) from public.instructor_threads t where t.instructor_id = i.id and t.instructor_unread > 0),
      'rating', (select round(avg(r.rating)::numeric, 1) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden),
      'reviews', (select count(*) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden)))
$$;

create or replace function public.admin_instructors() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return jsonb_build_object(
    'instructors', coalesce((select jsonb_agg(private.instr_admin_row(i) order by (i.status = 'archived'), i.status <> 'live', i.created_at desc) from instructors i), '[]'::jsonb),
    'applications', jsonb_build_object(
      'open', (select count(*) from instructor_applications where status in ('submitted', 'in_review', 'needs_info')),
      'new', (select count(*) from instructor_applications where status = 'submitted')),
    'interest', (select count(*) from instructor_interest),
    'flags_open', (select count(*) from instructor_message_flags where not reviewed),
    'threads', (select count(*) from instructor_threads),
    'sessions_week', (select count(*) from instructor_sessions where status <> 'cancelled' and starts_at between now() - interval '7 days' and now() + interval '7 days'));
end $$;

create or replace function public.admin_instructor(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare i instructors;
begin
  perform private.admin_require('users.view');
  select * into i from instructors where id = p_id;
  if i.id is null then return null; end if;
  return private.instr_admin_row(i) || jsonb_build_object(
    'threads', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'learner_id', t.learner_id, 'learner_name', p.display_name, 'learner_email', private.user_email(t.learner_id),
                 'status', t.status, 'created_at', t.created_at, 'last_message_at', t.last_message_at, 'instructor_unread', t.instructor_unread,
                 'messages', (select count(*) from instructor_messages m where m.thread_id = t.id and m.kind <> 'system'),
                 'from_learner', (select count(*) from instructor_messages m where m.thread_id = t.id and m.sender = 'learner'),
                 'from_instructor', (select count(*) from instructor_messages m where m.thread_id = t.id and m.sender = 'instructor'),
                 'sessions', (select count(*) from instructor_sessions s where s.thread_id = t.id and s.status <> 'cancelled'),
                 'notes', (select count(*) from instructor_notes n where n.thread_id = t.id),
                 'flags', (select count(*) from instructor_message_flags f where f.thread_id = t.id)) order by t.last_message_at desc)
                 from instructor_threads t join profiles p on p.id = t.learner_id where t.instructor_id = i.id), '[]'::jsonb),
    'flags', coalesce((select jsonb_agg(jsonb_build_object('message_id', f.message_id, 'thread_id', f.thread_id, 'sender', f.sender, 'reasons', to_jsonb(f.reasons),
                 'excerpt', f.excerpt, 'reviewed', f.reviewed, 'created_at', f.created_at) order by f.created_at desc)
                 from (select * from instructor_message_flags f where f.instructor_id = i.id order by f.created_at desc limit 100) f), '[]'::jsonb),
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'thread_id', s.thread_id, 'title', s.title, 'starts_at', s.starts_at,
                 'minutes', s.minutes, 'status', s.status, 'learner_name', p.display_name) order by s.starts_at desc)
                 from instructor_sessions s join instructor_threads t on t.id = s.thread_id join profiles p on p.id = t.learner_id
                 where t.instructor_id = i.id), '[]'::jsonb),
    'review_list', coalesce((select jsonb_agg(jsonb_build_object('learner_id', r.learner_id, 'name', p.display_name, 'rating', r.rating, 'body', r.body,
                 'hidden', r.hidden, 'created_at', r.created_at) order by r.created_at desc)
                 from instructor_reviews r join profiles p on p.id = r.learner_id where r.instructor_id = i.id), '[]'::jsonb));
end $$;

create or replace function private.instr_slug(p_name text, p_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare base text; s text; n int := 1;
begin
  base := trim(both '-' from regexp_replace(translate(lower(coalesce(p_name, 'instructor')), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy'), '[^a-z0-9]+', '-', 'g'));
  base := left(coalesce(nullif(base, ''), 'instructor'), 40);
  if length(base) < 3 then base := base || '-fr'; end if;
  s := base;
  while exists (select 1 from public.instructors where slug = s and id is distinct from p_id) loop
    n := n + 1; s := base || '-' || n;
  end loop;
  return s;
end $$;

create or replace function private.text_arr(p jsonb, p_max int, p_len int) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(left(btrim(x), p_len)) filter (where btrim(x) <> ''), '{}')
    from (select x from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) x limit p_max) s
$$;

create or replace function public.admin_instructor_save(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; v_id uuid := nullif(p->>'id', '')::uuid; old instructors; row_ instructors; v_slug text;
begin
  r := private.admin_require('users.manage');
  perform private.admin_rate('instructor.save', 30);
  if length(btrim(coalesce(p->>'name', ''))) < 2 then raise exception 'name_required' using errcode = '22023'; end if;
  if v_id is not null then
    select * into old from instructors where id = v_id for update;
    if old.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  v_slug := nullif(lower(btrim(coalesce(p->>'slug', ''))), '');
  if v_slug is not null and v_slug !~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$' then raise exception 'bad_slug' using errcode = '22023'; end if;
  if v_slug is not null and exists (select 1 from instructors where slug = v_slug and id is distinct from v_id) then raise exception 'slug_taken' using errcode = '23505'; end if;
  v_slug := coalesce(v_slug, old.slug, private.instr_slug(p->>'name', v_id));
  if v_id is null then
    insert into instructors (slug, name, created_by) values (v_slug, btrim(p->>'name'), auth.uid()) returning id into v_id;
  end if;
  update instructors set
    slug = v_slug, name = left(btrim(p->>'name'), 80),
    headline = nullif(left(btrim(coalesce(p->>'headline', '')), 140), ''),
    photo_path = nullif(p->>'photo_path', ''),
    bio = nullif(left(btrim(coalesce(p->>'bio', '')), 4000), ''),
    years_teaching = nullif(p->>'years_teaching', '')::int,
    learners_taught = nullif(p->>'learners_taught', '')::int,
    languages = private.text_arr(p->'languages', 10, 40), specialties = private.text_arr(p->'specialties', 12, 40),
    levels = private.text_arr(p->'levels', 6, 4), exams = private.text_arr(p->'exams', 6, 20), formats = private.text_arr(p->'formats', 8, 40),
    highlights = private.text_arr(p->'highlights', 6, 120),
    country = nullif(left(btrim(coalesce(p->>'country', '')), 60), ''), city = nullif(left(btrim(coalesce(p->>'city', '')), 60), ''),
    timezone = nullif(left(btrim(coalesce(p->>'timezone', '')), 60), ''),
    teaching_style = nullif(left(btrim(coalesce(p->>'teaching_style', '')), 2000), ''),
    availability = nullif(left(btrim(coalesce(p->>'availability', '')), 600), ''),
    intro_video_url = nullif(btrim(coalesce(p->>'intro_video_url', '')), ''),
    qualifications = coalesce((select jsonb_agg(jsonb_build_object('title', left(btrim(q->>'title'), 120), 'issuer', left(btrim(coalesce(q->>'issuer', '')), 120),
                       'year', nullif(left(btrim(coalesce(q->>'year', '')), 4), '')))
                       from jsonb_array_elements(case when jsonb_typeof(p->'qualifications') = 'array' then p->'qualifications' else '[]' end) q
                       where length(btrim(coalesce(q->>'title', ''))) > 1), '[]'),
    results = coalesce((select jsonb_agg(jsonb_build_object('label', left(btrim(x->>'label'), 80), 'detail', left(btrim(coalesce(x->>'detail', '')), 300)))
                       from jsonb_array_elements(case when jsonb_typeof(p->'results') = 'array' then p->'results' else '[]' end) x
                       where length(btrim(coalesce(x->>'label', ''))) > 1), '[]'),
    email = nullif(lower(btrim(coalesce(p->>'email', ''))), ''), phone = nullif(left(btrim(coalesce(p->>'phone', '')), 40), ''),
    resume_path = nullif(p->>'resume_path', ''),
    internal_notes = nullif(left(btrim(coalesce(p->>'internal_notes', '')), 4000), ''),
    featured = coalesce((p->>'featured')::boolean, false),
    application_id = coalesce(nullif(p->>'application_id', '')::uuid, application_id),
    updated_at = now()
   where id = v_id returning * into row_;
  perform private.audit(case when old.id is null then 'instructor.create' else 'instructor.update' end, null,
    case when old.id is null then null else to_jsonb(old) - 'portal_token_hash' end, to_jsonb(row_) - 'portal_token_hash', 'Instructor profile', v_id::text);
  return jsonb_build_object('id', v_id, 'slug', row_.slug);
end $$;

create or replace function public.admin_instructor_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare i instructors;
begin
  perform private.admin_require('users.manage');
  if p_status not in ('draft', 'live', 'paused', 'archived') then raise exception 'validation' using errcode = '22023'; end if;
  select * into i from instructors where id = p_id for update;
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_status = 'live' and (i.photo_path is null or i.headline is null or i.bio is null or i.years_teaching is null) then
    raise exception 'incomplete' using errcode = '22023';
  end if;
  update instructors set status = p_status, updated_at = now(),
    published_at = case when p_status = 'live' and published_at is null then now() else published_at end,
    portal_token_hash = case when p_status = 'archived' then null else portal_token_hash end
   where id = p_id;
  if p_status = 'archived' then update instructor_threads set status = 'closed' where instructor_id = p_id; end if;
  perform private.audit('instructor.status', null, jsonb_build_object('status', i.status), jsonb_build_object('status', p_status), 'Instructor status', p_id::text);
end $$;

create or replace function public.admin_instructor_portal_issue(p_id uuid, p_hash text, p_sent_to text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare i instructors;
begin
  perform private.admin_require('users.manage');
  perform private.admin_rate('instructor.portal', 20);
  if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'validation' using errcode = '22023'; end if;
  select * into i from instructors where id = p_id for update;
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if i.status = 'archived' then raise exception 'locked' using errcode = '22023'; end if;
  if p_sent_to is not null and (i.email is null or lower(p_sent_to) <> i.email) then raise exception 'no_email' using errcode = '22023'; end if;
  update instructors set portal_token_hash = p_hash, portal_sent_at = case when p_sent_to is not null then now() else portal_sent_at end,
    portal_sent_to = coalesce(p_sent_to, portal_sent_to), updated_at = now() where id = p_id;
  perform private.audit(case when p_sent_to is null then 'instructor.portal_link' else 'instructor.portal_sent' end, null, null,
    jsonb_build_object('instructor', p_id, 'sent_to', p_sent_to), 'Instructor dashboard link', p_id::text);
  return jsonb_build_object('name', i.name, 'email', i.email);
end $$;

create or replace function public.admin_instructor_portal_revoke(p_id uuid) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.manage');
  update instructors set portal_token_hash = null, updated_at = now() where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.audit('instructor.portal_revoke', null, null, jsonb_build_object('instructor', p_id), 'Instructor dashboard switched off', p_id::text);
end $$;

create or replace function public.admin_instructor_flag_review(p_message bigint) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.manage');
  update instructor_message_flags set reviewed = true where message_id = p_message;
  perform private.audit('instructor.flag_reviewed', null, null, jsonb_build_object('message', p_message), 'Safety flag reviewed', p_message::text);
end $$;

create or replace function public.admin_instructor_review_hide(p_instructor uuid, p_learner uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.manage');
  update instructor_reviews set hidden = coalesce(p_hidden, true), updated_at = now() where instructor_id = p_instructor and learner_id = p_learner;
  perform private.audit('instructor.review_hidden', p_learner, null, jsonb_build_object('hidden', p_hidden), 'Instructor review visibility', p_instructor::text);
end $$;

create or replace function public.admin_instructor_applications(p_status text) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return coalesce((select jsonb_agg(to_jsonb(a) - 'ip_hash' || jsonb_build_object('reviewer_email', private.user_email(a.reviewer_id)) order by a.created_at desc)
    from instructor_applications a
   where case coalesce(p_status, 'open') when 'open' then a.status in ('submitted', 'in_review', 'needs_info') when 'all' then true else a.status = p_status end), '[]'::jsonb);
end $$;

/** Move an application: in_review (claim) | needs_info | approved | declined. Returns name/email/locale for the status e-mail. */
create or replace function public.admin_instructor_application_decide(p_id uuid, p_status text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a instructor_applications;
begin
  perform private.admin_require('users.manage');
  if p_status not in ('in_review', 'needs_info', 'approved', 'declined') then raise exception 'validation' using errcode = '22023'; end if;
  if p_status in ('needs_info', 'declined') and length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  select * into a from instructor_applications where id = p_id for update;
  if a.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  update instructor_applications set status = p_status, reviewer_id = auth.uid(), decision_reason = nullif(left(btrim(coalesce(p_reason, '')), 1000), ''),
    history = history || jsonb_build_array(jsonb_build_object('at', now(), 'status', p_status, 'by', private.user_email(auth.uid()), 'reason', nullif(btrim(coalesce(p_reason, '')), ''))),
    updated_at = now()
   where id = p_id;
  perform private.audit('instructor.application_' || p_status, null, jsonb_build_object('status', a.status), jsonb_build_object('status', p_status, 'reason', p_reason),
    'Instructor application', p_id::text);
  return jsonb_build_object('name', a.name, 'email', a.email, 'locale', a.locale);
end $$;

/** Approved application → a draft instructor profile prefilled from it (not live). */
create or replace function public.admin_instructor_from_application(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a instructor_applications; res jsonb;
begin
  perform private.admin_require('users.manage');
  select * into a from instructor_applications where id = p_id;
  if a.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if a.instructor_id is not null then return jsonb_build_object('id', a.instructor_id); end if;
  res := public.admin_instructor_save(jsonb_build_object('name', a.name, 'email', a.email, 'country', a.country, 'headline', left(a.offer_title, 140),
    'bio', a.experience, 'teaching_style', a.offer_description, 'internal_notes', 'From application: ' || a.qualifications || E'\n' || array_to_string(a.evidence_links, E'\n'),
    'formats', jsonb_build_array(case a.offer_type when 'course' then 'Course' when 'one_on_one' then 'One-on-one' else coalesce(a.offer_other, 'Other') end),
    'application_id', a.id));
  update instructor_applications set instructor_id = (res->>'id')::uuid where id = p_id;
  return res;
end $$;

-- 9. digest for instructors (15-min cron): who has unread learner messages and hasn't been e-mailed in the last 2 hours ───────
create or replace function public.instructor_digest_claim() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare res jsonb;
begin
  with due as (
    select i.id, i.name, i.email, (select sum(t.instructor_unread) from public.instructor_threads t where t.instructor_id = i.id)::int as unread,
           (select count(*) from public.instructor_threads t where t.instructor_id = i.id and t.created_at > coalesce(i.notified_at, '-infinity'))::int as new_learners
      from public.instructors i
     where i.status in ('live', 'paused') and i.email is not null and i.portal_token_hash is not null
       and (i.notified_at is null or i.notified_at < now() - interval '2 hours')
       and exists (select 1 from public.instructor_threads t where t.instructor_id = i.id and t.instructor_unread > 0
                   and t.last_message_at > coalesce(i.portal_opened_at, '-infinity'))
  ), upd as (
    update public.instructors i set notified_at = now() from due where i.id = due.id returning due.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'email', email, 'unread', unread, 'new_learners', new_learners)), '[]'::jsonb) into res from upd;
  return res;
end $$;

-- 10. grants ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
revoke execute on function private.contact_scan(text), private.instr_public(public.instructors), private.instr_post(uuid, text, text),
  private.instr_messages(uuid, bigint), private.instr_by_hash(text), private.instr_learner(uuid), private.instr_admin_row(public.instructors),
  private.instr_slug(text, uuid), private.text_arr(jsonb, int, int) from public, anon, authenticated;
revoke execute on function public.instructors_list(), public.instructor_get(text), public.instructor_interest_add(), public.instructor_connect(uuid, text),
  public.learner_threads(), public.learner_thread(uuid, bigint), public.learner_thread_send(uuid, text), public.instructor_review_save(uuid, int, text),
  public.admin_instructors(), public.admin_instructor(uuid), public.admin_instructor_save(jsonb), public.admin_instructor_status(uuid, text),
  public.admin_instructor_portal_issue(uuid, text, text), public.admin_instructor_portal_revoke(uuid), public.admin_instructor_flag_review(bigint),
  public.admin_instructor_review_hide(uuid, uuid, boolean), public.admin_instructor_applications(text), public.admin_instructor_application_decide(uuid, text, text),
  public.admin_instructor_from_application(uuid) from public, anon;
grant execute on function public.instructors_list(), public.instructor_get(text), public.instructor_interest_add(), public.instructor_connect(uuid, text),
  public.learner_threads(), public.learner_thread(uuid, bigint), public.learner_thread_send(uuid, text), public.instructor_review_save(uuid, int, text),
  public.admin_instructors(), public.admin_instructor(uuid), public.admin_instructor_save(jsonb), public.admin_instructor_status(uuid, text),
  public.admin_instructor_portal_issue(uuid, text, text), public.admin_instructor_portal_revoke(uuid), public.admin_instructor_flag_review(bigint),
  public.admin_instructor_review_hide(uuid, uuid, boolean), public.admin_instructor_applications(text), public.admin_instructor_application_decide(uuid, text, text),
  public.admin_instructor_from_application(uuid) to authenticated;
revoke execute on function public.instructor_portal(text), public.instructor_portal_thread(text, uuid, bigint), public.instructor_portal_act(text, uuid, jsonb),
  public.instructor_apply(jsonb, text), public.instructor_digest_claim() from public, anon, authenticated;
grant execute on function public.instructor_portal(text), public.instructor_portal_thread(text, uuid, bigint), public.instructor_portal_act(text, uuid, jsonb),
  public.instructor_apply(jsonb, text), public.instructor_digest_claim() to service_role;
