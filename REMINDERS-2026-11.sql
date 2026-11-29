-- =====================================================================
-- Foundations of Academic Presentations: automatic deadline reminders
--
-- Run ONCE in Supabase -> SQL Editor. Safe to run again.
--
-- Lets a teacher switch on automatic email reminders for a class. When
-- on, students who have NOT yet recorded an activity are emailed about
-- 48 hours and again about 24 hours before its deadline.
--
-- Who may do what
--   * the class teacher and administrators: switch reminders on or off,
--     and see which reminders went out
--   * the server (service role) records each reminder it sends, so no
--     student is ever emailed the same reminder twice
-- =====================================================================

create table if not exists reminder_settings (
  section_id uuid primary key references sections(id) on delete cascade,
  enabled    boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists reminders_sent (
  section_id uuid not null references sections(id) on delete cascade,
  lesson_id  uuid not null references lessons(id)  on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  kind       text not null check (kind in ('48h', '24h')),
  sent_at    timestamptz not null default now(),
  primary key (section_id, lesson_id, student_id, kind)
);

alter table reminder_settings enable row level security;
alter table reminders_sent    enable row level security;
revoke all on reminder_settings, reminders_sent from anon;
grant select, insert, update on reminder_settings to authenticated;
grant select on reminders_sent to authenticated;

drop policy if exists reminder_settings_read on reminder_settings;
create policy reminder_settings_read on reminder_settings for select to authenticated
  using (teaches_section(section_id) or is_admin());

drop policy if exists reminder_settings_insert on reminder_settings;
create policy reminder_settings_insert on reminder_settings for insert to authenticated
  with check (teaches_section(section_id) or is_admin());

drop policy if exists reminder_settings_update on reminder_settings;
create policy reminder_settings_update on reminder_settings for update to authenticated
  using (teaches_section(section_id) or is_admin())
  with check (teaches_section(section_id) or is_admin());

drop policy if exists reminders_sent_read on reminders_sent;
create policy reminders_sent_read on reminders_sent for select to authenticated
  using (teaches_section(section_id) or is_admin());

-- tell the API about the new tables straight away
notify pgrst, 'reload schema';
