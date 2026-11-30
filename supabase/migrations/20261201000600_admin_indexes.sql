-- Parlé 7 · covering indexes for the admin foreign keys (performance advisor).
create index if not exists account_suspensions_created_by on public.account_suspensions (created_by);
create index if not exists account_suspensions_lifted_by on public.account_suspensions (lifted_by);
create index if not exists admin_notification_reads_notification on public.admin_notification_reads (notification_id);
create index if not exists admin_notifications_user on public.admin_notifications (user_id);
create index if not exists billing_entitlements_granted_by on public.billing_entitlements (granted_by);
create index if not exists billing_entitlements_revoked_by on public.billing_entitlements (revoked_by);
create index if not exists billing_disputes_user on public.billing_disputes (user_id);
create index if not exists billing_refunds_user on public.billing_refunds (user_id);
