-- LABURO | Fase 1: perfiles de usuario
-- Ejecutar una sola vez en Supabase > SQL Editor.
-- Solo contiene datos públicos del perfil. No guardar aquí contraseñas,
-- documentos, teléfonos privados ni información de pago.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Usuario LABURO',
  account_type text not null default 'worker'
    check (account_type in ('worker', 'professional', 'company', 'contractor')),
  bio text not null default '',
  avatar_url text,
  province text not null default 'Buenos Aires',
  locality text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Datos visibles del perfil LABURO. No almacenar email, teléfono privado ni datos sensibles.';

create or replace function public.handle_new_laburo_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_type text;
begin
  requested_type := coalesce(new.raw_user_meta_data ->> 'account_type', 'worker');

  if requested_type not in ('worker', 'professional', 'company', 'contractor') then
    requested_type := 'worker';
  end if;

  insert into public.profiles (id, display_name, account_type)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Usuario LABURO'
    ),
    requested_type
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_laburo on auth.users;
create trigger on_auth_user_created_laburo
  after insert on auth.users
  for each row execute procedure public.handle_new_laburo_user();

create or replace function public.set_laburo_profile_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_laburo_profile_updated_at on public.profiles;
create trigger set_laburo_profile_updated_at
  before update on public.profiles
  for each row execute procedure public.set_laburo_profile_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "Public profiles are viewable" on public.profiles;
create policy "Public profiles are viewable"
  on public.profiles for select
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;\ncreate policy "Users can insert their own profile"\n  on public.profiles for insert\n  to authenticated\n  with check ((select auth.uid()) = id);\n\ndrop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

grant select on public.profiles to anon, authenticated;
grant insert on public.profiles to authenticated;\ngrant update (display_name, account_type, bio, avatar_url, province, locality)
  on public.profiles to authenticated;
