-- Parlé 7 · Admin Control Center (1/2): two new staff roles. Enum values must be committed before use, so they get their own migration.
-- super_admin = full control (only ever granted server-side / by another super admin); support = read-mostly support staff.
alter type public.user_role add value if not exists 'super_admin';
alter type public.user_role add value if not exists 'support';
