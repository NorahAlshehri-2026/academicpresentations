-- =====================================================================
-- IELTS Speaking: assigned mock tasks with deadlines (December 2026)
--
-- Run ONCE in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Run it after IELTS-SPEAKING-2026-12.sql. Safe to run again.
--
-- What it does
--   1. Adds ielts_tasks: a task the teacher (or an administrator) sets for
--      one IELTS class: which practice (Part 1, 2, 3 or a full mock test),
--      an optional Part 2 topic, a deadline and a short note.
--   2. Adds task_id to ielts_attempts, so a practice started from a task is
--      counted for it. A practice recorded after the deadline is still
--      saved; the class page shows it as Late.
--
-- Who may do what
--   * the class teacher and administrators: set, change and remove tasks
--   * students in the class: see their own class's tasks
-- =====================================================================

begin;

create table if not exists ielts_tasks (
  id          uuid primary key default gen_random_uuid(),
  section_id  uuid not null references sections(id) on delete cascade,
  mode        text not null check (mode in ('part1', 'part2', 'part3', 'mock')),
  card_id     text check (card_id is null or length(card_id) <= 80),
  title       text not null check (length(title) between 1 and 120),
  note        text check (note is null or length(note) <= 300),
  due_at      timestamptz not null,
  created_by  uuid default auth.uid() references profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists ielts_tasks_section on ielts_tasks (section_id, due_at);

alter table ielts_tasks enable row level security;
revoke all on ielts_tasks from anon;
grant select, insert, update, delete on ielts_tasks to authenticated;

drop policy if exists ielts_tasks_read on ielts_tasks;
create policy ielts_tasks_read on ielts_tasks for select to authenticated
  using (teaches_section(section_id) or is_admin() or enrolled_in(section_id));

drop policy if exists ielts_tasks_insert on ielts_tasks;
create policy ielts_tasks_insert on ielts_tasks for insert to authenticated
  with check ((teaches_section(section_id) or is_admin()) and is_ielts_section(section_id));

drop policy if exists ielts_tasks_update on ielts_tasks;
create policy ielts_tasks_update on ielts_tasks for update to authenticated
  using (teaches_section(section_id) or is_admin())
  with check (teaches_section(section_id) or is_admin());

drop policy if exists ielts_tasks_delete on ielts_tasks;
create policy ielts_tasks_delete on ielts_tasks for delete to authenticated
  using (teaches_section(section_id) or is_admin());

-- ---------------------------------------------------------------------
-- link a practice to the task it was done for
-- ---------------------------------------------------------------------

alter table ielts_attempts
  add column if not exists task_id uuid references ielts_tasks(id) on delete set null;
create index if not exists ielts_attempts_task on ielts_attempts (task_id);

-- a task of the same class only
create or replace function ielts_task_in_section(t uuid, sec uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select t is null or exists (select 1 from ielts_tasks k where k.id = t and k.section_id = sec)
$$;
revoke execute on function ielts_task_in_section(uuid, uuid) from public, anon;
grant  execute on function ielts_task_in_section(uuid, uuid) to authenticated;

drop policy if exists ielts_insert on ielts_attempts;
create policy ielts_insert on ielts_attempts for insert to authenticated
  with check (
    student_id = auth.uid()
    and enrolled_in(section_id)
    and is_ielts_section(section_id)
    and ielts_task_in_section(task_id, section_id)
    and feedback is null and feedback_way is null and feedback_at is null
    and teacher_pron is null and teacher_comment is null);

-- the same guard as before, now also keeping task_id as the student saved it
create or replace function ielts_attempts_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  new.id               := old.id;
  new.student_id       := old.student_id;
  new.section_id       := old.section_id;
  new.task_id          := old.task_id;
  new.mode             := old.mode;
  new.topic            := old.topic;
  new.items            := old.items;
  new.transcript       := old.transcript;
  new.notes            := old.notes;
  new.duration_seconds := old.duration_seconds;
  new.file_path        := old.file_path;
  new.feedback         := old.feedback;
  new.feedback_way     := old.feedback_way;
  new.feedback_at      := old.feedback_at;
  new.created_at       := old.created_at;
  new.teacher_id       := auth.uid();
  new.teacher_at       := now();
  return new;
end $$;

commit;

notify pgrst, 'reload schema';
