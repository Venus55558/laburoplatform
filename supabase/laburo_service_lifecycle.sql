-- LABURO: registro de llegada, inicio, cierre y confirmación de cada servicio.
-- Ejecutar una sola vez en Supabase SQL Editor.

alter table public.service_requests
  add column if not exists service_address text,
  add column if not exists started_at timestamptz,
  add column if not exists started_latitude double precision,
  add column if not exists started_longitude double precision,
  add column if not exists completed_at timestamptz,
  add column if not exists completion_report text,
  add column if not exists completed_latitude double precision,
  add column if not exists completed_longitude double precision,
  add column if not exists customer_confirmed_at timestamptz;

alter table public.service_requests
  drop constraint if exists service_requests_status_check;

alter table public.service_requests
  add constraint service_requests_status_check
  check (status in ('pending','accepted','in_progress','declined','completed','cancelled'));

-- Permite volver a ejecutar la migración sin fallar si una ejecución anterior
-- alcanzó a crear algunas de estas restricciones.
alter table public.service_requests
  drop constraint if exists service_requests_started_latitude_range,
  drop constraint if exists service_requests_started_longitude_range,
  drop constraint if exists service_requests_completed_latitude_range,
  drop constraint if exists service_requests_completed_longitude_range;

alter table public.service_requests
  add constraint service_requests_started_latitude_range
  check (started_latitude is null or started_latitude between -90 and 90),
  add constraint service_requests_started_longitude_range
  check (started_longitude is null or started_longitude between -180 and 180),
  add constraint service_requests_completed_latitude_range
  check (completed_latitude is null or completed_latitude between -90 and 90),
  add constraint service_requests_completed_longitude_range
  check (completed_longitude is null or completed_longitude between -180 and 180);

create index if not exists service_requests_status_started_idx
  on public.service_requests(status, started_at desc);

-- Los clientes pueden confirmar únicamente sus propios servicios ya cerrados.
drop policy if exists "Customers confirm own completed services" on public.service_requests;
create policy "Customers confirm own completed services" on public.service_requests
for update to authenticated
using ((select auth.uid()) = customer_id and status = 'completed')
with check ((select auth.uid()) = customer_id and status = 'completed');

-- Reemplaza el permiso amplio anterior por columnas concretas del flujo de servicio.
revoke update on table public.service_requests from authenticated;
grant update (
  status,
  started_at, started_latitude, started_longitude,
  completed_at, completion_report, completed_latitude, completed_longitude,
  customer_confirmed_at
) on table public.service_requests to authenticated;

-- Evita que el profesional saltee el inicio/cierre o que el cliente altere otros datos.
create or replace function public.laburo_validate_service_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    return new;
  end if;

  if actor = old.customer_id then
    if old.status <> 'completed'
       or old.customer_confirmed_at is not null
       or new.status <> old.status
       or new.customer_confirmed_at is null
       or (to_jsonb(new) - 'customer_confirmed_at') is distinct from (to_jsonb(old) - 'customer_confirmed_at') then
      raise exception 'El cliente solo puede confirmar una vez un servicio cerrado, sin modificar su reporte.';
    end if;
    return new;
  end if;

  if not exists (
    select 1 from public.professional_services ps
    where ps.id = old.provider_id and ps.user_id = actor
  ) then
    raise exception 'No tenés permiso para modificar este servicio.';
  end if;

  if old.status = 'pending' and new.status in ('accepted','declined') then
    if (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
      raise exception 'La aceptación o rechazo no puede alterar los datos del pedido.';
    end if;
  elsif old.status = 'accepted' and new.status = 'in_progress' then
    if old.started_at is not null
       or new.started_at is null
       or (to_jsonb(new) - 'status' - 'started_at' - 'started_latitude' - 'started_longitude')
          is distinct from
          (to_jsonb(old) - 'status' - 'started_at' - 'started_latitude' - 'started_longitude') then
      raise exception 'El inicio solo puede registrar fecha, hora y ubicación de llegada.';
    end if;
  elsif old.status = 'in_progress' and new.status = 'completed' then
    if new.completed_at is null or length(trim(coalesce(new.completion_report,''))) < 8
       or (to_jsonb(new) - 'status' - 'completed_at' - 'completion_report' - 'completed_latitude' - 'completed_longitude')
          is distinct from
          (to_jsonb(old) - 'status' - 'completed_at' - 'completion_report' - 'completed_latitude' - 'completed_longitude') then
      raise exception 'El cierre solo puede registrar fecha, hora, ubicación y reporte de trabajo.';
    end if;
  else
    raise exception 'Transición de estado no permitida para este servicio.';
  end if;

  if new.customer_confirmed_at is distinct from old.customer_confirmed_at then
    raise exception 'La confirmación corresponde al cliente.';
  end if;

  return new;
end;
$$;

drop trigger if exists laburo_validate_service_lifecycle on public.service_requests;
create trigger laburo_validate_service_lifecycle
before update on public.service_requests
for each row execute function public.laburo_validate_service_lifecycle();

-- Publica los nuevos estados por Realtime para ambas partes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'service_requests'
     ) then
    alter publication supabase_realtime add table public.service_requests;
  end if;
end $$;
