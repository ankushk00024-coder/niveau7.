-- Exam advisors don't give free demos: a learner books the paid session directly, picks a time that suits them and writes the questions
-- they want answered. The advisor sees both with the sale (conversation and e-mail). Live functions are patched, each change checked.
alter table public.instructor_orders
  add column if not exists questions text check (length(questions) <= 2100),
  add column if not exists asked_for timestamptz;

create or replace function private.instr_advisor(i public.instructors) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(to_jsonb(i.formats) ? 'Exam advisor', false) $$;
revoke all on function private.instr_advisor(public.instructors) from public, anon, authenticated;

create or replace function pg_temp.patch(p_fn regprocedure, p_from text, p_to text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn);
begin
  if position(p_to in d) > 0 then return; end if; -- already done
  if (length(d) - length(replace(d, p_from, ''))) <> length(p_from) then raise exception '% changed: check by hand (%)', p_fn, left(p_from, 60); end if;
  execute replace(d, p_from, p_to);
end $$;

select pg_temp.patch('public.instructor_demo_book(uuid, uuid, timestamptz)', $a$if i.id is null or private.instr_shown(i) <> 'live'$a$, $b$if i.id is null or private.instr_advisor(i) or private.instr_shown(i) <> 'live'$b$);

-- "taken" instead of "busy": the times already used, for the booking form. No demo is offered from it.
select pg_temp.patch('public.instructor_get(text)', $a$|| case when pay and shown = 'live' and d.id is null then$a$,
  $b$|| case when pay and shown = 'live' and private.instr_advisor(i) then jsonb_build_object('taken', private.instr_busy(i.id)) when pay and shown = 'live' and d.id is null then$b$);

-- A time asked for with a paid booking stays taken until the session is planned.
create or replace function private.instr_busy(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('starts_at', x.at, 'minutes', x.minutes)), '[]') from (
    select s.starts_at at, s.minutes from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id
     where t.instructor_id = p_id and s.status = 'scheduled'
    union all
    select o.asked_for, o.minutes from public.instructor_orders o join public.instructor_threads t on t.id = o.thread_id
     where t.instructor_id = p_id and o.status = 'active' and o.asked_for is not null and not exists (select 1 from public.instructor_sessions s where s.order_id = o.id)) x
   where x.at > now() - interval '1 day' and x.at < now() + interval '20 days' $$;

select pg_temp.patch('public.instructor_pay_start(text, uuid, jsonb)', $a$'monthly', v->>'months' is not null, 'commission_pct', coalesce(i.commission_pct, pct)))$a$,
  $b$'monthly', v->>'months' is not null, 'commission_pct', coalesce(i.commission_pct, pct))
      || jsonb_strip_nulls(jsonb_build_object('questions', nullif(left(btrim(coalesce(p->>'questions', '')), 2000), ''), 'asked_for', (p->>'asked_for')::timestamptz)))$b$);

select pg_temp.patch('public.instructor_pay_done(uuid, text, text, integer, text, boolean)', $a$due timestamptz; price text;$a$, $b$due timestamptz; price text; scan jsonb; mid bigint;$b$);
select pg_temp.patch('public.instructor_pay_done(uuid, text, text, integer, text, boolean)', $a$insert into public.instructor_orders (thread_id, payment_id, title, price_cents, commission_pct, minutes, sessions, monthly)$a$,
  $b$scan := private.contact_scan(pay.data->>'questions');
          insert into public.instructor_orders (questions, asked_for, thread_id, payment_id, title, price_cents, commission_pct, minutes, sessions, monthly)$b$);
select pg_temp.patch('public.instructor_pay_done(uuid, text, text, integer, text, boolean)', $a$values (t.id, pay.id, pay.data->>'title', pay.amount_cents,$a$,
  $b$values (left(nullif(scan->>'text', ''), 2100), (pay.data->>'asked_for')::timestamptz, t.id, pay.id, pay.data->>'title', pay.amount_cents,$b$);
select pg_temp.patch('public.instructor_pay_done(uuid, text, text, integer, text, boolean)', $a$perform private.instr_card(t.id, 'learner', 'order', o.title, jsonb_build_object('order_id', o.id));$a$,
  $b$mid := private.instr_card(t.id, 'learner', 'order', o.title, jsonb_build_object('order_id', o.id));
          if jsonb_array_length(scan->'reasons') > 0 then -- contact details in the questions: hidden above, and the team is told like in the chat
            update public.instructor_messages set flagged = true where id = mid;
            insert into public.instructor_message_flags (message_id, thread_id, instructor_id, sender, reasons, excerpt)
              values (mid, t.id, i.id, 'learner', array(select jsonb_array_elements_text(scan->'reasons')), left(pay.data->>'questions', 600));
          end if;
          update public.instructor_payments set data = data - 'questions' where id = pay.id;$b$);
select pg_temp.patch('public.instructor_pay_done(uuid, text, text, integer, text, boolean)', $a$'share', private.instr_share(o.price_cents, o.commission_pct))$a$,
  $b$'share', private.instr_share(o.price_cents, o.commission_pct)) || jsonb_strip_nulls(jsonb_build_object('questions', o.questions, 'asked_for', o.asked_for, 'timezone', i.timezone))$b$);

select pg_temp.patch('private.instr_order(public.instructor_orders)', $a$'refundable_cents', l.cents, 'paid_at', o.paid_at)$a$,
  $b$'refundable_cents', l.cents, 'paid_at', o.paid_at) || jsonb_strip_nulls(jsonb_build_object('questions', o.questions, 'asked_for', o.asked_for))$b$);

-- "Meet a teacher": no demo promised for an advisor.
select pg_temp.patch('private.teacher_card(uuid)', $a$'demo', jsonb_array_length(coalesce(to_jsonb(i.hours), '[]'::jsonb)) > 0)$a$,
  $b$'demo', not private.instr_advisor(i) and jsonb_array_length(coalesce(to_jsonb(i.hours), '[]'::jsonb)) > 0)$b$);
select pg_temp.patch('public.teacher_news_claim(integer, boolean)', $a$demo := jsonb_array_length($a$, $b$demo := not adv and jsonb_array_length($b$);
select pg_temp.patch('public.teacher_news_claim(integer, boolean)', $a$f) else format('Now on Parlé 7. See %s’s profile and send a message.', f) end$a$,
  $b$f) when adv then format('Now on Parlé 7. Book %s for a one-to-one session and write down your questions.', f) else format('Now on Parlé 7. See %s’s profile and send a message.', f) end$b$);
select pg_temp.patch('public.teacher_news_claim(integer, boolean)', $a$f) else format('Maintenant sur Parlé 7. Voyez le profil de %s et écrivez un message.', f) end$a$,
  $b$f) when adv then format('Maintenant sur Parlé 7. Réservez une séance avec %s et écrivez vos questions.', f) else format('Maintenant sur Parlé 7. Voyez le profil de %s et écrivez un message.', f) end$b$);

drop function pg_temp.patch(regprocedure, text, text);
