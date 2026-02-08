-- ==============================================================================
-- ALLNISA PORTAL - DATABASE MIGRATION
-- Ejecutar en Supabase SQL Editor
-- ==============================================================================
-- 
-- IMPORTANTE: Este script NO modifica las tablas existentes (clients, conversations, messages)
-- Solo crea:
--   1. public.profiles (nuevo)
--   2. public.audit_logs (nuevo)
--   3. Columnas taken_by_user_id y taken_at en public.conversations
--   4. Policies RLS
--
-- n8n sigue siendo el source of truth. El portal NO escribe en messages.
-- ==============================================================================

-- ==============================================================================
-- 1. CREACIÓN DE TABLAS NUEVAS
-- ==============================================================================

-- 1.1. Tabla PROFILES (mapeo auth.users -> clients)
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  role text check (role in ('admin', 'agent')) default 'agent',
  full_name text,
  created_at timestamptz default now()
);

-- 1.2. Tabla AUDIT_LOGS
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id),
  user_id uuid references auth.users(id),
  action text not null,
  entity_type text,
  entity_id uuid,
  old_value jsonb,
  new_value jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz default now()
);

-- 1.3. Columnas adicionales en CONVERSATIONS (si no existen)
do $$
begin
  if not exists (
    select 1 from information_schema.columns 
    where table_schema = 'public' 
    and table_name = 'conversations' 
    and column_name = 'taken_by_user_id'
  ) then
    alter table public.conversations add column taken_by_user_id uuid references auth.users(id);
  end if;

  if not exists (
    select 1 from information_schema.columns 
    where table_schema = 'public' 
    and table_name = 'conversations' 
    and column_name = 'taken_at'
  ) then
    alter table public.conversations add column taken_at timestamptz;
  end if;
end $$;

-- ==============================================================================
-- 2. HABILITAR ROW LEVEL SECURITY
-- ==============================================================================

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.clients enable row level security;
alter table public.audit_logs enable row level security;

-- ==============================================================================
-- 3. POLICIES RLS (todas con "to authenticated")
-- ==============================================================================

-- 3.1. PROFILES
-- Solo pueden leer su propio perfil
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (auth.uid() = user_id);

-- 3.2. CLIENTS
-- Solo pueden ver el cliente al que pertenecen
create policy "clients_select_own" on public.clients
  for select to authenticated
  using (
    id in (select client_id from public.profiles where public.profiles.user_id = auth.uid())
  );

-- 3.3. CONVERSATIONS
-- SELECT: Ver conversaciones de su cliente
create policy "conversations_select_own_client" on public.conversations
  for select to authenticated
  using (
    client_id in (select client_id from public.profiles where public.profiles.user_id = auth.uid())
  );

-- UPDATE: Actualizar conversaciones de su cliente (para takeover/mode)
-- WITH CHECK previene cambiar client_id a otro tenant
create policy "conversations_update_own_client" on public.conversations
  for update to authenticated
  using (
    client_id in (select client_id from public.profiles where public.profiles.user_id = auth.uid())
  )
  with check (
    client_id in (select client_id from public.profiles where public.profiles.user_id = auth.uid())
  );

-- 3.4. MESSAGES
-- SELECT ONLY: Ver mensajes de su cliente (portal NO inserta/actualiza)
create policy "messages_select_own_client" on public.messages
  for select to authenticated
  using (
    client_id in (select client_id from public.profiles where public.profiles.user_id = auth.uid())
  );

-- 3.5. AUDIT_LOGS
-- INSERT ONLY: Pueden insertar logs de sus propias acciones
-- (NO hay policy SELECT - portal no lee audit_logs en MVP)
create policy "audit_logs_insert_own" on public.audit_logs
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and
    client_id in (select client_id from public.profiles where public.profiles.user_id = auth.uid())
  );

-- ==============================================================================
-- 4. ÍNDICES PARA PERFORMANCE DE RLS
-- ==============================================================================

create index if not exists idx_profiles_user_id on public.profiles(user_id);
create index if not exists idx_profiles_client_id on public.profiles(client_id);
create index if not exists idx_conversations_client_id on public.conversations(client_id);
create index if not exists idx_messages_client_id on public.messages(client_id);
create index if not exists idx_audit_logs_client_id on public.audit_logs(client_id);

-- ==============================================================================
-- 5. ONBOARDING DE USUARIOS
-- ==============================================================================

/*
  Para agregar un usuario al portal:
  
  1. Crear usuario en Supabase Auth (Dashboard -> Authentication -> Users -> Invite)
  2. Copiar el UUID del usuario creado
  3. Ejecutar:
  
  INSERT INTO public.profiles (user_id, client_id, role, full_name)
  VALUES 
    ('UUID_DEL_USUARIO', 'UUID_DEL_CLIENTE', 'agent', 'Nombre del Agente');
  
  Roles disponibles: 'admin' | 'agent'
*/

-- ==============================================================================
-- FIN DE MIGRACIÓN
-- ==============================================================================
