-- ============================================================
-- 0005 — Worker availability toggle. Workers can mark themselves
-- unavailable; only verified AND available workers should be visible to
-- employers in Browse. The worker's own read/update policies are
-- unaffected (id = auth.uid() already covers this column), so no new
-- policy is needed there — only the "anyone reads verified" policy needs
-- the extra condition.
-- ============================================================
alter table worker_profiles add column if not exists is_available boolean not null default true;

drop policy if exists "worker_profiles: anyone reads verified" on worker_profiles;
create policy "worker_profiles: anyone reads verified" on worker_profiles
  for select using (verification_status = 'verified' and is_available = true);
