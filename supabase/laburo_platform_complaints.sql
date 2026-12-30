-- LABURO | Canal de consultas, quejas y sugerencias
create table if not exists public.platform_complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null check (char_length(topic) between 3 and 100),
  subject text not null check (char_length(subject) between 4 and 120),
  details text not null check (char_length(details) between 15 and 3000),
  contact text,
  status text not null default 'received' check (status in ('received','in_review','answered','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists platform_complaints_user_created_idx
  on public.platform_complaints(user_id, created_at desc);
create index if not exists platform_complaints_status_created_idx
  on public.platform_complaints(status, created_at desc);

alter table public.platform_complaints enable row level security;

drop policy if exists "Users can submit own complaints" on public.platform_complaints;
create policy "Users can submit own complaints"
  on public.platform_complaints for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can read own complaints" on public.platform_complaints;
create policy "Users can read own complaints"
  on public.platform_complaints for select
  to authenticated
  using (auth.uid() = user_id);

grant insert, select on public.platform_complaints to authenticated;

comment on table public.platform_complaints is
  'Consultas, quejas y sugerencias enviadas por usuarios autenticados de LABURO.';
