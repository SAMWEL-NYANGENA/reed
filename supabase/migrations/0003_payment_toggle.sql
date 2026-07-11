-- ============================================================
-- 0003 — Global payment on/off switch + payments->hires auto-sync
-- Run this after 0002_concierge_and_contacts.sql.
--
-- Context: `payments` rows are meant to be the only thing that unlocks a
-- hire's chat, but the actual unlock (`hires.payment_status = 'paid'`) was
-- only ever written by the mpesa-callback Edge Function, by hand. Seeding
-- or editing `payments` directly (e.g. mock/test data) never touched
-- `hires`, so the chat stayed locked even with a "completed" payment on
-- file. This migration makes that sync a DB-level guarantee instead of
-- something only one code path remembers to do, and adds an admin-controlled
-- switch to skip payment collection entirely.
-- ============================================================

-- ------------------------------------------------------------
-- 1) payments -> hires sync trigger
-- Whenever a payment is marked completed (by the real mpesa-callback, or by
-- hand in Studio/SQL for testing), the linked hire is unlocked automatically.
-- ------------------------------------------------------------
create or replace function public.sync_hire_on_payment_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'completed' then
    update hires
    set payment_status = 'paid',
        status = case when status in ('ended', 'worker_declined') then status else 'active' end
    where id = new.hire_id;
  end if;
  return new;
end;
$$;

drop trigger if exists payments_sync_hire on payments;
create trigger payments_sync_hire
  after insert or update on payments
  for each row execute procedure public.sync_hire_on_payment_completed();

-- ------------------------------------------------------------
-- 2) Global settings table — single row, admin-editable.
-- `payments_enabled = false` means the concierge flow skips straight from
-- "worker confirmed available" to an open, unpaid chat (see AdminHires.tsx).
-- ------------------------------------------------------------
create table if not exists app_settings (
  id smallint primary key default 1 check (id = 1), -- singleton row
  payments_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into app_settings (id, payments_enabled)
values (1, true)
on conflict (id) do nothing;

alter table app_settings enable row level security;

-- No sensitive data here — every signed-in user needs to read the flag
-- client-side (e.g. to know whether to show a "Pay" button).
create policy "app_settings: anyone signed in reads" on app_settings
  for select using (auth.uid() is not null);

create policy "app_settings: admin updates" on app_settings
  for update using (public.is_admin());
