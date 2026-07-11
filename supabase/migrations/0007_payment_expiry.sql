-- ============================================================
-- 0007 — The Ksh unlock fee only buys 24 hours of chat access. After that,
-- if the conversation's gone quiet, the hire re-locks and the employer has
-- to pay again to keep talking. An active back-and-forth keeps extending
-- itself indefinitely — it only expires after 24h with zero new messages.
--
-- Every existing code path that sets `hires.payment_status = 'paid'`
-- (mpesa-callback, the admin/settings "payments off" skip paths, the
-- migration 0006 auto-confirm trigger) is left completely untouched: a
-- generic trigger below stamps `paid_at` off of `payment_status` itself,
-- so nothing that already writes that column needs to change.
-- ============================================================
alter table hires add column if not exists paid_at timestamptz;

create or replace function public.stamp_hire_paid_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.payment_status = 'paid' and (old is null or old.payment_status is distinct from 'paid') then
    new.paid_at := now();
  elsif new.payment_status <> 'paid' then
    new.paid_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists hires_stamp_paid_at on hires;
create trigger hires_stamp_paid_at
  before insert or update on hires
  for each row execute procedure public.stamp_hire_paid_at();

-- Backfill paid_at for hires that are already paid, so existing paid hires
-- don't sit with a null paid_at (which the expiry job would otherwise
-- never touch) — best-effort using the hire's own created_at since we
-- don't have the real payment time for pre-existing rows.
update hires set paid_at = created_at where payment_status = 'paid' and paid_at is null;

-- Speeds up the "any recent message on this hire?" check the expiry job
-- below runs for every paid hire.
create index if not exists messages_hire_id_created_at_idx on messages (hire_id, created_at);

create or replace function public.expire_stale_paid_hires()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update hires h
  set payment_status = 'unpaid', status = 'worker_confirmed'
  where h.payment_status = 'paid'
    and h.status = 'active'
    and h.paid_at is not null
    and h.paid_at <= now() - interval '24 hours'
    and not exists (
      select 1 from messages m
      where m.hire_id = h.id
        and m.created_at >= now() - interval '24 hours'
    );
end;
$$;

revoke all on function public.expire_stale_paid_hires() from public;

-- Requires the pg_cron extension. On Supabase this is enabled per-project
-- under Database > Extensions (or `create extension pg_cron;` if your
-- plan allows running it directly) — if it's not enabled yet, everything
-- else in this migration still applies fine; only this scheduling step
-- will need to be re-run once pg_cron is on.
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'expire-stale-paid-hires') then
      perform cron.unschedule('expire-stale-paid-hires');
    end if;
    perform cron.schedule('expire-stale-paid-hires', '*/15 * * * *', 'select public.expire_stale_paid_hires();');
  end if;
end;
$$;
