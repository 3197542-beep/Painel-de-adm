-- =============================================================================
-- VISÃO WEB — SCHEMA, SEGURANÇA (RLS + FORCE RLS), AGENDA POR INTERVALOS E GATE
-- Script 100% idempotente (pode ser executado múltiplas vezes sem erro).
-- Execute no SQL Editor do seu projeto Supabase.
-- =============================================================================

create extension if not exists btree_gist;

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
  cidade text,
  uf text,
  latitude double precision,
  longitude double precision,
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
alter table public.clientes add column if not exists cidade text;
alter table public.clientes add column if not exists uf text;
alter table public.clientes add column if not exists latitude double precision;
alter table public.clientes add column if not exists longitude double precision;
alter table public.clientes alter column cidade drop not null;
alter table public.clientes alter column cidade set default null;
alter table public.clientes alter column uf drop not null;
alter table public.clientes alter column uf set default null;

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

alter table public.clientes drop constraint if exists clientes_cidade_len_check;
alter table public.clientes
  add constraint clientes_cidade_len_check
  check (cidade is null or char_length(trim(cidade)) <= 120);

alter table public.clientes drop constraint if exists clientes_uf_check;
alter table public.clientes
  add constraint clientes_uf_check
  check (
    uf is null
    or uf = ''
    or uf in (
      'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG',
      'PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
    )
  );

alter table public.clientes drop constraint if exists clientes_latitude_range_check;
alter table public.clientes
  add constraint clientes_latitude_range_check
  check (latitude is null or (latitude >= -35 and latitude <= 6));

alter table public.clientes drop constraint if exists clientes_longitude_range_check;
alter table public.clientes
  add constraint clientes_longitude_range_check
  check (longitude is null or (longitude >= -75 and longitude <= -33));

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
      or new.cidade is distinct from old.cidade
      or new.uf is distinct from old.uf
      or new.latitude is distinct from old.latitude
      or new.longitude is distinct from old.longitude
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

-- 5) Tabela agendamentos (evolução idempotente para modelo por intervalos [inicio, fim))
create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  nome_contato text not null default 'Cliente',
  telefone text not null,
  data_hora timestamptz not null default now(),
  observacao text not null default '',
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

-- 6.1) Tabela sites_gerados (sites criados pelo módulo Gerador, 100% isolados por linha/config)
create table if not exists public.sites_gerados (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  slug text not null unique,
  template_id text not null,
  template_version integer not null default 1,
  config jsonb not null default '{}'::jsonb,
  publicado boolean not null default false,
  dominio_proprio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Evolução idempotente
alter table public.sites_gerados add column if not exists template_version integer not null default 1;
alter table public.sites_gerados add column if not exists dominio_proprio text;

-- Constraints de integridade em sites_gerados
alter table public.sites_gerados drop constraint if exists sites_gerados_slug_format_check;
alter table public.sites_gerados
  add constraint sites_gerados_slug_format_check
  check (
    char_length(slug) between 3 and 40
    and slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'
  );

alter table public.sites_gerados drop constraint if exists sites_gerados_slug_reserved_check;
alter table public.sites_gerados
  add constraint sites_gerados_slug_reserved_check
  check (
    slug not in (
      'admin', 'login', 'painel', 'api', 's', 'site', 'sites', 'assets',
      'gerador', 'clientes', 'mapa-clientes', 'financeiro', 'relatorios', 'assinaturas',
      'meus-apps', 'suporte', 'configuracoes', 'templates', 'dominios',
      'analytics', 'modelo-cliente', 'public', 'static', 'root', 'auth',
      'oauth', 'webhook'
    )
  );

alter table public.sites_gerados drop constraint if exists sites_gerados_template_id_check;
alter table public.sites_gerados
  add constraint sites_gerados_template_id_check
  check (template_id in ('barbearia', 'restaurante', 'clinica', 'academia', 'loja-virtual', 'imobiliaria'));

alter table public.sites_gerados drop constraint if exists sites_gerados_template_version_check;
alter table public.sites_gerados
  add constraint sites_gerados_template_version_check
  check (template_version >= 1 and template_version <= 1000);

alter table public.sites_gerados drop constraint if exists sites_gerados_config_size_check;
alter table public.sites_gerados
  add constraint sites_gerados_config_size_check
  check (
    jsonb_typeof(config) = 'object'
    and pg_column_size(config) <= 32768
  );

alter table public.sites_gerados drop constraint if exists sites_gerados_dominio_len_check;
alter table public.sites_gerados
  add constraint sites_gerados_dominio_len_check
  check (
    dominio_proprio is null
    or char_length(trim(dominio_proprio)) between 3 and 255
  );

-- Índices em sites_gerados
create index if not exists idx_sites_gerados_cliente_id on public.sites_gerados (cliente_id);
create index if not exists idx_sites_gerados_slug on public.sites_gerados (slug);
create index if not exists idx_sites_gerados_publicado on public.sites_gerados (publicado);

-- Trigger updated_at em sites_gerados
create or replace function public.handle_sites_gerados_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.slug := lower(trim(new.slug));
  return new;
end;
$$;

drop trigger if exists trg_sites_gerados_updated_at on public.sites_gerados;
create trigger trg_sites_gerados_updated_at
  before insert or update on public.sites_gerados
  for each row
  execute function public.handle_sites_gerados_updated_at();

-- 6.2) RPC pública para renderizar /s/:slug (sem expor dados quando rascunho ou cliente suspenso)
drop function if exists public.get_site_publico(text);
create or replace function public.get_site_publico(_slug text)
returns table(
  site_id uuid,
  template_id text,
  template_version integer,
  cliente_status text,
  config jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    case when c.status = 'ativo' then s.id else null::uuid end as site_id,
    case when c.status = 'ativo' then s.template_id else null::text end as template_id,
    case when c.status = 'ativo' then s.template_version else null::integer end as template_version,
    c.status::text as cliente_status,
    case when c.status = 'ativo' then s.config else null::jsonb end as config
  from public.sites_gerados s
  join public.clientes c on c.id = s.cliente_id
  where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
    and s.publicado = true
    and c.status in ('ativo', 'suspenso')
  limit 1;
$$;

revoke all on function public.get_site_publico(text) from public;
grant execute on function public.get_site_publico(text) to anon, authenticated;

-- 6.3) Catálogo relacional de serviços e profissionais + trava anti-sobreposição em agendamentos
create table if not exists public.servicos_site (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites_gerados(id) on delete cascade,
  codigo_item text not null,
  nome text not null check (char_length(trim(nome)) between 1 and 100),
  descricao text not null default '' check (char_length(descricao) <= 260),
  preco numeric(10,2) check (preco is null or preco >= 0),
  duracao_min integer not null default 30 check (duracao_min between 5 and 480),
  intervalo_min integer not null default 0 check (intervalo_min between 0 and 30),
  ativo boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  unique (site_id, codigo_item)
);

create index if not exists idx_servicos_site_site_id on public.servicos_site (site_id);

alter table public.servicos_site drop constraint if exists servicos_site_intervalo_min_check;
alter table public.servicos_site
  add constraint servicos_site_intervalo_min_check
  check (intervalo_min between 0 and 30);

create table if not exists public.profissionais_site (
  id text not null,
  site_id uuid not null references public.sites_gerados(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  especialidade text not null default '' check (char_length(especialidade) <= 80),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (site_id, id)
);

-- Sincroniza servicos_site e profissionais_site automaticamente a partir de sites_gerados.config
create or replace function public.handle_sites_gerados_sync_agenda()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _srv jsonb;
  _prof jsonb;
  _idx integer := 0;
begin
  delete from public.servicos_site where site_id = new.id;
  for _srv in
    select value from jsonb_array_elements(coalesce(new.config->'servicos', '[]'::jsonb))
  loop
    _idx := _idx + 1;
    if nullif(trim(coalesce(_srv->>'nome', '')), '') is not null then
      insert into public.servicos_site (
        site_id, codigo_item, nome, descricao, preco, duracao_min, intervalo_min, ativo, ordem
      )
      values (
        new.id,
        coalesce(nullif(trim(_srv->>'id'), ''), 'srv-' || _idx),
        left(trim(_srv->>'nome'), 100),
        left(coalesce(_srv->>'descricao', ''), 260),
        case
          when (_srv->>'preco') is null or (_srv->>'preco') = '' or (_srv->>'preco') = 'null' then null
          else greatest(0, (_srv->>'preco')::numeric(10,2))
        end,
        greatest(5, least(480, coalesce(nullif(_srv->>'duracao_min', '')::integer, 30))),
        greatest(0, least(30, coalesce(nullif(_srv->>'intervalo_min', '')::integer, 0))),
        true,
        _idx
      )
      on conflict (site_id, codigo_item) do update
        set nome = excluded.nome,
            descricao = excluded.descricao,
            preco = excluded.preco,
            duracao_min = excluded.duracao_min,
            intervalo_min = excluded.intervalo_min,
            ordem = excluded.ordem;
    end if;
  end loop;

  delete from public.profissionais_site where site_id = new.id;
  for _prof in
    select value from jsonb_array_elements(coalesce(new.config->'agenda'->'profissionais', '[]'::jsonb))
  loop
    if nullif(trim(coalesce(_prof->>'id', '')), '') is not null
       and nullif(trim(coalesce(_prof->>'nome', '')), '') is not null then
      insert into public.profissionais_site (site_id, id, nome, especialidade, ativo)
      values (
        new.id,
        left(trim(_prof->>'id'), 60),
        left(trim(_prof->>'nome'), 60),
        left(coalesce(_prof->>'especialidade', ''), 80),
        true
      )
      on conflict (site_id, id) do update
        set nome = excluded.nome,
            especialidade = excluded.especialidade;
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists trg_sites_gerados_sync_agenda on public.sites_gerados;
create trigger trg_sites_gerados_sync_agenda
  after insert or update of config on public.sites_gerados
  for each row
  execute function public.handle_sites_gerados_sync_agenda();

-- Evolução idempotente da tabela agendamentos para intervalos [inicio, fim)
alter table public.agendamentos add column if not exists site_id uuid references public.sites_gerados(id) on delete cascade;
alter table public.agendamentos add column if not exists profissional_id text;
alter table public.agendamentos add column if not exists profissional_nome text;
alter table public.agendamentos add column if not exists nome_cliente text;
alter table public.agendamentos add column if not exists servicos jsonb not null default '[]'::jsonb;
alter table public.agendamentos add column if not exists duracao_total_min integer not null default 30;
alter table public.agendamentos add column if not exists preco_total numeric(10,2) not null default 0;
alter table public.agendamentos add column if not exists inicio timestamptz;
alter table public.agendamentos add column if not exists fim timestamptz;
alter table public.agendamentos add column if not exists status text not null default 'confirmado';
alter table public.agendamentos add column if not exists token_hash text;

update public.agendamentos
set
  nome_cliente = coalesce(nullif(trim(nome_cliente), ''), nome_contato, 'Cliente'),
  duracao_total_min = greatest(5, coalesce(duracao_total_min, 30)),
  inicio = coalesce(inicio, data_hora, created_at),
  fim = coalesce(fim, coalesce(inicio, data_hora, created_at) + make_interval(mins => greatest(5, coalesce(duracao_total_min, 30))))
where inicio is null or fim is null or nome_cliente is null;

alter table public.agendamentos drop constraint if exists agendamentos_status_check;
alter table public.agendamentos
  add constraint agendamentos_status_check
  check (status in ('confirmado', 'cancelado', 'concluido', 'faltou'));

alter table public.agendamentos drop constraint if exists agendamentos_duracao_check;
alter table public.agendamentos
  add constraint agendamentos_duracao_check
  check (duracao_total_min between 5 and 2000);

alter table public.agendamentos drop constraint if exists agendamentos_preco_check;
alter table public.agendamentos
  add constraint agendamentos_preco_check
  check (preco_total >= 0);

alter table public.agendamentos drop constraint if exists agendamentos_nome_cliente_len_check;
alter table public.agendamentos
  add constraint agendamentos_nome_cliente_len_check
  check (nome_cliente is null or char_length(trim(nome_cliente)) between 1 and 80);

alter table public.agendamentos drop constraint if exists agendamentos_observacao_len_check;
alter table public.agendamentos
  add constraint agendamentos_observacao_len_check
  check (char_length(coalesce(observacao, '')) <= 200);

alter table public.agendamentos drop constraint if exists agendamentos_telefone_check;
alter table public.agendamentos
  add constraint agendamentos_telefone_check
  check (char_length(regexp_replace(telefone, '\D', '', 'g')) between 10 and 13);

alter table public.agendamentos drop constraint if exists agendamentos_intervalo_check;
alter table public.agendamentos
  add constraint agendamentos_intervalo_check
  check (inicio is null or fim is null or (fim > inicio and fim = inicio + make_interval(mins => duracao_total_min)));

-- Trava definitiva no banco contra sobreposição de intervalos [inicio, fim) por site e profissional
alter table public.agendamentos drop constraint if exists agendamentos_no_overlap_excl;
alter table public.agendamentos
  add constraint agendamentos_no_overlap_excl
  exclude using gist (
    site_id with =,
    coalesce(profissional_id, '') with =,
    tstzrange(inicio, fim, '[)') with &&
  )
  where (site_id is not null and inicio is not null and fim is not null and status <> 'cancelado');

create index if not exists idx_agendamentos_site_inicio on public.agendamentos (site_id, inicio);
create index if not exists idx_agendamentos_token_hash on public.agendamentos (site_id, token_hash) where token_hash is not null;

-- Helper: resolve expediente de um dia da semana (America/Sao_Paulo) dentro de config->horarios
create or replace function public._agenda_expediente_sp(_horarios jsonb, _data date)
returns table(aberto boolean, abre text, fecha text)
language sql
immutable
set search_path = public
as $$
  with mapa as (
    select extract(dow from _data)::integer as dow
  ),
  alvo as (
    select
      case (select dow from mapa)
        when 0 then 6
        else (select dow from mapa) - 1
      end as idx_seg_dom
  ),
  item as (
    select _horarios -> (select idx_seg_dom from alvo) as obj
  )
  select
    coalesce((obj->>'aberto')::boolean, false) as aberto,
    coalesce(obj->>'abre', '') as abre,
    coalesce(obj->>'fecha', '') as fecha
  from item;
$$;

-- Helper: calcula duração total autoritativa dos serviços no banco
create or replace function public._agenda_resolver_servicos(_site_id uuid, _servico_ids text[], _intervalo_entre integer)
returns table(snapshots jsonb, duracao_total integer, preco_total numeric)
language plpgsql
stable
set search_path = public
as $$
declare
  _id text;
  _row record;
  _snaps jsonb := '[]'::jsonb;
  _dur integer := 0;
  _preco numeric := 0;
  _qtd integer := 0;
  _dur_srv integer;
  _intervalo_srv integer;
  _extra integer := greatest(0, least(30, coalesce(_intervalo_entre, 0)));
begin
  if _servico_ids is null or array_length(_servico_ids, 1) is null then
    raise exception 'Selecione pelo menos um serviço.';
  end if;

  foreach _id in array array(select distinct trim(x) from unnest(_servico_ids) as x where trim(x) <> '')
  loop
    select s.codigo_item, s.nome, s.duracao_min, s.intervalo_min, s.preco
      into _row
      from public.servicos_site s
      where s.site_id = _site_id
        and s.codigo_item = _id
        and s.ativo = true
      limit 1;

    if not found then
      raise exception 'Um ou mais serviços selecionados não existem neste site.';
    end if;

    _qtd := _qtd + 1;
    _dur_srv := greatest(5, least(480, coalesce(_row.duracao_min, 30)));
    _intervalo_srv := greatest(0, least(30, coalesce(_row.intervalo_min, 0)));
    _dur := _dur + _dur_srv + _intervalo_srv;
    _preco := _preco + coalesce(_row.preco, 0);
    _snaps := _snaps || jsonb_build_array(
      jsonb_build_object(
        'id', _row.codigo_item,
        'nome', _row.nome,
        'duracao_min', _dur_srv,
        'intervalo_min', _intervalo_srv,
        'preco', _row.preco
      )
    );
  end loop;

  if _qtd = 0 then
    raise exception 'Selecione pelo menos um serviço.';
  end if;

  if _extra > 0 then
    _dur := _dur + _extra;
  end if;

  return query select _snaps, _dur, round(_preco, 2);
end;
$$;

-- 6.4) RPC pública: retorna APENAS horários livres (nenhum dado pessoal de clientes é retornado!)
create or replace function public.get_horarios_livres(
  _slug text,
  _data date,
  _servico_ids text[],
  _profissional_id text default null
)
returns table(hora text, inicio timestamptz, fim timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  _site record;
  _agenda jsonb;
  _passo integer;
  _antecedencia integer;
  _limite_dias integer;
  _intervalo_entre integer;
  _duracao_total integer;
  _exp record;
  _hoje_sp date := (now() at time zone 'America/Sao_Paulo')::date;
  _abertura timestamptz;
  _fechamento timestamptz;
  _cursor timestamptz;
  _cand_fim timestamptz;
  _min_permitido timestamptz;
  _pausa jsonb;
  _p_ini timestamptz;
  _p_fim timestamptz;
  _colide boolean;
begin
  select s.id, s.config, s.publicado, c.status as cliente_status
    into _site
    from public.sites_gerados s
    join public.clientes c on c.id = s.cliente_id
    where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
      and s.publicado = true
      and c.status = 'ativo'
    limit 1;

  if not found then
    return;
  end if;

  _agenda := coalesce(_site.config->'agenda', '{}'::jsonb);
  if coalesce((_agenda->>'ativa')::boolean, false) is not true then
    return;
  end if;

  _passo := greatest(5, least(30, coalesce(nullif(_agenda->>'passo_min', '')::integer, 10)));
  _antecedencia := greatest(0, least(1440, coalesce(nullif(_agenda->>'antecedencia_min', '')::integer, 60)));
  _limite_dias := greatest(1, least(90, coalesce(nullif(_agenda->>'limite_dias', '')::integer, 30)));
  _intervalo_entre := greatest(0, least(30, coalesce(nullif(_agenda->>'intervalo_entre_min', '')::integer, 0)));

  if _data < _hoje_sp or (_data - _hoje_sp) > _limite_dias then
    return;
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(_agenda->'dias_bloqueados', '[]'::jsonb)) as dt(val)
    where dt.val = to_char(_data, 'YYYY-MM-DD')
  ) then
    return;
  end if;

  select * into _exp from public._agenda_expediente_sp(_site.config->'horarios', _data);
  if not coalesce(_exp.aberto, false) or _exp.abre !~ '^\d{2}:\d{2}$' or _exp.fecha !~ '^\d{2}:\d{2}$' then
    return;
  end if;

  select duracao_total into _duracao_total
    from public._agenda_resolver_servicos(_site.id, _servico_ids, _intervalo_entre);

  _abertura := ((_data::text || ' ' || _exp.abre || ':00')::timestamp at time zone 'America/Sao_Paulo');
  _fechamento := ((_data::text || ' ' || _exp.fecha || ':00')::timestamp at time zone 'America/Sao_Paulo');
  if _fechamento <= _abertura then
    return;
  end if;

  _min_permitido := now() + make_interval(mins => _antecedencia);
  _cursor := _abertura;

  while _cursor + make_interval(mins => _duracao_total) <= _fechamento loop
    _cand_fim := _cursor + make_interval(mins => _duracao_total);
    _colide := false;

    if _cursor < _min_permitido then
      _colide := true;
    end if;

    if not _colide then
      for _pausa in select value from jsonb_array_elements(coalesce(_agenda->'pausas', '[]'::jsonb))
      loop
        if (_pausa->>'inicio') ~ '^\d{2}:\d{2}$' and (_pausa->>'fim') ~ '^\d{2}:\d{2}$' then
          _p_ini := ((_data::text || ' ' || (_pausa->>'inicio') || ':00')::timestamp at time zone 'America/Sao_Paulo');
          _p_fim := ((_data::text || ' ' || (_pausa->>'fim') || ':00')::timestamp at time zone 'America/Sao_Paulo');
          if _p_fim > _p_ini and tstzrange(_cursor, _cand_fim, '[)') && tstzrange(_p_ini, _p_fim, '[)') then
            _colide := true;
            exit;
          end if;
        end if;
      end loop;
    end if;

    if not _colide then
      if exists (
        select 1
        from public.agendamentos a
        where a.site_id = _site.id
          and a.status <> 'cancelado'
          and coalesce(a.profissional_id, '') = coalesce(_profissional_id, '')
          and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_cursor, _cand_fim, '[)')
      ) then
        _colide := true;
      end if;
    end if;

    if not _colide then
      hora := to_char(_cursor at time zone 'America/Sao_Paulo', 'HH24:MI');
      inicio := _cursor;
      fim := _cand_fim;
      return next;
    end if;

    _cursor := _cursor + make_interval(mins => _passo);
  end loop;
end;
$$;

revoke all on function public.get_horarios_livres(text, date, text[], text) from public;
grant execute on function public.get_horarios_livres(text, date, text[], text) to anon, authenticated;

-- 6.5) RPC pública: cria agendamento com duração calculada no banco, trava GIST e anti-abuso
create or replace function public.criar_agendamento_publico(
  _slug text,
  _servico_ids text[],
  _inicio timestamptz,
  _nome text,
  _telefone text,
  _profissional_id text default null,
  _observacao text default ''
)
returns table(agendamento jsonb, codigo_cancelamento text)
language plpgsql
security definer
set search_path = public
as $$
declare
  _site record;
  _agenda jsonb;
  _antecedencia integer;
  _limite_dias integer;
  _intervalo_entre integer;
  _srv record;
  _fim timestamptz;
  _data_sp date;
  _hoje_sp date := (now() at time zone 'America/Sao_Paulo')::date;
  _exp record;
  _abertura timestamptz;
  _fechamento timestamptz;
  _pausa jsonb;
  _p_ini timestamptz;
  _p_fim timestamptz;
  _nome_limpo text := left(trim(coalesce(_nome, '')), 80);
  _tel_digitos text := regexp_replace(coalesce(_telefone, ''), '\D', '', 'g');
  _obs_limpo text := left(trim(coalesce(_observacao, '')), 200);
  _codigo text;
  _hash text;
  _prof_nome text;
  _futuros integer;
  _criado public.agendamentos%rowtype;
begin
  if _nome_limpo = '' then
    raise exception 'Informe seu nome para confirmar o agendamento.';
  end if;

  if _tel_digitos ~ '^55\d{10,11}$' then
    _tel_digitos := substr(_tel_digitos, 3);
  end if;
  if char_length(_tel_digitos) not in (10, 11) then
    raise exception 'Informe um WhatsApp válido com DDD (10 ou 11 dígitos).';
  end if;

  select s.id, s.cliente_id, s.config, s.publicado, c.status as cliente_status
    into _site
    from public.sites_gerados s
    join public.clientes c on c.id = s.cliente_id
    where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
      and s.publicado = true
    limit 1;

  if not found then
    raise exception 'Este site não está disponível para agendamentos no momento.';
  end if;

  if _site.cliente_status = 'suspenso' then
    raise exception 'Site temporariamente suspenso. Entre em contato com o suporte.';
  end if;

  _agenda := coalesce(_site.config->'agenda', '{}'::jsonb);
  if coalesce((_agenda->>'ativa')::boolean, false) is not true then
    raise exception 'Agendamento online desativado neste site.';
  end if;

  _antecedencia := greatest(0, least(1440, coalesce(nullif(_agenda->>'antecedencia_min', '')::integer, 60)));
  _limite_dias := greatest(1, least(90, coalesce(nullif(_agenda->>'limite_dias', '')::integer, 30)));
  _intervalo_entre := greatest(0, least(30, coalesce(nullif(_agenda->>'intervalo_entre_min', '')::integer, 0)));

  select * into _srv from public._agenda_resolver_servicos(_site.id, _servico_ids, _intervalo_entre);
  _fim := _inicio + make_interval(mins => _srv.duracao_total);
  _data_sp := (_inicio at time zone 'America/Sao_Paulo')::date;

  if _data_sp < _hoje_sp or (_data_sp - _hoje_sp) > _limite_dias then
    raise exception 'Agendamentos disponíveis apenas para os próximos % dia(s).', _limite_dias;
  end if;

  if _inicio < now() + make_interval(mins => _antecedencia) then
    raise exception 'Este horário exige antecedência mínima de % minuto(s).', _antecedencia;
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(_agenda->'dias_bloqueados', '[]'::jsonb)) as dt(val)
    where dt.val = to_char(_data_sp, 'YYYY-MM-DD')
  ) then
    raise exception 'Não há atendimento nesta data (dia bloqueado).';
  end if;

  select * into _exp from public._agenda_expediente_sp(_site.config->'horarios', _data_sp);
  if not coalesce(_exp.aberto, false) or _exp.abre !~ '^\d{2}:\d{2}$' or _exp.fecha !~ '^\d{2}:\d{2}$' then
    raise exception 'O estabelecimento está fechado neste dia da semana.';
  end if;

  _abertura := ((_data_sp::text || ' ' || _exp.abre || ':00')::timestamp at time zone 'America/Sao_Paulo');
  _fechamento := ((_data_sp::text || ' ' || _exp.fecha || ':00')::timestamp at time zone 'America/Sao_Paulo');

  if _inicio < _abertura or _fim > _fechamento then
    raise exception 'O serviço selecionado ultrapassa o horário de funcionamento.';
  end if;

  for _pausa in select value from jsonb_array_elements(coalesce(_agenda->'pausas', '[]'::jsonb))
  loop
    if (_pausa->>'inicio') ~ '^\d{2}:\d{2}$' and (_pausa->>'fim') ~ '^\d{2}:\d{2}$' then
      _p_ini := ((_data_sp::text || ' ' || (_pausa->>'inicio') || ':00')::timestamp at time zone 'America/Sao_Paulo');
      _p_fim := ((_data_sp::text || ' ' || (_pausa->>'fim') || ':00')::timestamp at time zone 'America/Sao_Paulo');
      if _p_fim > _p_ini and tstzrange(_inicio, _fim, '[)') && tstzrange(_p_ini, _p_fim, '[)') then
        raise exception 'O horário selecionado invade o intervalo de pausa do estabelecimento.';
      end if;
    end if;
  end loop;

  -- Limite anti-abuso: máximo 3 agendamentos futuros ativos por telefone neste site
  select count(*) into _futuros
    from public.agendamentos a
    where a.site_id = _site.id
      and a.telefone = _tel_digitos
      and a.status <> 'cancelado'
      and a.fim > now();

  if _futuros >= 3 then
    raise exception 'Limite de 3 agendamentos futuros ativos atingido para este telefone neste site.';
  end if;

  if _profissional_id is not null then
    select nome into _prof_nome
      from public.profissionais_site
      where site_id = _site.id and id = _profissional_id
      limit 1;
  end if;

  _codigo := upper(left(replace(gen_random_uuid()::text, '-', ''), 20));
  _hash := encode(sha256(convert_to(_codigo, 'UTF8')), 'hex');

  begin
    insert into public.agendamentos (
      site_id, cliente_id, profissional_id, profissional_nome,
      nome_cliente, nome_contato, telefone, servicos,
      duracao_total_min, preco_total, inicio, fim, data_hora,
      status, observacao, token_hash
    )
    values (
      _site.id, _site.cliente_id, nullif(trim(coalesce(_profissional_id, '')), ''), _prof_nome,
      _nome_limpo, _nome_limpo, _tel_digitos, _srv.snapshots,
      _srv.duracao_total, _srv.preco_total, _inicio, _fim, _inicio,
      'confirmado', _obs_limpo, _hash
    )
    returning * into _criado;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
  end;

  agendamento := jsonb_build_object(
    'id', _criado.id,
    'site_id', _criado.site_id,
    'profissional_id', _criado.profissional_id,
    'profissional_nome', _criado.profissional_nome,
    'nome_cliente', _criado.nome_cliente,
    'telefone', _criado.telefone,
    'servicos', _criado.servicos,
    'duracao_total_min', _criado.duracao_total_min,
    'preco_total', _criado.preco_total,
    'inicio', _criado.inicio,
    'fim', _criado.fim,
    'status', _criado.status,
    'observacao', _criado.observacao,
    'created_at', _criado.created_at
  );
  codigo_cancelamento := _codigo;
  return next;
end;
$$;

revoke all on function public.criar_agendamento_publico(text, text[], timestamptz, text, text, text, text) from public;
grant execute on function public.criar_agendamento_publico(text, text[], timestamptz, text, text, text, text) to anon, authenticated;

-- 6.6) RPC pública: cancelamento e remarcação via hash do código secreto
create or replace function public.cancelar_agendamento_publico(_slug text, _codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _site_id uuid;
  _hash text := encode(sha256(convert_to(upper(trim(coalesce(_codigo, ''))), 'UTF8')), 'hex');
  _atualizado public.agendamentos%rowtype;
begin
  select s.id into _site_id
    from public.sites_gerados s
    where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
    limit 1;

  if _site_id is null then
    raise exception 'Site não encontrado.';
  end if;

  update public.agendamentos
     set status = 'cancelado'
   where site_id = _site_id
     and token_hash = _hash
     and status <> 'cancelado'
   returning * into _atualizado;

  if not found then
    raise exception 'Código inválido ou agendamento já cancelado.';
  end if;

  return jsonb_build_object(
    'id', _atualizado.id,
    'site_id', _atualizado.site_id,
    'profissional_id', _atualizado.profissional_id,
    'profissional_nome', _atualizado.profissional_nome,
    'nome_cliente', _atualizado.nome_cliente,
    'telefone', _atualizado.telefone,
    'servicos', _atualizado.servicos,
    'duracao_total_min', _atualizado.duracao_total_min,
    'preco_total', _atualizado.preco_total,
    'inicio', _atualizado.inicio,
    'fim', _atualizado.fim,
    'status', _atualizado.status,
    'observacao', _atualizado.observacao,
    'created_at', _atualizado.created_at
  );
end;
$$;

revoke all on function public.cancelar_agendamento_publico(text, text) from public;
grant execute on function public.cancelar_agendamento_publico(text, text) to anon, authenticated;

create or replace function public.remarcar_agendamento_publico(
  _slug text,
  _codigo text,
  _novo_inicio timestamptz,
  _profissional_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _site record;
  _agenda jsonb;
  _antecedencia integer;
  _limite_dias integer;
  _hash text := encode(sha256(convert_to(upper(trim(coalesce(_codigo, ''))), 'UTF8')), 'hex');
  _atual public.agendamentos%rowtype;
  _novo_fim timestamptz;
  _data_sp date;
  _hoje_sp date := (now() at time zone 'America/Sao_Paulo')::date;
  _exp record;
  _abertura timestamptz;
  _fechamento timestamptz;
  _pausa jsonb;
  _p_ini timestamptz;
  _p_fim timestamptz;
  _atualizado public.agendamentos%rowtype;
begin
  select s.id, s.config, s.publicado, c.status as cliente_status
    into _site
    from public.sites_gerados s
    join public.clientes c on c.id = s.cliente_id
    where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
      and s.publicado = true
      and c.status = 'ativo'
    limit 1;

  if not found then
    raise exception 'Site não disponível para remarcação.';
  end if;

  select * into _atual
    from public.agendamentos
    where site_id = _site.id
      and token_hash = _hash
      and status <> 'cancelado'
    limit 1;

  if not found then
    raise exception 'Código inválido ou agendamento cancelado.';
  end if;

  _agenda := coalesce(_site.config->'agenda', '{}'::jsonb);
  _antecedencia := greatest(0, least(1440, coalesce(nullif(_agenda->>'antecedencia_min', '')::integer, 60)));
  _limite_dias := greatest(1, least(90, coalesce(nullif(_agenda->>'limite_dias', '')::integer, 30)));

  _novo_fim := _novo_inicio + make_interval(mins => _atual.duracao_total_min);
  _data_sp := (_novo_inicio at time zone 'America/Sao_Paulo')::date;

  if _data_sp < _hoje_sp or (_data_sp - _hoje_sp) > _limite_dias then
    raise exception 'Agendamentos disponíveis apenas para os próximos % dia(s).', _limite_dias;
  end if;

  if _novo_inicio < now() + make_interval(mins => _antecedencia) then
    raise exception 'Este horário exige antecedência mínima de % minuto(s).', _antecedencia;
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(_agenda->'dias_bloqueados', '[]'::jsonb)) as dt(val)
    where dt.val = to_char(_data_sp, 'YYYY-MM-DD')
  ) then
    raise exception 'Não há atendimento nesta data (dia bloqueado).';
  end if;

  select * into _exp from public._agenda_expediente_sp(_site.config->'horarios', _data_sp);
  if not coalesce(_exp.aberto, false) or _exp.abre !~ '^\d{2}:\d{2}$' or _exp.fecha !~ '^\d{2}:\d{2}$' then
    raise exception 'O estabelecimento está fechado neste dia da semana.';
  end if;

  _abertura := ((_data_sp::text || ' ' || _exp.abre || ':00')::timestamp at time zone 'America/Sao_Paulo');
  _fechamento := ((_data_sp::text || ' ' || _exp.fecha || ':00')::timestamp at time zone 'America/Sao_Paulo');

  if _novo_inicio < _abertura or _novo_fim > _fechamento then
    raise exception 'O serviço selecionado ultrapassa o horário de funcionamento.';
  end if;

  for _pausa in select value from jsonb_array_elements(coalesce(_agenda->'pausas', '[]'::jsonb))
  loop
    if (_pausa->>'inicio') ~ '^\d{2}:\d{2}$' and (_pausa->>'fim') ~ '^\d{2}:\d{2}$' then
      _p_ini := ((_data_sp::text || ' ' || (_pausa->>'inicio') || ':00')::timestamp at time zone 'America/Sao_Paulo');
      _p_fim := ((_data_sp::text || ' ' || (_pausa->>'fim') || ':00')::timestamp at time zone 'America/Sao_Paulo');
      if _p_fim > _p_ini and tstzrange(_novo_inicio, _novo_fim, '[)') && tstzrange(_p_ini, _p_fim, '[)') then
        raise exception 'O horário selecionado invade o intervalo de pausa do estabelecimento.';
      end if;
    end if;
  end loop;

  begin
    update public.agendamentos
       set inicio = _novo_inicio,
           fim = _novo_fim,
           data_hora = _novo_inicio,
           profissional_id = coalesce(nullif(trim(coalesce(_profissional_id, '')), ''), profissional_id)
     where id = _atual.id
     returning * into _atualizado;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
  end;

  return jsonb_build_object(
    'id', _atualizado.id,
    'site_id', _atualizado.site_id,
    'profissional_id', _atualizado.profissional_id,
    'profissional_nome', _atualizado.profissional_nome,
    'nome_cliente', _atualizado.nome_cliente,
    'telefone', _atualizado.telefone,
    'servicos', _atualizado.servicos,
    'duracao_total_min', _atualizado.duracao_total_min,
    'preco_total', _atualizado.preco_total,
    'inicio', _atualizado.inicio,
    'fim', _atualizado.fim,
    'status', _atualizado.status,
    'observacao', _atualizado.observacao,
    'created_at', _atualizado.created_at
  );
end;
$$;

revoke all on function public.remarcar_agendamento_publico(text, text, timestamptz, text) from public;
grant execute on function public.remarcar_agendamento_publico(text, text, timestamptz, text) to anon, authenticated;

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
grant select, insert, update, delete on table public.sites_gerados to authenticated;
grant select, insert, update, delete on table public.servicos_site to authenticated;
grant select, insert, update, delete on table public.profissionais_site to authenticated;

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

drop policy if exists "sites_gerados_select" on public.sites_gerados;
drop policy if exists "sites_gerados_insert" on public.sites_gerados;
drop policy if exists "sites_gerados_update" on public.sites_gerados;
drop policy if exists "sites_gerados_delete" on public.sites_gerados;

drop policy if exists "servicos_site_select" on public.servicos_site;
drop policy if exists "servicos_site_write" on public.servicos_site;
drop policy if exists "profissionais_site_select" on public.profissionais_site;
drop policy if exists "profissionais_site_write" on public.profissionais_site;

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

-- sites_gerados: admin gerencia tudo; dono lê apenas os próprios sites
create policy "sites_gerados_select"
  on public.sites_gerados
  for select
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.clientes c
      where c.id = sites_gerados.cliente_id
        and c.owner_id = (select auth.uid())
    )
  );

create policy "sites_gerados_insert"
  on public.sites_gerados
  for insert
  to authenticated
  with check (
    public.has_role((select auth.uid()), 'admin')
  );

create policy "sites_gerados_update"
  on public.sites_gerados
  for update
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
  )
  with check (
    public.has_role((select auth.uid()), 'admin')
  );

create policy "sites_gerados_delete"
  on public.sites_gerados
  for delete
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
  );

-- servicos_site e profissionais_site: admin escreve; dono do site ativo lê
create policy "servicos_site_select"
  on public.servicos_site
  for select
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.sites_gerados s
      join public.clientes c on c.id = s.cliente_id
      where s.id = servicos_site.site_id
        and c.owner_id = (select auth.uid())
        and public.site_ativo(c.id)
    )
  );

create policy "servicos_site_write"
  on public.servicos_site
  for all
  to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

create policy "profissionais_site_select"
  on public.profissionais_site
  for select
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.sites_gerados s
      join public.clientes c on c.id = s.cliente_id
      where s.id = profissionais_site.site_id
        and c.owner_id = (select auth.uid())
        and public.site_ativo(c.id)
    )
  );

create policy "profissionais_site_write"
  on public.profissionais_site
  for all
  to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

-- =============================================================================
-- 9) STORAGE PARA FOTOS DE SITES (bucket público restrito a MIME seguro + RLS admin)
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-imagens',
  'site-imagens',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "site_imagens_public_select" on storage.objects;
drop policy if exists "site_imagens_admin_insert" on storage.objects;
drop policy if exists "site_imagens_admin_update" on storage.objects;
drop policy if exists "site_imagens_admin_delete" on storage.objects;

create policy "site_imagens_public_select"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'site-imagens');

create policy "site_imagens_admin_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'site-imagens'
    and public.has_role((select auth.uid()), 'admin')
    and name ~ '^[0-9a-fA-F-]{36}/[a-zA-Z0-9_-]{6,64}\.(webp|jpg|jpeg|png)$'
    and exists (
      select 1
      from public.sites_gerados s
      where s.id::text = (storage.foldername(name))[1]
    )
  );

create policy "site_imagens_admin_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'site-imagens'
    and public.has_role((select auth.uid()), 'admin')
  )
  with check (
    bucket_id = 'site-imagens'
    and public.has_role((select auth.uid()), 'admin')
    and name ~ '^[0-9a-fA-F-]{36}/[a-zA-Z0-9_-]{6,64}\.(webp|jpg|jpeg|png)$'
    and exists (
      select 1
      from public.sites_gerados s
      where s.id::text = (storage.foldername(name))[1]
    )
  );

create policy "site_imagens_admin_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'site-imagens'
    and public.has_role((select auth.uid()), 'admin')
  );

-- =============================================================================
-- CADASTRE SEU USUÁRIO COMO ADMIN (onde achar o UUID: Authentication > Users)
-- Descomente a linha abaixo, cole o UUID e execute uma vez:
-- =============================================================================
-- insert into public.user_roles (user_id, role) values ('COLE-O-UUID-DO-MEU-USUARIO', 'admin');
