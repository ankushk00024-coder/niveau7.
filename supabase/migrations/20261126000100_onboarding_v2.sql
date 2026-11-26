-- Niveau 7 · 0010 · onboarding v2 (meeting notes 25 Nov 2026)
-- Work permit extension is the 2nd most common reason to learn French; the quick level check seeds starting estimates.
alter type public.goal_type add value if not exists 'WORK_PERMIT' after 'EXPRESS_ENTRY';

alter table public.level_estimates drop constraint if exists level_estimates_source_check;
alter table public.level_estimates add constraint level_estimates_source_check
  check (source in ('diagnostic','rolling','mock','self_report','placement'));

comment on column public.goals.exam_date is 'Exam month: stored as the 1st of the month (YYYY-MM-01); learners pick a month, not a day.';

-- INR pricing: ₹2,500 a month, ₹6,499 for the 12-week pack (team decision, 25 Nov 2026; placeholders until Stripe products exist)
update public.app_settings
  set value = jsonb_set(jsonb_set(value, '{INR,sprint_monthly}', '250000'), '{INR,exam_pack_12w}', '649900'), updated_at = now()
  where key = 'pricing';
