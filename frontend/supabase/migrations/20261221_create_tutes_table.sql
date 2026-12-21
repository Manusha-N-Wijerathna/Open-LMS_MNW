-- Migration: Create `tutes` table and Row Level Security (RLS) policies
-- Project: Open-LMS_MNW (ICT for Future)

create table if not exists public.tutes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  drive_link text not null,
  grade_id bigint not null references public.grades(id) on delete cascade,
  unit_number text not null,
  unit_title text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Indexes for fast grade + unit lookups and chronological sorting
create index if not exists idx_tutes_grade_unit on public.tutes (grade_id, unit_number);
create index if not exists idx_tutes_created_at on public.tutes (created_at desc);

-- Enable Row Level Security
alter table public.tutes enable row level security;

-- Drop existing policies if re-running migration
drop policy if exists "Admins have full access to tutes" on public.tutes;
drop policy if exists "Students can view tutes for their assigned grade" on public.tutes;

-- Admin: Full CRUD access based on profiles.role = 'admin'
create policy "Admins have full access to tutes"
  on public.tutes
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    )
  );

-- Student: SELECT access only for rows where grade_id matches their assigned grade(s)
create policy "Students can view tutes for their assigned grade"
  on public.tutes
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and (
          p.grade_id = tutes.grade_id
          or tutes.grade_id = any(coalesce(p.grade_ids, '{}'::bigint[]))
        )
    )
  );
