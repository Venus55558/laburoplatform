-- LABURO | Ubicación nacional de perfiles profesionales
-- Ejecutar en Supabase SQL Editor una sola vez.
alter table public.professional_services
  add column if not exists province text not null default '';

-- Recuperar la provincia del perfil de usuario cuando ya estaba cargada.
update public.professional_services ps
set province = coalesce(nullif(trim(p.province), ''), ps.province)
from public.profiles p
where p.id = ps.user_id
  and coalesce(trim(ps.province), '') = ''
  and coalesce(trim(p.province), '') <> '';

create index if not exists professional_services_province_locality_idx
  on public.professional_services (lower(province), lower(locality))
  where active = true;

comment on column public.professional_services.province is
  'Provincia argentina declarada por el profesional para búsquedas nacionales.';
