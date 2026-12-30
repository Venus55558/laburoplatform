-- LABURO EXPRESS | Profesionales y solicitudes de servicios
-- Ejecutar en Supabase > SQL Editor después del despliegue de esta versión.

create table if not exists public.professional_services (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null,
  category text not null,
  locality text not null,
  description text not null default '',
  available_now boolean not null default false,
  active boolean not null default true,
  plan text not null default 'basic' check (plan in ('basic','pro')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  provider_id uuid not null references public.professional_services(id) on delete cascade,
  description text not null,
  locality text not null default '',
  status text not null default 'pending' check (status in ('pending','accepted','declined','completed','cancelled')),
  created_at timestamptz not null default now()
);

alter table public.professional_services enable row level security;
alter table public.service_requests enable row level security;

drop policy if exists "Public can view active professional services" on public.professional_services;
create policy "Public can view active professional services" on public.professional_services
for select using (active = true or (select auth.uid()) = user_id);

drop policy if exists "Professionals manage own service profile" on public.professional_services;
create policy "Professionals manage own service profile" on public.professional_services
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Customers create service requests" on public.service_requests;
create policy "Customers create service requests" on public.service_requests
for insert to authenticated with check ((select auth.uid()) = customer_id);

drop policy if exists "Customers and providers view own requests" on public.service_requests;
create policy "Customers and providers view own requests" on public.service_requests
for select to authenticated using (
  (select auth.uid()) = customer_id or
  exists (select 1 from public.professional_services ps where ps.id = provider_id and ps.user_id = (select auth.uid()))
);

drop policy if exists "Providers update own requests" on public.service_requests;
create policy "Providers update own requests" on public.service_requests
for update to authenticated using (
  exists (select 1 from public.professional_services ps where ps.id = provider_id and ps.user_id = (select auth.uid()))
) with check (
  exists (select 1 from public.professional_services ps where ps.id = provider_id and ps.user_id = (select auth.uid()))
);

grant select on public.professional_services to anon, authenticated;
grant insert, update, delete on public.professional_services to authenticated;
grant select, insert, update on public.service_requests to authenticated;
