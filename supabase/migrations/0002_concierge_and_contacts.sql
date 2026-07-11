-- ============================================================
-- 0002 — Admin-mediated concierge workflow + contact privacy fix
-- Run this after 0001_init.sql.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Move `phone` off `profiles` into its own access-controlled table.
--
-- Why: the 0001 policy "profiles: anyone reads verified worker names"
-- grants row-level SELECT on the whole `profiles` row (not just full_name)
-- to anyone browsing verified workers — including `phone`. RLS is row-level,
-- not column-level, so that policy was quietly leaking phone numbers.
-- Splitting phone into its own table with its own (tighter) policy is the
-- correct fix: `profiles` stays safe to broadly expose, `contact_info`
-- never is. Only the owner and admins can read it.
-- ------------------------------------------------------------
create table if not exists contact_info (
  id uuid primary key references profiles(id) on delete cascade,
  phone text,
  updated_at timestamptz not null default now()
);

insert into contact_info (id, phone)
select id, phone from profiles where phone is not null
on conflict (id) do nothing;

alter table profiles drop column if exists phone;

alter table contact_info enable row level security;

create policy "contact_info: read own" on contact_info
  for select using (id = auth.uid());

create policy "contact_info: upsert own" on contact_info
  for insert with check (id = auth.uid());

create policy "contact_info: update own" on contact_info
  for update using (id = auth.uid());

create policy "contact_info: admin full access" on contact_info
  for all using (public.is_admin());

-- Signup trigger now writes phone here instead of profiles.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'employer'),
    coalesce(new.raw_user_meta_data->>'full_name', 'New User')
  );

  if new.raw_user_meta_data->>'phone' is not null then
    insert into public.contact_info (id, phone) values (new.id, new.raw_user_meta_data->>'phone');
  end if;

  if coalesce(new.raw_user_meta_data->>'role', 'employer') = 'worker' then
    insert into public.worker_profiles (id) values (new.id);
  end if;

  return new;
end;
$$;

-- ------------------------------------------------------------
-- 2) Concierge hire workflow.
-- Old flow: employer hires -> pays -> chat opens, fully self-service.
-- New flow: employer hires -> ADMIN calls the worker to confirm they're
-- genuinely available -> only then does the employer get asked to pay ->
-- chat opens. `admin_notes` is where the admin logs what was said on
-- those calls, for their own reference.
-- ------------------------------------------------------------
alter table hires drop constraint if exists hires_status_check;
alter table hires add constraint hires_status_check
  check (status in ('requested', 'worker_confirmed', 'worker_declined', 'active', 'ended'));

alter table hires add column if not exists admin_notes text;

-- Admins need to update hires (flip status), not just read them.
create policy "hires: admin full access" on hires
  for all using (public.is_admin());
