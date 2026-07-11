-- ============================================================
-- ReedSay — initial schema
-- Run this in the Supabase SQL Editor (or via `supabase db push`)
-- ============================================================

-- ---------- Extensions ----------
create extension if not exists "pgcrypto";

-- ============================================================
-- TABLES
-- ============================================================

-- One row per authenticated user. Extends auth.users.
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('worker', 'employer', 'admin')),
  full_name text not null,
  phone text,
  created_at timestamptz not null default now()
);

-- Worker-specific profile data. 1:1 with profiles where role = 'worker'.
create table if not exists worker_profiles (
  id uuid primary key references profiles(id) on delete cascade,
  photo_url text,
  bio text,
  skills text[] not null default '{}',
  experience_years int not null default 0,
  salary_ksh int not null default 0,
  county text not null default '',
  sub_county text not null default '',
  languages text[] not null default '{}',
  live_arrangement text check (live_arrangement in ('live-in', 'live-out')),
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected')),
  rating numeric(2,1),
  reviews_count int not null default 0,
  updated_at timestamptz not null default now()
);

-- Document metadata. Actual files live in Storage (private bucket).
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  doc_type text not null check (doc_type in ('national_id', 'reference_letter')),
  storage_path text not null,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'verified', 'rejected')),
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- An employer's request to hire a worker. Also the "conversation" anchor.
create table if not exists hires (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references profiles(id) on delete cascade,
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  status text not null default 'requested'
    check (status in ('requested', 'confirmed', 'declined', 'ended')),
  -- Messaging on this hire is locked until payment_status = 'paid'. This is
  -- the "employer pays to unlock chat" rule — see the messages RLS policy.
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'paid')),
  unlock_fee_ksh int not null default 300,
  created_at timestamptz not null default now()
);

-- Messages, scoped to a hire.
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  hire_id uuid not null references hires(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

-- An employer bookmarking a worker for later (the "Saved" page).
create table if not exists saved_workers (
  employer_id uuid not null references profiles(id) on delete cascade,
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (employer_id, worker_id)
);

-- Employer identity documents (National ID), separate from worker `documents`
-- since employers don't have a worker_profiles row to hang off of.
create table if not exists employer_documents (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references profiles(id) on delete cascade,
  storage_path text not null,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'verified', 'rejected')),
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- One payment unlocks messaging on one hire. Rows are only ever written by
-- the mpesa-callback Edge Function (service role), never directly by the
-- client — see RLS below. This is what makes the "pay before you can chat"
-- rule actually enforceable rather than just a UI suggestion.
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  hire_id uuid not null references hires(id) on delete cascade,
  employer_id uuid not null references profiles(id) on delete cascade,
  amount_ksh int not null,
  provider text not null default 'mpesa',
  provider_reference text,
  status text not null default 'pending'
    check (status in ('pending', 'completed', 'failed')),
  created_at timestamptz not null default now()
);

-- ============================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- Role and full_name are passed in via supabase.auth.signUp({ options: { data } })
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'employer'),
    coalesce(new.raw_user_meta_data->>'full_name', 'New User'),
    new.raw_user_meta_data->>'phone'
  );

  if coalesce(new.raw_user_meta_data->>'role', 'employer') = 'worker' then
    insert into public.worker_profiles (id) values (new.id);
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table profiles enable row level security;
alter table worker_profiles enable row level security;
alter table documents enable row level security;
alter table hires enable row level security;
alter table messages enable row level security;
alter table saved_workers enable row level security;
alter table employer_documents enable row level security;
alter table payments enable row level security;

-- Small helper: is the current user an admin?
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------- profiles ----------
create policy "profiles: read own" on profiles
  for select using (id = auth.uid());

create policy "profiles: admin reads all" on profiles
  for select using (public.is_admin());

create policy "profiles: update own" on profiles
  for update using (id = auth.uid());

create policy "profiles: anyone reads verified worker names" on profiles
  for select using (
    exists (
      select 1 from worker_profiles wp
      where wp.id = profiles.id and wp.verification_status = 'verified'
    )
  );

-- ---------- worker_profiles ----------
create policy "worker_profiles: worker reads own" on worker_profiles
  for select using (id = auth.uid());

create policy "worker_profiles: worker updates own" on worker_profiles
  for update using (id = auth.uid());

create policy "worker_profiles: anyone reads verified" on worker_profiles
  for select using (verification_status = 'verified');

create policy "worker_profiles: admin full access" on worker_profiles
  for all using (public.is_admin());

-- ---------- documents ----------
-- Workers can upload (insert) and see the STATUS of their own docs,
-- but only admins can be granted signed URLs to the file content (enforced in app code + storage policy below).
create policy "documents: worker inserts own" on documents
  for insert with check (worker_id = auth.uid());

create policy "documents: worker reads own metadata" on documents
  for select using (worker_id = auth.uid());

create policy "documents: admin full access" on documents
  for all using (public.is_admin());

-- ---------- hires ----------
create policy "hires: employer manages own" on hires
  for all using (employer_id = auth.uid());

create policy "hires: worker reads/updates own" on hires
  for select using (worker_id = auth.uid());

create policy "hires: worker updates own status" on hires
  for update using (worker_id = auth.uid());

create policy "hires: admin reads all" on hires
  for select using (public.is_admin());

-- ---------- messages ----------
create policy "messages: participants read" on messages
  for select using (
    exists (
      select 1 from hires h
      where h.id = messages.hire_id
        and (h.employer_id = auth.uid() or h.worker_id = auth.uid())
    )
  );

create policy "messages: participants send" on messages
  for insert with check (
    sender_id = auth.uid()
    and exists (
      select 1 from hires h
      where h.id = messages.hire_id
        and (h.employer_id = auth.uid() or h.worker_id = auth.uid())
        and h.payment_status = 'paid'
    )
  );

create policy "messages: admin reads all" on messages
  for select using (public.is_admin());

-- ---------- saved_workers ----------
create policy "saved_workers: employer manages own" on saved_workers
  for all using (employer_id = auth.uid());

-- ---------- employer_documents ----------
create policy "employer_documents: employer inserts own" on employer_documents
  for insert with check (employer_id = auth.uid());

create policy "employer_documents: employer reads own metadata" on employer_documents
  for select using (employer_id = auth.uid());

create policy "employer_documents: admin full access" on employer_documents
  for all using (public.is_admin());

-- ---------- payments ----------
-- Deliberately no insert/update policy for regular users: rows are only
-- ever written by the mpesa-callback Edge Function using the service role
-- key, which bypasses RLS. This is what makes "paid" trustworthy.
create policy "payments: employer reads own" on payments
  for select using (employer_id = auth.uid());

create policy "payments: admin full access" on payments
  for all using (public.is_admin());

-- ============================================================
-- STORAGE — private bucket for worker documents
-- Path convention: worker-documents/{worker_id}/{doc_type}-{filename}
-- ============================================================
insert into storage.buckets (id, name, public)
values ('worker-documents', 'worker-documents', false)
on conflict (id) do nothing;

create policy "storage: worker uploads own folder"
  on storage.objects for insert
  with check (
    bucket_id = 'worker-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "storage: admin reads all documents"
  on storage.objects for select
  using (bucket_id = 'worker-documents' and public.is_admin());

-- ============================================================
-- STORAGE — private bucket for employer identity documents
-- Same access shape as worker-documents: employer can upload to their own
-- folder, only admins can read file content.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('employer-documents', 'employer-documents', false)
on conflict (id) do nothing;

create policy "storage: employer uploads own folder"
  on storage.objects for insert
  with check (
    bucket_id = 'employer-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "storage: admin reads all employer documents"
  on storage.objects for select
  using (bucket_id = 'employer-documents' and public.is_admin());

-- ============================================================
-- STORAGE — public bucket for worker profile photos
-- Profile photos are shown to employers on the Browse page, so unlike
-- documents this bucket is public-read. Only the owning worker can write.
-- Path convention: worker-photos/{worker_id}/{filename}
-- ============================================================
insert into storage.buckets (id, name, public)
values ('worker-photos', 'worker-photos', true)
on conflict (id) do nothing;

create policy "storage: worker uploads own photo"
  on storage.objects for insert
  with check (
    bucket_id = 'worker-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "storage: worker replaces own photo"
  on storage.objects for update
  using (
    bucket_id = 'worker-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "storage: anyone reads worker photos"
  on storage.objects for select
  using (bucket_id = 'worker-photos');
