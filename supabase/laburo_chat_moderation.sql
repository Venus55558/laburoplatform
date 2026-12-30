-- LABURO | Mensajería privada y moderación por denuncia
-- Esta migración crea la base segura para el chat y su sistema de denuncias.
-- El chat visual se conecta en una etapa posterior; aplicar esta migración
-- no activa por sí sola una interfaz de mensajería.

create extension if not exists pgcrypto;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  service_request_id uuid unique references public.service_requests(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.conversations add column if not exists service_request_id uuid unique references public.service_requests(id) on delete cascade;

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create index if not exists chat_messages_conversation_created_idx
  on public.chat_messages(conversation_id, created_at);

create table if not exists public.chat_message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 3 and 100),
  details text check (details is null or char_length(details) <= 2000),
  status text not null default 'received'
    check (status in ('received','in_review','action_taken','dismissed','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);

create index if not exists chat_message_reports_status_created_idx
  on public.chat_message_reports(status, created_at desc);

-- Bitácora de acceso: cada apertura administrativa de un chat denunciado
-- debe registrarse desde el servidor con el usuario administrador.
create table if not exists public.chat_moderation_audit (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.chat_message_reports(id) on delete cascade,
  admin_email text not null,
  action text not null check (action in ('opened_reported_conversation','status_changed')),
  created_at timestamptz not null default now()
);

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_message_reports enable row level security;
alter table public.chat_moderation_audit enable row level security;

drop policy if exists "Participants can view their conversations" on public.conversations;
create policy "Participants can view their conversations"
  on public.conversations for select to authenticated
  using (exists (
    select 1 from public.conversation_participants p
    where p.conversation_id = id and p.user_id = auth.uid()
  ));

drop policy if exists "Users can view own conversation participation" on public.conversation_participants;
create policy "Users can view own conversation participation"
  on public.conversation_participants for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Participants can read messages" on public.chat_messages;
create policy "Participants can read messages"
  on public.chat_messages for select to authenticated
  using (exists (
    select 1 from public.conversation_participants p
    where p.conversation_id = chat_messages.conversation_id and p.user_id = auth.uid()
  ));

drop policy if exists "Participants can send messages as themselves" on public.chat_messages;
create policy "Participants can send messages as themselves"
  on public.chat_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversation_participants p
      where p.conversation_id = chat_messages.conversation_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "Participants can report messages" on public.chat_message_reports;
create policy "Participants can report messages"
  on public.chat_message_reports for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and exists (
      select 1 from public.conversation_participants p
      where p.conversation_id = chat_message_reports.conversation_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.chat_messages m
      where m.id = chat_message_reports.message_id
        and m.conversation_id = chat_message_reports.conversation_id
    )
  );

drop policy if exists "Users can view their own message reports" on public.chat_message_reports;
create policy "Users can view their own message reports"
  on public.chat_message_reports for select to authenticated
  using (reporter_id = auth.uid());

-- La administración no recibe permisos directos sobre mensajes ni denuncias.
-- El servidor usará la clave service role solo después de validar LABURO_ADMIN_EMAILS.
revoke all on public.chat_moderation_audit from anon, authenticated;
revoke all on public.chat_message_reports from anon, authenticated;
revoke all on public.chat_messages from anon, authenticated;
revoke all on public.conversation_participants from anon, authenticated;
revoke all on public.conversations from anon, authenticated;

grant select on public.conversations, public.conversation_participants, public.chat_messages to authenticated;
grant insert on public.chat_messages to authenticated;
grant select, insert on public.chat_message_reports to authenticated;

comment on table public.chat_messages is
  'Mensajes privados visibles únicamente para participantes de la conversación.';
comment on table public.chat_message_reports is
  'Denuncias de mensajes. El acceso administrativo al contenido denunciado se realiza por API autorizada y auditada.';
comment on table public.chat_moderation_audit is
  'Registro interno de accesos administrativos a conversaciones denunciadas.';


-- Crea o recupera el chat de una solicitud aceptada. Solo cliente y profesional.
create or replace function public.get_or_create_service_conversation(p_service_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_customer uuid;
  v_provider_user uuid;
  v_provider_profile uuid;
  v_conversation uuid;
begin
  if v_uid is null then raise exception 'Debés iniciar sesión.'; end if;
  select sr.customer_id, ps.user_id, ps.id
    into v_customer, v_provider_user, v_provider_profile
  from public.service_requests sr
  join public.professional_services ps on ps.id = sr.provider_id
  where sr.id = p_service_request_id and sr.status in ('accepted','in_progress','completed');

  if v_customer is null or (v_uid <> v_customer and v_uid <> v_provider_user) then
    raise exception 'No tenés permiso para abrir este chat.';
  end if;

  insert into public.conversations(service_request_id)
  values (p_service_request_id)
  on conflict (service_request_id) do update set service_request_id = excluded.service_request_id
  returning id into v_conversation;

  insert into public.conversation_participants(conversation_id,user_id)
  values (v_conversation,v_customer),(v_conversation,v_provider_user)
  on conflict do nothing;

  return v_conversation;
end;
$$;

revoke all on function public.get_or_create_service_conversation(uuid) from public;
grant execute on function public.get_or_create_service_conversation(uuid) to authenticated;


-- Realtime para que el chat reciba mensajes nuevos sin recargar.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;
