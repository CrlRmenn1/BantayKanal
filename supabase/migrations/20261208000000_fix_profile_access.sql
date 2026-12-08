-- =============================================================================
-- Fix: "account is deactivated" right after logging in.
-- Run this once in the Supabase SQL editor. It is safe to run more than once.
--
-- 1. Gives the app's roles access to the tables. Some Supabase projects do not do
--    this automatically for new tables. Row Level Security still decides which rows
--    each user can see or change.
-- 2. Creates a profile for any account that was made before the first migration
--    was run (the sign-up trigger did not exist yet, so they have no profile).
-- =============================================================================

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

insert into public.profiles (id, full_name, purok, contact_number, role)
select u.id,
       coalesce(u.raw_user_meta_data ->> 'full_name', ''),
       u.raw_user_meta_data ->> 'purok',
       u.raw_user_meta_data ->> 'contact_number',
       'resident'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);
