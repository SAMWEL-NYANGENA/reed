-- ============================================================
-- 0006 — Skip the manual admin call when a worker has already told us
-- they're available (see the `is_available` toggle from migration 0005).
--
-- The employer's insert still has to satisfy "hires: employer inserts own"
-- exactly as before (status = 'requested', payment_status = 'unpaid') — we
-- don't touch that policy or mutate the row pre-insert, since RLS's WITH
-- CHECK evaluates the final row a BEFORE trigger would produce and this
-- keeps that check trivially true regardless of trigger ordering.
--
-- Instead, an AFTER INSERT trigger immediately follows up with a plain
-- UPDATE — the same mechanism migration 0004's payment-sync trigger
-- already uses to write to `hires` despite employers having no UPDATE
-- policy on that table (a SECURITY DEFINER function owned by the table
-- owner bypasses RLS). Because it's a real UPDATE, the existing
-- `hires_post_contact_reveal` trigger (0004) fires normally when this
-- flips payment_status to 'paid' — no changes needed there.
--
-- If the worker is available:
--   - payments are on  -> 'worker_confirmed' (employer can pay immediately)
--   - payments are off -> 'active' / 'paid'  (chat opens immediately, same
--     as the existing "payments off" skip-payment path elsewhere)
-- If the worker is NOT available, the row is left as 'requested' so an
-- admin still calls to confirm, exactly as before.
-- ============================================================
create or replace function public.auto_confirm_available_worker()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  worker_available boolean;
  payments_on boolean;
begin
  select is_available into worker_available from worker_profiles where id = new.worker_id;
  select payments_enabled into payments_on from app_settings where id = 1;

  if coalesce(worker_available, false) then
    if coalesce(payments_on, true) then
      update hires set status = 'worker_confirmed' where id = new.id;
    else
      update hires set status = 'active', payment_status = 'paid' where id = new.id;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists hires_auto_confirm_available_worker on hires;
create trigger hires_auto_confirm_available_worker
  after insert on hires
  for each row execute procedure public.auto_confirm_available_worker();
