-- Migration: Create `seasonal_settings` table and RLS policies
-- Project: Open-LMS_MNW (ICT for Future)

create table if not exists public.seasonal_settings (
  id integer primary key default 1 check (id = 1),
  active_effect text not null default 'none' check (active_effect in ('none', 'snow', 'cherry_blossom', 'autumn_leaves', 'sparkles', 'fireworks', 'hearts')),
  intensity text not null default 'medium' check (intensity in ('subtle', 'medium', 'heavy')),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Ensure check constraint includes all seasonal presets if table already existed
alter table public.seasonal_settings
  drop constraint if exists seasonal_settings_active_effect_check;

alter table public.seasonal_settings
  add constraint seasonal_settings_active_effect_check
  check (active_effect in ('none', 'snow', 'cherry_blossom', 'autumn_leaves', 'sparkles', 'fireworks', 'hearts'));

-- Seed default singleton row
insert into public.seasonal_settings (id, active_effect, intensity)
values (1, 'none', 'medium')
on conflict (id) do nothing;

-- Enable Row Level Security
alter table public.seasonal_settings enable row level security;

drop policy if exists "Anyone can view seasonal settings" on public.seasonal_settings;
drop policy if exists "Admins can manage seasonal settings" on public.seasonal_settings;

-- Public read access so all visitors and students receive active seasonal effects
create policy "Anyone can view seasonal settings"
  on public.seasonal_settings
  for select
  to anon, authenticated
  using (true);

-- Admin-only write access
create policy "Admins can manage seasonal settings"
  on public.seasonal_settings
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
