-- LABURO | Fichas profesionales completas y reputación verificada
-- Ejecutar una sola vez en Supabase SQL Editor.
alter table public.professional_services
  add column if not exists years_experience integer not null default 0,
  add column if not exists service_area text not null default '',
  add column if not exists work_schedule text not null default '',
  add column if not exists portfolio_url text,
  add column if not exists rating_average numeric(3,2) not null default 0,
  add column if not exists review_count integer not null default 0;

create table if not exists public.professional_reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.service_requests(id) on delete cascade,
  provider_id uuid not null references public.professional_services(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1200),
  created_at timestamptz not null default now()
);

create index if not exists professional_reviews_provider_created_idx
  on public.professional_reviews(provider_id, created_at desc);

alter table public.professional_reviews enable row level security;

drop policy if exists "Reviews are publicly readable" on public.professional_reviews;
create policy "Reviews are publicly readable"
  on public.professional_reviews for select
  using (true);

drop policy if exists "Customers review completed jobs once" on public.professional_reviews;
create policy "Customers review completed jobs once"
  on public.professional_reviews for insert
  with check (
    auth.uid() = customer_id
    and exists (
      select 1 from public.service_requests sr
      where sr.id = request_id
        and sr.customer_id = auth.uid()
        and sr.provider_id = professional_reviews.provider_id
        and sr.status = 'completed'
    )
  );

create or replace function public.refresh_professional_review_summary()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_provider uuid;
begin
  if tg_op = 'DELETE' then
    target_provider := old.provider_id;
  else
    target_provider := new.provider_id;
  end if;
  update public.professional_services ps
  set review_count = stats.total_reviews,
      rating_average = coalesce(stats.average_rating, 0)
  from (
    select count(*)::integer as total_reviews, avg(rating)::numeric(3,2) as average_rating
    from public.professional_reviews
    where provider_id = target_provider
  ) stats
  where ps.id = target_provider;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists professional_reviews_refresh_summary on public.professional_reviews;
create trigger professional_reviews_refresh_summary
after insert or delete on public.professional_reviews
for each row execute function public.refresh_professional_review_summary();

grant select on public.professional_reviews to anon, authenticated;
grant insert on public.professional_reviews to authenticated;

comment on table public.professional_reviews is
  'Opiniones verificadas: una reseña por solicitud completada, escrita por el cliente que la solicitó.';
