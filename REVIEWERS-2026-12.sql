-- =====================================================================
-- Peer reviewers: at most two per recording
-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Safe to run again.
--
-- The site already stops a student choosing a third classmate. This makes
-- the database refuse it too. Recordings already shared with more than two
-- classmates are left as they are; the Submission tracker shows two.
-- =====================================================================

create or replace function limit_peer_reviewers() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from submission_shares where submission_id = new.submission_id) >= 2 then
    raise exception 'A recording can have at most 2 peer reviewers';
  end if;
  return new;
end $$;

drop trigger if exists submission_shares_limit on submission_shares;
create trigger submission_shares_limit
  before insert on submission_shares
  for each row execute function limit_peer_reviewers();
