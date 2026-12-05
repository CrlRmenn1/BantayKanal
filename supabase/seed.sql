-- =============================================================================
-- Bantay Kanal — sample data for testing
--
-- HOW TO USE: first sign up at least one resident account in the app, then run
-- this file in the Supabase SQL editor. It attaches 8 sample reports (around
-- Panabo City) to the oldest resident account, in every status.
-- Sample photos point to a file that does not exist, so the app shows
-- "Photo unavailable" for them. That is expected.
-- =============================================================================
do $$
declare
  resident uuid;
  staff    uuid;
  r        record;
begin
  select id into resident from public.profiles where role = 'resident' order by created_at limit 1;
  if resident is null then
    raise exception 'Sign up a resident account in the app first, then run this seed.';
  end if;
  select id into staff from public.profiles where role in ('admin', 'official') order by created_at limit 1;

  for r in
    select * from (values
      -- purok,     landmark,                        lat,      lng,       category,          blockage,  pooling, pile,     near_wtr, urg, risk,     status,      days_ago
      ('Purok 1', 'Beside the chapel, main road',    7.30812, 125.68321, 'clogged_drain',   'full',    true,    'medium', true,     5,   'high',   'submitted', 0),
      ('Purok 1', 'Beside the chapel, main road',    7.30815, 125.68318, 'clogged_drain',   'partial', false,   'medium', true,     4,   'high',   'verified',  2),
      ('Purok 1', 'Corner store near the chapel',    7.30820, 125.68330, 'illegal_dumping', 'none',    false,   'large',  true,     3,   'medium', 'scheduled', 4),
      ('Purok 2', 'Creek behind the elementary school', 7.31205, 125.68790, 'waterway_trash', 'partial', true,  'large',  true,     4,   'high',   'cleared',   9),
      ('Purok 3', 'Covered court',                   7.30410, 125.67950, 'overflowing_bin', 'none',    false,   'medium', false,    2,   'low',    'verified',  5),
      ('Purok 3', 'Vacant lot near the rice field',  7.30380, 125.67910, 'illegal_dumping', 'none',    false,   'large',  false,    2,   'low',    'submitted', 1),
      ('Purok 4', 'Bridge along the national highway', 7.29870, 125.68640, 'waterway_trash', 'full',   true,    'large',  true,     5,   'high',   'scheduled', 3),
      ('Purok 5', 'Basketball court',                7.30050, 125.69110, 'other',           'none',    false,   'small',  false,    1,   'low',    'rejected',  6)
    ) as t(purok, landmark, lat, lng, category, blockage, pooling, pile, near_wtr, urg, risk, status, days_ago)
  loop
    with ins as (
      insert into public.reports (
        reporter_id, photo_path, latitude, longitude, landmark, purok, note,
        reported_category, blockage, water_pooling, pile_size, near_waterway,
        auto_urgency, flood_risk, triage_reason,
        category, urgency, status, verified_by, verified_at, rejection_reason,
        created_at
      ) values (
        resident, resident || '/seed/before.jpg', r.lat, r.lng, r.landmark, r.purok,
        'Sample report for testing (' || r.category || ').',
        r.category, r.blockage, r.pooling, r.pile, r.near_wtr,
        r.urg, r.risk, 'Seed data.',
        case when r.status in ('verified', 'scheduled', 'cleared') then r.category end,
        case when r.status in ('verified', 'scheduled', 'cleared') then r.urg end,
        r.status,
        case when r.status in ('verified', 'scheduled', 'cleared') then staff end,
        case when r.status in ('verified', 'scheduled', 'cleared') then now() - make_interval(days => r.days_ago) + interval '3 hours' end,
        case when r.status = 'rejected' then 'Photo does not show waste.' end,
        now() - make_interval(days => r.days_ago)
      ) returning id, created_at
    )
    insert into public.report_status_history (report_id, status, changed_by, note, created_at)
    select ins.id, s.status, s.who, s.note, ins.created_at + s.offs
    from ins,
    lateral (values
      ('submitted', resident, 'Report submitted', interval '0'),
      ('verified',  staff,    'Verified by official', interval '3 hours'),
      ('scheduled', staff,    'Cleanup scheduled', interval '1 day'),
      ('cleared',   staff,    'Cleared with after photo', interval '2 days'),
      ('rejected',  staff,    'Photo does not show waste.', interval '3 hours')
    ) as s(status, who, note, offs)
    where s.status = 'submitted'
       or (r.status = 'rejected' and s.status = 'rejected')
       or (r.status <> 'rejected' and array_position(array['submitted','verified','scheduled','cleared'], s.status)
           <= array_position(array['submitted','verified','scheduled','cleared'], r.status));
  end loop;

  -- Cleanups for scheduled / cleared reports
  insert into public.cleanups (report_id, scheduled_date, crew, after_photo_path, cleared_at, assigned_by)
  select id, (created_at + interval '2 days')::date, 'Barangay Environment Committee crew',
         case when status = 'cleared' then reporter_id || '/seed/after.jpg' end,
         case when status = 'cleared' then created_at + interval '2 days' end,
         staff
  from public.reports
  where reporter_id = resident and status in ('scheduled', 'cleared') and triage_reason = 'Seed data.'
  on conflict (report_id) do nothing;

  -- A rating on the cleared report
  insert into public.ratings (report_id, resident_id, score, comment)
  select id, resident, 5, 'Quick response, salamat!'
  from public.reports
  where reporter_id = resident and status = 'cleared' and triage_reason = 'Seed data.'
  on conflict (report_id) do nothing;
end $$;
