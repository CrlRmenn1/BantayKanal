-- =============================================================================
-- Bantay Kanal — initial schema
-- Tables, constraints, triggers, helper functions, Row Level Security policies,
-- and the private storage bucket for report photos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

-- One row per user account (residents, officials, admins). Linked 1:1 to auth.users.
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  full_name       text not null default '',
  role            text not null default 'resident'
                  check (role in ('resident', 'official', 'admin')),
  purok           text,
  contact_number  text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);

-- Short, human-readable tracking code, e.g. BK-7F3K2Q (no 0/O/1/I to avoid confusion).
create or replace function public.generate_tracking_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := 'BK-';
begin
  for i in 1..6 loop
    code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return code;
end;
$$;

-- A resident's report of a clogged drain or dumping site.
create table public.reports (
  id                 uuid primary key default gen_random_uuid(),
  tracking_code      text not null unique default public.generate_tracking_code(),
  reporter_id        uuid not null references public.profiles (id) on delete cascade,
  photo_path         text not null,
  latitude           double precision check (latitude between -90 and 90),
  longitude          double precision check (longitude between -180 and 180),
  landmark           text,
  purok              text not null,
  note               text not null default '',

  -- Resident's checklist answers
  reported_category  text not null
                     check (reported_category in ('clogged_drain', 'illegal_dumping', 'overflowing_bin', 'waterway_trash', 'other')),
  blockage           text not null default 'none' check (blockage in ('none', 'partial', 'full')),
  water_pooling      boolean not null default false,
  pile_size          text not null default 'small' check (pile_size in ('small', 'medium', 'large')),
  near_waterway      boolean not null default false,
  privacy_flag       boolean not null default false,

  -- AI image classification (CLIP, run in the official's browser)
  ai_category        text check (ai_category in ('clogged_drain', 'illegal_dumping', 'overflowing_bin', 'waterway_trash', 'other')),
  ai_is_waste        boolean,
  ai_confidence      real check (ai_confidence between 0 and 1),
  ai_scores          jsonb,
  ai_model           text,
  ai_status          text not null default 'pending' check (ai_status in ('pending', 'done', 'failed')),
  ai_checked_at      timestamptz,

  -- Rules-based auto-triage
  auto_urgency       smallint check (auto_urgency between 1 and 5),
  flood_risk         text check (flood_risk in ('low', 'medium', 'high')),
  triage_reason      text,

  -- Official's verified values
  category           text check (category in ('clogged_drain', 'illegal_dumping', 'overflowing_bin', 'waterway_trash', 'other')),
  urgency            smallint check (urgency between 1 and 5),
  draft_report       text,
  report_language    text not null default 'en' check (report_language in ('en', 'fil')),
  verified_by        uuid references public.profiles (id) on delete set null,
  verified_at        timestamptz,
  rejection_reason   text,

  status             text not null default 'submitted'
                     check (status in ('submitted', 'verified', 'scheduled', 'cleared', 'rejected')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint reports_location_present check (
    (latitude is not null and longitude is not null) or coalesce(trim(landmark), '') <> ''
  )
);

create index reports_status_idx      on public.reports (status);
create index reports_created_at_idx  on public.reports (created_at desc);
create index reports_reporter_id_idx on public.reports (reporter_id);

-- Every status change of a report (the timeline residents and officials see).
create table public.report_status_history (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.reports (id) on delete cascade,
  status      text not null check (status in ('submitted', 'verified', 'scheduled', 'cleared', 'rejected')),
  changed_by  uuid references public.profiles (id) on delete set null,
  note        text,
  created_at  timestamptz not null default now()
);
create index report_status_history_report_idx on public.report_status_history (report_id, created_at);

-- Each time an official changes the AI category or the rules' urgency (measures Goal 2).
create table public.triage_corrections (
  id              uuid primary key default gen_random_uuid(),
  report_id       uuid not null references public.reports (id) on delete cascade,
  field           text not null check (field in ('category', 'urgency')),
  source          text not null check (source in ('ai', 'rules')),
  auto_value      text,
  official_value  text not null,
  corrected_by    uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index triage_corrections_report_idx on public.triage_corrections (report_id);

-- One cleanup per report: schedule, crew, and the after photo.
create table public.cleanups (
  id                uuid primary key default gen_random_uuid(),
  report_id         uuid not null unique references public.reports (id) on delete cascade,
  scheduled_date    date not null,
  crew              text not null,
  after_photo_path  text,
  cleared_at        timestamptz,
  assigned_by       uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now()
);

-- One rating per cleared report, by the resident who reported it.
create table public.ratings (
  id           uuid primary key default gen_random_uuid(),
  report_id    uuid not null unique references public.reports (id) on delete cascade,
  resident_id  uuid not null references public.profiles (id) on delete cascade,
  score        smallint not null check (score between 1 and 5),
  comment      text,
  created_at   timestamptz not null default now()
);

-- Weekly summary for the barangay session (template filled from database counts).
create table public.weekly_summaries (
  id            uuid primary key default gen_random_uuid(),
  week_start    date not null,
  week_end      date not null,
  content       text not null,
  stats         jsonb not null default '{}'::jsonb,
  generated_by  uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  check (week_end >= week_start)
);

-- -----------------------------------------------------------------------------
-- 2. HELPER FUNCTIONS (SECURITY DEFINER so policies can check roles without
--    triggering RLS on profiles again, which would recurse)
-- -----------------------------------------------------------------------------

-- The role of the logged-in user, or null if not logged in / deactivated.
create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

-- True if the logged-in user is an active official or admin.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.my_role() in ('official', 'admin'), false)
$$;

-- True if the logged-in user is an active admin.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

-- -----------------------------------------------------------------------------
-- 3. TRIGGERS
-- -----------------------------------------------------------------------------

-- Keep reports.updated_at current.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

-- Every new sign-up gets a profile. The role is ALWAYS 'resident' here;
-- only an admin (through the service role) can promote someone to official.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, purok, contact_number, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'purok',
    new.raw_user_meta_data ->> 'contact_number',
    'resident'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users can edit their own name/purok/contact, but never their role or is_active.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and auth.uid() is not null                       -- SQL editor / migrations
     and coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Only an admin can change role or account status';
  end if;
  if new.id = auth.uid() and new.is_active = false and old.is_active = true then
    raise exception 'You cannot deactivate your own account';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- New reports from residents always start clean: no official values, no AI result,
-- and at most 5 reports per resident in 24 hours.
create or replace function public.prepare_new_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_count int;
begin
  select count(*) into recent_count
  from public.reports
  where reporter_id = new.reporter_id
    and created_at > now() - interval '24 hours';

  -- auth.uid() is null when run from the SQL editor (e.g. seed data), so skip there.
  if auth.uid() is not null and recent_count >= 5 then
    raise exception 'RATE_LIMIT: You can send at most 5 reports in 24 hours';
  end if;

  if auth.uid() is not null and not public.is_staff() then
    new.status := 'submitted';
    new.category := null;
    new.urgency := null;
    new.draft_report := null;
    new.verified_by := null;
    new.verified_at := null;
    new.rejection_reason := null;
    new.ai_category := null;
    new.ai_is_waste := null;
    new.ai_confidence := null;
    new.ai_scores := null;
    new.ai_model := null;
    new.ai_status := 'pending';
    new.ai_checked_at := null;
  end if;
  return new;
end;
$$;

create trigger reports_prepare_new
  before insert on public.reports
  for each row execute function public.prepare_new_report();

-- -----------------------------------------------------------------------------
-- 4. PUBLIC TRACKING (no login needed)
-- Returns only safe fields: no photo, no note, no reporter details.
-- -----------------------------------------------------------------------------
create or replace function public.track_report(code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'tracking_code', r.tracking_code,
    'status',        r.status,
    'category',      coalesce(r.category, r.reported_category),
    'purok',         r.purok,
    'created_at',    r.created_at,
    'scheduled_date', c.scheduled_date,
    'cleared_at',    c.cleared_at,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('status', h.status, 'created_at', h.created_at)
                       order by h.created_at)
      from public.report_status_history h
      where h.report_id = r.id
    ), '[]'::jsonb)
  )
  from public.reports r
  left join public.cleanups c on c.report_id = r.id
  where r.tracking_code = upper(trim(code))
$$;

grant execute on function public.track_report(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.reports               enable row level security;
alter table public.report_status_history enable row level security;
alter table public.triage_corrections    enable row level security;
alter table public.cleanups              enable row level security;
alter table public.ratings               enable row level security;
alter table public.weekly_summaries      enable row level security;

-- ---- profiles ----
-- Users can read their own profile.
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = auth.uid());
-- Officials and admins can read every profile (to see who reported or acted).
create policy "profiles: staff read all" on public.profiles
  for select to authenticated using (public.is_staff());
-- Users can update their own profile (the trigger blocks role/is_active changes).
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Admins can update any profile (edit officials, deactivate/reactivate).
create policy "profiles: admin update all" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- (No insert/delete policies: profiles are created by the sign-up trigger and
--  removed when the auth user is deleted.)

-- ---- reports ----
-- Residents can read only their own reports (and only while their account is active).
create policy "reports: read own" on public.reports
  for select to authenticated using (reporter_id = auth.uid() and public.my_role() is not null);
-- Officials and admins can read all reports.
create policy "reports: staff read all" on public.reports
  for select to authenticated using (public.is_staff());
-- Active users can create reports only under their own id.
create policy "reports: insert own" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid() and public.my_role() is not null);
-- Only officials and admins can update reports (verify, schedule, clear, reject).
create policy "reports: staff update" on public.reports
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
-- Residents can delete their own report only while it is still 'submitted'.
create policy "reports: delete own while submitted" on public.reports
  for delete to authenticated using (reporter_id = auth.uid() and status = 'submitted');
-- Admins can delete any report.
create policy "reports: admin delete" on public.reports
  for delete to authenticated using (public.is_admin());

-- ---- report_status_history ----
-- Residents can read the timeline of their own reports.
create policy "history: read own reports" on public.report_status_history
  for select to authenticated using (
    exists (select 1 from public.reports r where r.id = report_id and r.reporter_id = auth.uid())
  );
-- Officials and admins can read every timeline.
create policy "history: staff read all" on public.report_status_history
  for select to authenticated using (public.is_staff());
-- Residents can add only the first 'submitted' entry for their own report.
create policy "history: resident insert submitted" on public.report_status_history
  for insert to authenticated with check (
    status = 'submitted' and changed_by = auth.uid()
    and exists (select 1 from public.reports r where r.id = report_id and r.reporter_id = auth.uid())
  );
-- Officials and admins can add entries, always signed with their own id.
create policy "history: staff insert" on public.report_status_history
  for insert to authenticated with check (public.is_staff() and changed_by = auth.uid());
-- (No update/delete: the timeline is an audit log.)

-- ---- triage_corrections ----
-- Officials and admins can read the correction log.
create policy "corrections: staff read" on public.triage_corrections
  for select to authenticated using (public.is_staff());
-- Officials and admins can add corrections, signed with their own id.
create policy "corrections: staff insert" on public.triage_corrections
  for insert to authenticated with check (public.is_staff() and corrected_by = auth.uid());

-- ---- cleanups ----
-- Residents can see the cleanup schedule of their own reports.
create policy "cleanups: read own reports" on public.cleanups
  for select to authenticated using (
    exists (select 1 from public.reports r where r.id = report_id and r.reporter_id = auth.uid())
  );
-- Officials and admins can read all cleanups.
create policy "cleanups: staff read" on public.cleanups
  for select to authenticated using (public.is_staff());
-- Officials and admins can schedule cleanups.
create policy "cleanups: staff insert" on public.cleanups
  for insert to authenticated with check (public.is_staff());
-- Officials and admins can reschedule or mark cleanups cleared.
create policy "cleanups: staff update" on public.cleanups
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
-- Only admins can delete a cleanup record.
create policy "cleanups: admin delete" on public.cleanups
  for delete to authenticated using (public.is_admin());

-- ---- ratings ----
-- Residents can read their own ratings.
create policy "ratings: read own" on public.ratings
  for select to authenticated using (resident_id = auth.uid());
-- Officials and admins can read all ratings.
create policy "ratings: staff read" on public.ratings
  for select to authenticated using (public.is_staff());
-- Residents can rate their own report, only after it is cleared.
create policy "ratings: insert own cleared" on public.ratings
  for insert to authenticated with check (
    resident_id = auth.uid()
    and exists (select 1 from public.reports r
                where r.id = report_id and r.reporter_id = auth.uid() and r.status = 'cleared')
  );
-- Residents can edit their own rating.
create policy "ratings: update own" on public.ratings
  for update to authenticated using (resident_id = auth.uid()) with check (resident_id = auth.uid());
-- Residents can delete their own rating.
create policy "ratings: delete own" on public.ratings
  for delete to authenticated using (resident_id = auth.uid());

-- ---- weekly_summaries ----
-- Officials and admins can read weekly summaries.
create policy "summaries: staff read" on public.weekly_summaries
  for select to authenticated using (public.is_staff());
-- Only admins can create summaries.
create policy "summaries: admin insert" on public.weekly_summaries
  for insert to authenticated with check (public.is_admin() and generated_by = auth.uid());
-- Only admins can delete summaries.
create policy "summaries: admin delete" on public.weekly_summaries
  for delete to authenticated using (public.is_admin());

-- -----------------------------------------------------------------------------
-- 6. STORAGE: private bucket for before/after photos
-- Path format: {reporter_user_id}/{report_id}/before.jpg | after.jpg
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Residents can upload photos only into their own folder.
create policy "photos: upload own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );
-- Officials and admins can upload after photos into any report folder.
create policy "photos: staff upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'report-photos' and public.is_staff());
-- Residents can view photos in their own folder.
create policy "photos: read own folder" on storage.objects
  for select to authenticated using (
    bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );
-- Officials and admins can view all report photos.
create policy "photos: staff read" on storage.objects
  for select to authenticated using (bucket_id = 'report-photos' and public.is_staff());
-- Officials and admins can replace photos (re-upload an after photo).
create policy "photos: staff update" on storage.objects
  for update to authenticated using (bucket_id = 'report-photos' and public.is_staff());
-- Residents can delete photos in their own folder (when deleting a submitted report).
create policy "photos: delete own folder" on storage.objects
  for delete to authenticated using (
    bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );
-- Admins can delete any report photo.
create policy "photos: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'report-photos' and public.is_admin());
