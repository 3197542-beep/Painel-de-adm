-- =============================================================================
-- VISÃO WEB — SCHEMA, SEGURANÇA (RLS + FORCE RLS), PAPÉIS E GATE DE SUSPENSÃO
-- Script 100% idempotente (pode ser executado múltiplas vezes sem erro).
-- Execute no SQL Editor do seu projeto Supabase.
-- =============================================================================

-- 1) Enum de papéis ('admin', 'client')
do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public'
      and t.typname = 'app_role'
  ) then
    create type public.app_role as enum ('admin', 'client');
  end if;
end
$$;

-- 2) Tabela user_roles (nunca editável via API pelo próprio usuário)
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create index if not exists idx_user_roles_user_id on public.user_roles (user_id);

-- Função security definer para evitar recursão de RLS
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = _user_id
      and ur.role = _role
      and (_user_id = (select auth.uid()) or (select auth.uid()) is null)
  );
$$;

revoke all on function public.has_role(uuid, public.app_role) from public;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

-- 3) Tabela clientes (adapta se já existir, sem criar tabela paralela)
create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  owner_id uuid references auth.users(id) on delete set null,
  nome text not null,
  site_url text not null,
  whatsapp text not null,
  endereco text not null default '',
  valor_mensal numeric(10,2) not null default 0,
  status text not null default 'ativo',
  suspended_at timestamptz,
  suspension_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Evolução idempotente caso a tabela clientes já exista de versão anterior
alter table public.clientes add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.clientes add column if not exists suspended_at timestamptz;
alter table public.clientes add column if not exists suspension_reason text;

-- Constraints de integridade e tamanho no banco (Camada 3)
alter table public.clientes drop constraint if exists clientes_status_check;
alter table public.clientes
  add constraint clientes_status_check
  check (status in ('ativo', 'suspenso', 'pendente'));

alter table public.clientes drop constraint if exists clientes_valor_mensal_check;
alter table public.clientes
  add constraint clientes_valor_mensal_check
  check (valor_mensal >= 0 and valor_mensal <= 1000000);

alter table public.clientes drop constraint if exists clientes_nome_len_check;
alter table public.clientes
  add constraint clientes_nome_len_check
  check (char_length(trim(nome)) between 1 and 120);

alter table public.clientes drop constraint if exists clientes_site_url_check;
alter table public.clientes
  add constraint clientes_site_url_check
  check (char_length(site_url) between 1 and 255 and site_url ~* '^https?://');

alter table public.clientes drop constraint if exists clientes_whatsapp_check;
alter table public.clientes
  add constraint clientes_whatsapp_check
  check (
    char_length(regexp_replace(whatsapp, '\D', '', 'g')) in (10, 11)
    and char_length(whatsapp) <= 25
  );

alter table public.clientes drop constraint if exists clientes_endereco_len_check;
alter table public.clientes
  add constraint clientes_endereco_len_check
  check (char_length(coalesce(endereco, '')) <= 255);

alter table public.clientes drop constraint if exists clientes_suspension_reason_len_check;
alter table public.clientes
  add constraint clientes_suspension_reason_len_check
  check (char_length(coalesce(suspension_reason, '')) <= 255);

-- Índices obrigatórios em clientes
create index if not exists idx_clientes_user_id on public.clientes (user_id);
create index if not exists idx_clientes_owner_id on public.clientes (owner_id);
create index if not exists idx_clientes_status on public.clientes (status);
create index if not exists idx_clientes_created_at on public.clientes (created_at);

-- Função helper de status ativo do site (sem recursão de RLS)
create or replace function public.site_ativo(_cliente_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clientes c
    where c.id = _cliente_id
      and c.status = 'ativo'
      and (
        c.owner_id = (select auth.uid())
        or public.has_role((select auth.uid()), 'admin')
        or (select auth.uid()) is null
      )
  );
$$;

revoke all on function public.site_ativo(uuid) from public;
grant execute on function public.site_ativo(uuid) to authenticated;

-- Trigger 1: mantém updated_at, suspended_at e suspension_reason coerentes
create or replace function public.handle_clientes_sync_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  if new.status = 'suspenso' then
    if tg_op = 'INSERT' or old.status is distinct from 'suspenso' then
      new.suspended_at := coalesce(new.suspended_at, now());
    end if;
  elsif new.status = 'ativo' then
    new.suspended_at := null;
    new.suspension_reason := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_clientes_updated_at on public.clientes;
drop trigger if exists trg_clientes_sync_fields on public.clientes;
create trigger trg_clientes_sync_fields
  before insert or update on public.clientes
  for each row
  execute function public.handle_clientes_sync_fields();

-- Trigger 2: impede que não-admins alterem colunas sensíveis ou editem cliente suspenso
create or replace function public.handle_clientes_protect_fields()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
begin
  -- Se houver sessão autenticada de não-admin, bloqueia edição de campos protegidos
  if _uid is not null and not public.has_role(_uid, 'admin') then
    if old.status <> 'ativo' then
      raise exception 'Site suspenso ou inativo: alteração bloqueada.';
    end if;

    if new.id is distinct from old.id
      or new.user_id is distinct from old.user_id
      or new.owner_id is distinct from old.owner_id
      or new.nome is distinct from old.nome
      or new.site_url is distinct from old.site_url
      or new.valor_mensal is distinct from old.valor_mensal
      or new.status is distinct from old.status
      or new.suspended_at is distinct from old.suspended_at
      or new.suspension_reason is distinct from old.suspension_reason
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Apenas administradores podem alterar status, plano, valores ou propriedade do cliente.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_clientes_protect_fields on public.clientes;
create trigger trg_clientes_protect_fields
  before update on public.clientes
  for each row
  execute function public.handle_clientes_protect_fields();

-- 4) Tabela assinaturas (mensalidades por cliente/mês)
create table if not exists public.assinaturas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  mes date not null,
  valor numeric(10,2) not null default 0 check (valor >= 0 and valor <= 1000000),
  pago boolean not null default false,
  created_at timestamptz not null default now(),
  unique (cliente_id, mes)
);

create index if not exists idx_assinaturas_cliente_id on public.assinaturas (cliente_id);
create index if not exists idx_assinaturas_mes on public.assinaturas (mes);

-- 5) Tabela agendamentos (dados operacionais dos sites dos clientes, bloqueados quando suspensos)
create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  nome_contato text not null check (char_length(trim(nome_contato)) between 1 and 120),
  telefone text not null check (char_length(regexp_replace(telefone, '\D', '', 'g')) between 10 and 13),
  data_hora timestamptz not null,
  observacao text not null default '' check (char_length(observacao) <= 255),
  created_at timestamptz not null default now()
);

create index if not exists idx_agendamentos_cliente_id on public.agendamentos (cliente_id);
create index if not exists idx_agendamentos_data_hora on public.agendamentos (data_hora);

-- 6) RPC pública mínima para Gate do Site (resposta uniforme anti-enumeração, retorna sempre 1 linha)
create or replace function public.get_site_status(_site_url text)
returns table(status text)
language sql
stable
security definer
set search_path = public
as $$
  select (
    select c.status::text
    from public.clientes c
    where regexp_replace(
            regexp_replace(
              regexp_replace(lower(trim(coalesce(c.site_url, ''))), '^https?://', ''),
              '^www\.',
              ''
            ),
            '/+$',
            ''
          ) = regexp_replace(
            regexp_replace(
              regexp_replace(lower(trim(left(coalesce(_site_url, ''), 255))), '^https?://', ''),
              '^www\.',
              ''
            ),
            '/+$',
            ''
          )
    limit 1
  ) as status;
$$;

revoke all on function public.get_site_status(text) from public;
grant execute on function public.get_site_status(text) to anon, authenticated;

-- 7) ENABLE + FORCE ROW LEVEL SECURITY em TODAS as tabelas do schema public e revogação de anon
do $$
declare
  tbl record;
begin
  for tbl in
    select tablename
    from pg_tables
    where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security;', tbl.tablename);
    execute format('alter table public.%I force row level security;', tbl.tablename);
  end loop;
end
$$;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

revoke insert, update, delete on table public.user_roles from authenticated;
grant select on table public.user_roles to authenticated;

grant select, insert, update, delete on table public.clientes to authenticated;
grant select, insert, update, delete on table public.assinaturas to authenticated;
grant select, insert, update, delete on table public.agendamentos to authenticated;

-- Limpa políticas antigas para garantir idempotência
drop policy if exists "user_roles_select" on public.user_roles;

drop policy if exists "clientes_select" on public.clientes;
drop policy if exists "clientes_insert" on public.clientes;
drop policy if exists "clientes_update" on public.clientes;
drop policy if exists "clientes_delete" on public.clientes;

drop policy if exists "assinaturas_select" on public.assinaturas;
drop policy if exists "assinaturas_insert" on public.assinaturas;
drop policy if exists "assinaturas_update" on public.assinaturas;
drop policy if exists "assinaturas_delete" on public.assinaturas;

drop policy if exists "agendamentos_select" on public.agendamentos;
drop policy if exists "agendamentos_insert" on public.agendamentos;
drop policy if exists "agendamentos_update" on public.agendamentos;
drop policy if exists "agendamentos_delete" on public.agendamentos;

-- 8) Políticas RLS (somente TO authenticated; zero políticas para anon)

-- user_roles: admin lê tudo; usuário lê apenas o próprio papel; escrita via API bloqueada
create policy "user_roles_select"
  on public.user_roles
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin')
  );

-- clientes: admin lê/escreve tudo; dono (owner_id) lê o próprio e só atualiza whatsapp/endereco (trigger) se ativo
create policy "clientes_select"
  on public.clientes
  for select
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or owner_id = (select auth.uid())
  );

create policy "clientes_insert"
  on public.clientes
  for insert
  to authenticated
  with check (
    public.has_role((select auth.uid()), 'admin')
  );

create policy "clientes_update"
  on public.clientes
  for update
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or (
      owner_id = (select auth.uid())
      and public.site_ativo(id)
    )
  )
  with check (
    public.has_role((select auth.uid()), 'admin')
    or (
      owner_id = (select auth.uid())
      and public.site_ativo(id)
    )
  );

create policy "clientes_delete"
  on public.clientes
  for delete
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
  );

-- assinaturas: admin lê/escreve tudo; dono lê apenas as próprias assinaturas
create policy "assinaturas_select"
  on public.assinaturas
  for select
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.clientes c
      where c.id = assinaturas.cliente_id
        and c.owner_id = (select auth.uid())
    )
  );

create policy "assinaturas_insert"
  on public.assinaturas
  for insert
  to authenticated
  with check (
    public.has_role((select auth.uid()), 'admin')
  );

create policy "assinaturas_update"
  on public.assinaturas
  for update
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
  )
  with check (
    public.has_role((select auth.uid()), 'admin')
  );

create policy "assinaturas_delete"
  on public.assinaturas
  for delete
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
  );

-- agendamentos: admin lê/escreve tudo; dono só lê/cria/edita/exclui se o site estiver ativo
create policy "agendamentos_select"
  on public.agendamentos
  for select
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.clientes c
      where c.id = agendamentos.cliente_id
        and c.owner_id = (select auth.uid())
        and public.site_ativo(c.id)
    )
  );

create policy "agendamentos_insert"
  on public.agendamentos
  for insert
  to authenticated
  with check (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.clientes c
      where c.id = agendamentos.cliente_id
        and c.owner_id = (select auth.uid())
        and public.site_ativo(c.id)
    )
  );

create policy "agendamentos_update"
  on public.agendamentos
  for update
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.clientes c
      where c.id = agendamentos.cliente_id
        and c.owner_id = (select auth.uid())
        and public.site_ativo(c.id)
    )
  )
  with check (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.clientes c
      where c.id = agendamentos.cliente_id
        and c.owner_id = (select auth.uid())
        and public.site_ativo(c.id)
    )
  );

create policy "agendamentos_delete"
  on public.agendamentos
  for delete
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.clientes c
      where c.id = agendamentos.cliente_id
        and c.owner_id = (select auth.uid())
        and public.site_ativo(c.id)
    )
  );

-- =============================================================================
-- CADASTRE SEU USUÁRIO COMO ADMIN (onde achar o UUID: Authentication > Users)
-- Descomente a linha abaixo, cole o UUID e execute uma vez:
-- =============================================================================
-- insert into public.user_roles (user_id, role) values ('COLE-O-UUID-DO-MEU-USUARIO', 'admin');
