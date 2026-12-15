-- =====================================================================
-- IELTS Speaking Studio (December 2026)
--
-- Run ONCE in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again: every step checks first, and it deletes no data.
--
-- What it does
--   1. Adds a second course, "IELTS Speaking Practice", to the academy.
--      Teachers open classes for it the usual way (My classes -> Open a
--      class -> choose the course), and students join by the class link.
--   2. Adds the ielts_attempts table: one row per timed practice (a part,
--      a full mock test or a quick drill), holding the script, the timing,
--      the AI coach's feedback and the teacher's pronunciation band.
--      Nothing here touches the presentations course, its gradebook or
--      its marks.
--   3. Opens a test class of the new course, "IELTS-TEST", and puts the
--      first administrator in it, so the whole student path can be
--      tried before any student joins. (It has its own name so it cannot
--      clash with the presentations course's TEST class.)
--
-- Recordings go in the existing private "recordings" bucket, in the
-- class's own folder, so the rules already in place apply to them.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. THE COURSE
-- ---------------------------------------------------------------------

insert into courses (owner_id, title, slug, summary, published)
select id,
       'IELTS Speaking Practice',
       'ielts-speaking',
       'Timed IELTS Speaking practice: each part on its own, full mock tests '
       'and quick daily drills. Your answers become a script, and the AI '
       'coach shows what it takes to reach band 8 and 9.',
       true
from   profiles
where  role = 'admin'
  and  not exists (select 1 from courses where slug = 'ielts-speaking')
order  by created_at
limit  1;

-- ---------------------------------------------------------------------
-- 2. THE ATTEMPTS
-- ---------------------------------------------------------------------

create table if not exists ielts_attempts (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null default auth.uid() references profiles(id) on delete cascade,
  section_id       uuid not null references sections(id) on delete cascade,
  mode             text not null check (mode in ('part1', 'part2', 'part3', 'mock', 'drill')),
  topic            text check (topic is null or length(topic) <= 200),
  -- the questions and the student's answers, in order:
  -- [{ part, kind, prompt, answer, seconds, card? }]
  items            jsonb not null default '[]'::jsonb,
  transcript       text check (transcript is null or length(transcript) <= 40000),
  notes            text check (notes is null or length(notes) <= 2000),
  duration_seconds int check (duration_seconds is null or duration_seconds between 0 and 3600),
  file_path        text,
  -- written only by the website's server (the AI coach)
  feedback         jsonb,
  feedback_way     text check (feedback_way is null or feedback_way in ('pasted', 'auto')),
  feedback_at      timestamptz,
  -- the teacher listens for pronunciation, which a script cannot show
  teacher_pron     smallint check (teacher_pron is null or teacher_pron between 1 and 9),
  teacher_comment  text check (teacher_comment is null or length(teacher_comment) <= 2000),
  teacher_id       uuid references profiles(id) on delete set null,
  teacher_at       timestamptz,
  created_at       timestamptz not null default now()
);

-- whether the signed-in user is an active student of a class
-- (the same helper DEADLINES-2026-10.sql adds; repeated so this file stands alone)
create or replace function enrolled_in(sec uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from enrolments e
    where e.section_id = sec and e.student_id = auth.uid() and e.status = 'active')
$$;
revoke execute on function enrolled_in(uuid) from public, anon;
grant  execute on function enrolled_in(uuid) to authenticated;

-- whether a class belongs to the IELTS Speaking course
create or replace function is_ielts_section(sec uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from sections s join courses c on c.id = s.course_id
    where s.id = sec and c.slug = 'ielts-speaking')
$$;
revoke execute on function is_ielts_section(uuid) from public, anon;
grant  execute on function is_ielts_section(uuid) to authenticated;

create index if not exists ielts_attempts_student on ielts_attempts (student_id, created_at desc);
create index if not exists ielts_attempts_section on ielts_attempts (section_id, created_at desc);

-- Students may not change anything after saving. Teachers may only add
-- their pronunciation band and comment; the student's words, the timing
-- and the AI feedback stay exactly as they were.
create or replace function ielts_attempts_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- the server key (AI coach) may write the feedback columns
  if auth.uid() is null then return new; end if;
  new.id               := old.id;
  new.student_id       := old.student_id;
  new.section_id       := old.section_id;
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

drop trigger if exists ielts_attempts_guard on ielts_attempts;
create trigger ielts_attempts_guard before update on ielts_attempts
  for each row execute function ielts_attempts_guard();

alter table ielts_attempts enable row level security;
revoke all on ielts_attempts from anon;
grant select, insert, update, delete on ielts_attempts to authenticated;

drop policy if exists ielts_read on ielts_attempts;
create policy ielts_read on ielts_attempts for select to authenticated
  using (student_id = auth.uid() or teaches_section(section_id) or is_admin());

-- a student saves into an IELTS class they belong to, and only as
-- themselves; no feedback can be written this way
drop policy if exists ielts_insert on ielts_attempts;
create policy ielts_insert on ielts_attempts for insert to authenticated
  with check (
    student_id = auth.uid()
    and enrolled_in(section_id)
    and is_ielts_section(section_id)
    and feedback is null and feedback_way is null and feedback_at is null
    and teacher_pron is null and teacher_comment is null);

drop policy if exists ielts_teacher_update on ielts_attempts;
create policy ielts_teacher_update on ielts_attempts for update to authenticated
  using (teaches_section(section_id) or is_admin())
  with check (teaches_section(section_id) or is_admin());

-- practice is practice: a student may delete their own attempts
drop policy if exists ielts_delete on ielts_attempts;
create policy ielts_delete on ielts_attempts for delete to authenticated
  using (student_id = auth.uid() or is_admin());

-- ---------------------------------------------------------------------
-- 3. A TEST CLASS (IELTS-TEST), AND YOU IN IT
-- ---------------------------------------------------------------------

insert into sections (course_id, teacher_id, number, term)
select c.id, p.id, 'IELTS-TEST', 'Trial'
from   courses c
cross  join (select id from profiles where role = 'admin' order by created_at limit 1) p
where  c.slug = 'ielts-speaking'
  and  not exists (
         select 1 from sections s
         where s.course_id = c.id and s.number = 'IELTS-TEST' and s.term = 'Trial');

insert into enrolments (section_id, student_id)
select s.id, p.id
from   sections s
join   courses c on c.id = s.course_id
cross  join (select id from profiles where role = 'admin' order by created_at limit 1) p
where  c.slug = 'ielts-speaking'
  and  s.number = 'IELTS-TEST'
  and  not exists (
         select 1 from enrolments e
         where e.section_id = s.id and e.student_id = p.id);

commit;

-- tell the API about the new table straight away
notify pgrst, 'reload schema';

-- =====================================================================
-- Check: one row for the course, and the test class's join link.
-- =====================================================================

select c.title, '/join/' || s.invite_code as test_class_join_link
from   courses c
left   join sections s on s.course_id = c.id and s.number = 'IELTS-TEST'
where  c.slug = 'ielts-speaking';
