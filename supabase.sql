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
  check (template_id in ('barbearia', 'salao', 'restaurante', 'clinica', 'academia', 'loja-virtual', 'imobiliaria'));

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

-- Catálogo completo de profissionais por site (100% isolado por site_id)
create table if not exists public.profissionais (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites_gerados(id) on delete cascade,
  codigo_publico text not null,
  codigo_legado text,
  nome text not null check (char_length(trim(nome)) between 1 and 80),
  especialidade text not null default '' check (char_length(especialidade) <= 60),
  foto_path text not null default '' check (char_length(foto_path) <= 420000),
  foto_alt text not null default '' check (char_length(foto_alt) <= 140),
  ativo boolean not null default true,
  ordem integer not null default 0 check (ordem >= 0 and ordem <= 1000),
  horarios jsonb not null default '{}'::jsonb,
  comissao_percent numeric(5,2) not null default 0 check (comissao_percent >= 0 and comissao_percent <= 100),
  excluido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, codigo_publico),
  unique (id, site_id)
);

alter table public.profissionais add column if not exists codigo_legado text;
alter table public.profissionais add column if not exists foto_path text not null default '';
alter table public.profissionais add column if not exists foto_alt text not null default '';
alter table public.profissionais add column if not exists ativo boolean not null default true;
alter table public.profissionais add column if not exists ordem integer not null default 0;
alter table public.profissionais add column if not exists horarios jsonb not null default '{}'::jsonb;
alter table public.profissionais add column if not exists comissao_percent numeric(5,2) not null default 0;
alter table public.profissionais add column if not exists excluido_em timestamptz;
alter table public.profissionais add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_profissionais_site_ordem
  on public.profissionais (site_id, ativo, ordem)
  where excluido_em is null;

alter table public.profissionais drop constraint if exists profissionais_foto_alt_check;
alter table public.profissionais
  add constraint profissionais_foto_alt_check
  check (coalesce(foto_path, '') = '' or char_length(trim(coalesce(foto_alt, ''))) between 1 and 140);

alter table public.profissionais drop constraint if exists profissionais_comissao_check;
alter table public.profissionais
  add constraint profissionais_comissao_check
  check (comissao_percent >= 0 and comissao_percent <= 100);

create table if not exists public.profissional_servicos (
  profissional_id uuid not null,
  site_id uuid not null references public.sites_gerados(id) on delete cascade,
  servico_id text not null check (char_length(trim(servico_id)) between 1 and 60),
  duracao_min integer check (duracao_min is null or duracao_min between 5 and 480),
  preco numeric(10,2) check (preco is null or preco >= 0),
  comissao_percent numeric(5,2) check (comissao_percent is null or (comissao_percent >= 0 and comissao_percent <= 100)),
  primary key (profissional_id, servico_id),
  constraint profissional_servicos_prof_site_fk
    foreign key (profissional_id, site_id)
    references public.profissionais(id, site_id)
    on delete cascade
);

create index if not exists idx_profissional_servicos_site_servico
  on public.profissional_servicos (site_id, servico_id);

-- Helper: gera escala padrão de 7 dias para profissional herdando do salão
create or replace function public._agenda_default_horarios_profissional(_horarios_salao jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  _dias_nomes text[] := array['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  _dias_json jsonb := '[]'::jsonb;
  _i integer;
  _salao_dia jsonb;
  _aberto boolean;
  _abre text;
  _fecha text;
  _turnos jsonb;
begin
  for _i in 0..6 loop
    _salao_dia := coalesce(_horarios_salao, '[]'::jsonb) -> _i;
    _aberto := case
      when _salao_dia is not null then coalesce((_salao_dia->>'aberto')::boolean, false)
      else (_i < 6)
    end;
    _abre := coalesce(nullif(trim(_salao_dia->>'abre'), ''), '09:00');
    _fecha := coalesce(nullif(trim(_salao_dia->>'fecha'), ''), '18:00');
    if _abre !~ '^(?:[01]\d|2[0-3]):[0-5]\d$' then _abre := '09:00'; end if;
    if _fecha !~ '^(?:[01]\d|2[0-3]):[0-5]\d$' then _fecha := '18:00'; end if;
    if _fecha <= _abre then
      _abre := '09:00';
      _fecha := '18:00';
    end if;

    _turnos := case
      when _aberto then jsonb_build_array(jsonb_build_object('inicio', _abre, 'fim', _fecha))
      else '[]'::jsonb
    end;

    _dias_json := _dias_json || jsonb_build_array(
      jsonb_build_object(
        'dia', _dias_nomes[_i + 1],
        'aberto', _aberto,
        'turnos', _turnos
      )
    );
  end loop;

  return jsonb_build_object(
    'usar_horario_salao', true,
    'dias', _dias_json,
    'pausas', '[]'::jsonb,
    'dias_bloqueados', '[]'::jsonb
  );
end;
$$;

-- Trigger: impede vínculo cruzado entre profissional de um site e serviço de outro site
create or replace function public.handle_profissional_servicos_same_site()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _prof_site uuid;
begin
  select p.site_id into _prof_site
    from public.profissionais p
    where p.id = new.profissional_id;

  if _prof_site is null or _prof_site <> new.site_id then
    raise exception 'Vínculo inválido: a profissional não pertence a este site.';
  end if;

  if not exists (
    select 1
    from public.servicos_site s
    where s.site_id = new.site_id
      and s.codigo_item = new.servico_id
  ) then
    raise exception 'Vínculo inválido: o serviço % não pertence a este site.', new.servico_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profissional_servicos_same_site on public.profissional_servicos;
create trigger trg_profissional_servicos_same_site
  before insert or update on public.profissional_servicos
  for each row
  execute function public.handle_profissional_servicos_same_site();

-- Trigger: updated_at + bloqueio de exclusão física ou lógica com agendamentos futuros
create or replace function public.handle_profissionais_protecao()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    -- Permite delete em cascata somente quando o site pai não existe mais
    if exists (select 1 from public.sites_gerados s where s.id = old.site_id) then
      raise exception 'Exclusão física de profissionais não é permitida; utilize exclusão lógica.';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.site_id is distinct from old.site_id then
      raise exception 'Não é permitido mover uma profissional para outro site.';
    end if;
    if old.excluido_em is null and new.excluido_em is not null then
      if exists (
        select 1
        from public.agendamentos a
        where a.profissional_id = old.id
          and a.status <> 'cancelado'
          and a.fim > now()
      ) then
        raise exception 'Há agendamentos futuros; desative ou remarque antes';
      end if;
      new.ativo := false;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profissionais_protecao_exclusao on public.profissionais;
create trigger trg_profissionais_protecao_exclusao
  before update or delete on public.profissionais
  for each row
  execute function public.handle_profissionais_protecao();

-- Sincroniza servicos_site sem apagar vínculos existentes e faz seed inicial de profissionais (1x por site)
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
  _p_idx integer := 0;
  _codigos text[] := '{}'::text[];
  _codigo text;
  _new_prof_id uuid;
  _cod_pub text;
begin
  for _srv in
    select value from jsonb_array_elements(coalesce(new.config->'servicos', '[]'::jsonb))
  loop
    _idx := _idx + 1;
    if nullif(trim(coalesce(_srv->>'nome', '')), '') is not null then
      _codigo := coalesce(nullif(trim(_srv->>'id'), ''), 'srv-' || _idx);
      _codigos := array_append(_codigos, _codigo);

      insert into public.servicos_site (
        site_id, codigo_item, nome, descricao, preco, duracao_min, intervalo_min, ativo, ordem
      )
      values (
        new.id,
        _codigo,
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
            ativo = true,
            ordem = excluded.ordem;
    end if;
  end loop;

  delete from public.servicos_site
   where site_id = new.id
     and not (codigo_item = any(_codigos));

  -- Seed inicial não destrutivo: só executa quando o site ainda não possui nenhuma profissional cadastrada
  if not exists (select 1 from public.profissionais where site_id = new.id) then
    for _prof in
      select value from jsonb_array_elements(coalesce(new.config->'agenda'->'profissionais', '[]'::jsonb))
    loop
      if nullif(trim(coalesce(_prof->>'nome', '')), '') is not null then
        _cod_pub := coalesce(
          nullif(left(trim(coalesce(_prof->>'id', '')), 64), ''),
          'eq-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
        );
        insert into public.profissionais (
          site_id, codigo_publico, codigo_legado, nome, especialidade,
          foto_path, foto_alt, ativo, ordem, horarios, comissao_percent
        )
        values (
          new.id,
          _cod_pub,
          nullif(left(trim(coalesce(_prof->>'id', '')), 64), ''),
          left(trim(_prof->>'nome'), 80),
          left(coalesce(_prof->>'especialidade', ''), 60),
          left(coalesce(_prof->>'foto', ''), 420000),
          case
            when coalesce(_prof->>'foto', '') <> '' then
              left(coalesce(nullif(trim(_prof->>'fotoAlt'), ''), 'Foto de ' || trim(_prof->>'nome')), 140)
            else ''
          end,
          true,
          _p_idx,
          public._agenda_default_horarios_profissional(new.config->'horarios'),
          0
        )
        on conflict (site_id, codigo_publico) do nothing
        returning id into _new_prof_id;

        if _new_prof_id is not null then
          insert into public.profissional_servicos (profissional_id, site_id, servico_id)
          select _new_prof_id, new.id, ss.codigo_item
            from public.servicos_site ss
            where ss.site_id = new.id
          on conflict do nothing;
        end if;

        _p_idx := _p_idx + 1;
      end if;
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sites_gerados_sync_agenda on public.sites_gerados;
create trigger trg_sites_gerados_sync_agenda
  after insert or update of config on public.sites_gerados
  for each row
  execute function public.handle_sites_gerados_sync_agenda();

-- Evolução idempotente da tabela agendamentos para intervalos [inicio, fim) + profissionais uuid + comissões
alter table public.agendamentos add column if not exists site_id uuid references public.sites_gerados(id) on delete cascade;
alter table public.agendamentos add column if not exists profissional_id uuid;
alter table public.agendamentos add column if not exists profissional_nome text;
alter table public.agendamentos add column if not exists nome_cliente text;
alter table public.agendamentos add column if not exists servicos jsonb not null default '[]'::jsonb;
alter table public.agendamentos add column if not exists duracao_total_min integer not null default 30;
alter table public.agendamentos add column if not exists preco_total numeric(10,2) not null default 0;
alter table public.agendamentos add column if not exists valor_servico numeric(12,2);
alter table public.agendamentos add column if not exists comissao_percent numeric(5,2);
alter table public.agendamentos add column if not exists comissao_valor numeric(12,2);
alter table public.agendamentos add column if not exists comissao_paga boolean not null default false;
alter table public.agendamentos add column if not exists inicio timestamptz;
alter table public.agendamentos add column if not exists fim timestamptz;
alter table public.agendamentos add column if not exists status text not null default 'confirmado';
alter table public.agendamentos add column if not exists token_hash text;

-- Migração idempotente e sem perda de dados: profissionais_site + config legada + text->uuid
do $$
declare
  _col_type text;
  _site record;
  _p record;
  _prof_leg record;
  _p_idx integer;
  _cod_pub text;
  _new_prof_id uuid;
begin
  -- 1) Garante backfill de sites_gerados que ainda não têm linhas em public.profissionais
  for _site in
    select s.id, s.config
      from public.sites_gerados s
      where not exists (select 1 from public.profissionais p where p.site_id = s.id)
  loop
    _p_idx := 0;
    for _p in
      select value
        from jsonb_array_elements(coalesce(_site.config->'agenda'->'profissionais', '[]'::jsonb))
    loop
      if nullif(trim(coalesce(_p.value->>'nome', '')), '') is not null then
        _cod_pub := coalesce(
          nullif(left(trim(coalesce(_p.value->>'id', '')), 64), ''),
          'eq-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
        );
        insert into public.profissionais (
          site_id, codigo_publico, codigo_legado, nome, especialidade,
          foto_path, foto_alt, ativo, ordem, horarios, comissao_percent
        )
        values (
          _site.id,
          _cod_pub,
          nullif(left(trim(coalesce(_p.value->>'id', '')), 64), ''),
          left(trim(_p.value->>'nome'), 80),
          left(coalesce(_p.value->>'especialidade', ''), 60),
          left(coalesce(_p.value->>'foto', ''), 420000),
          case
            when coalesce(_p.value->>'foto', '') <> '' then
              left(coalesce(nullif(trim(_p.value->>'fotoAlt'), ''), 'Foto de ' || trim(_p.value->>'nome')), 140)
            else ''
          end,
          true,
          _p_idx,
          public._agenda_default_horarios_profissional(_site.config->'horarios'),
          0
        )
        on conflict (site_id, codigo_publico) do nothing
        returning id into _new_prof_id;

        if _new_prof_id is not null then
          insert into public.profissional_servicos (profissional_id, site_id, servico_id)
          select _new_prof_id, _site.id, ss.codigo_item
            from public.servicos_site ss
            where ss.site_id = _site.id
          on conflict do nothing;
        end if;
        _p_idx := _p_idx + 1;
      end if;
    end loop;
  end loop;

  -- 2) Backfill complementar de profissionais_site se ainda houver registros não migrados
  if to_regclass('public.profissionais_site') is not null then
    for _prof_leg in
      select ps.site_id, ps.id as legado_id, ps.nome, ps.especialidade, ps.ativo, ps.created_at, sg.config
        from public.profissionais_site ps
        join public.sites_gerados sg on sg.id = ps.site_id
        where not exists (
          select 1
          from public.profissionais p
          where p.site_id = ps.site_id
            and (p.codigo_legado = ps.id or p.codigo_publico = ps.id)
        )
    loop
      insert into public.profissionais (
        site_id, codigo_publico, codigo_legado, nome, especialidade,
        ativo, ordem, horarios, comissao_percent, created_at
      )
      values (
        _prof_leg.site_id,
        left(_prof_leg.legado_id, 64),
        left(_prof_leg.legado_id, 64),
        left(trim(_prof_leg.nome), 80),
        left(coalesce(_prof_leg.especialidade, ''), 60),
        _prof_leg.ativo,
        0,
        public._agenda_default_horarios_profissional(_prof_leg.config->'horarios'),
        0,
        _prof_leg.created_at
      )
      on conflict (site_id, codigo_publico) do nothing
      returning id into _new_prof_id;

      if _new_prof_id is not null then
        insert into public.profissional_servicos (profissional_id, site_id, servico_id)
        select _new_prof_id, _prof_leg.site_id, ss.codigo_item
          from public.servicos_site ss
          where ss.site_id = _prof_leg.site_id
        on conflict do nothing;
      end if;
    end loop;
  end if;

  -- 3) Converte agendamentos.profissional_id de text -> uuid sem perder histórico
  select c.data_type into _col_type
    from information_schema.columns c
    where c.table_schema = 'public'
      and c.table_name = 'agendamentos'
      and c.column_name = 'profissional_id';

  if _col_type is not null and _col_type <> 'uuid' then
    -- Garante profissional histórica (excluída) para qualquer referência órfã existente
    execute $sql$
      insert into public.profissionais (
        site_id, codigo_publico, codigo_legado, nome, especialidade,
        ativo, ordem, horarios, comissao_percent, excluido_em
      )
      select distinct
        a.site_id,
        left(trim(a.profissional_id), 64),
        left(trim(a.profissional_id), 64),
        coalesce(nullif(trim(a.profissional_nome), ''), 'Profissional (histórico)'),
        '',
        false,
        999,
        public._agenda_default_horarios_profissional('[]'::jsonb),
        0,
        now()
      from public.agendamentos a
      where a.site_id is not null
        and nullif(trim(a.profissional_id), '') is not null
        and not exists (
          select 1
          from public.profissionais p
          where p.site_id = a.site_id
            and (
              p.id::text = trim(a.profissional_id)
              or p.codigo_legado = trim(a.profissional_id)
              or p.codigo_publico = trim(a.profissional_id)
            )
        )
      on conflict (site_id, codigo_publico) do nothing;
    $sql$;

    alter table public.agendamentos drop constraint if exists agendamentos_no_overlap_excl;
    alter table public.agendamentos rename column profissional_id to profissional_id_legacy;
    alter table public.agendamentos add column profissional_id uuid references public.profissionais(id) on delete set null;

    execute $sql$
      update public.agendamentos a
         set profissional_id = p.id
        from public.profissionais p
       where a.site_id = p.site_id
         and nullif(trim(a.profissional_id_legacy), '') is not null
         and (
           p.id::text = trim(a.profissional_id_legacy)
           or p.codigo_legado = trim(a.profissional_id_legacy)
           or p.codigo_publico = trim(a.profissional_id_legacy)
         );
    $sql$;

    alter table public.agendamentos drop column profissional_id_legacy;
  else
    if not exists (
      select 1 from pg_constraint where conname = 'agendamentos_profissional_id_fkey'
    ) then
      alter table public.agendamentos
        add constraint agendamentos_profissional_id_fkey
        foreign key (profissional_id) references public.profissionais(id) on delete set null;
    end if;
  end if;
end
$$;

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

alter table public.agendamentos drop constraint if exists agendamentos_valor_servico_check;
alter table public.agendamentos
  add constraint agendamentos_valor_servico_check
  check (valor_servico is null or valor_servico >= 0);

alter table public.agendamentos drop constraint if exists agendamentos_comissao_percent_check;
alter table public.agendamentos
  add constraint agendamentos_comissao_percent_check
  check (comissao_percent is null or (comissao_percent >= 0 and comissao_percent <= 100));

alter table public.agendamentos drop constraint if exists agendamentos_comissao_valor_check;
alter table public.agendamentos
  add constraint agendamentos_comissao_valor_check
  check (comissao_valor is null or comissao_valor >= 0);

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

-- Proteção financeira em agendamentos: impede alteração direta de colunas de preço/comissão fora de RPCs autorizadas
create or replace function public.handle_agendamentos_protecao_financeira()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _internal boolean := current_setting('app.internal_rpc', true) = '1';
begin
  if _internal or _uid is null then
    return new;
  end if;

  if not public.has_role(_uid, 'admin') then
    if tg_op = 'INSERT' then
      if new.valor_servico is not null
        or new.comissao_percent is not null
        or new.comissao_valor is not null
        or coalesce(new.comissao_paga, false) = true
      then
        raise exception 'Alteração financeira permitida apenas via sistema autorizado.';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.valor_servico is distinct from old.valor_servico
        or new.comissao_percent is distinct from old.comissao_percent
        or new.comissao_valor is distinct from old.comissao_valor
        or new.comissao_paga is distinct from old.comissao_paga
        or new.preco_total is distinct from old.preco_total
      then
        raise exception 'Alteração financeira permitida apenas via sistema autorizado.';
      end if;
    end if;
  else
    -- Mesmo para admin, evita corrupção manual de comissão fora de admin_alterar_status_agendamento / admin_marcar_comissao_paga
    if tg_op = 'UPDATE' then
      if new.valor_servico is distinct from old.valor_servico
        or new.comissao_percent is distinct from old.comissao_percent
        or new.comissao_valor is distinct from old.comissao_valor
        or new.comissao_paga is distinct from old.comissao_paga
      then
        raise exception 'Use os endpoints oficiais de conclusão e pagamento de comissão.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_agendamentos_protecao_financeira on public.agendamentos;
create trigger trg_agendamentos_protecao_financeira
  before insert or update on public.agendamentos
  for each row
  execute function public.handle_agendamentos_protecao_financeira();

-- Trava definitiva no banco contra sobreposição de intervalos [inicio, fim) por site e profissional
alter table public.agendamentos drop constraint if exists agendamentos_no_overlap_excl;
alter table public.agendamentos
  add constraint agendamentos_no_overlap_excl
  exclude using gist (
    site_id with =,
    coalesce(profissional_id, '00000000-0000-0000-0000-000000000000'::uuid) with =,
    tstzrange(inicio, fim, '[)') with &&
  )
  where (site_id is not null and inicio is not null and fim is not null and status <> 'cancelado');

create index if not exists idx_agendamentos_site_inicio on public.agendamentos (site_id, inicio);
create index if not exists idx_agendamentos_prof_inicio on public.agendamentos (profissional_id, inicio) where status <> 'cancelado';
create index if not exists idx_agendamentos_site_concluido on public.agendamentos (site_id, status, inicio) where status = 'concluido';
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

-- Helper: converte HH:MM em minutos do dia
create or replace function public._agenda_hhmm_para_min(_hora text)
returns integer
language sql
immutable
set search_path = public
as $$
  select case
    when _hora ~ '^(?:[01]\d|2[0-3]):[0-5]\d$' then
      (substr(_hora, 1, 2)::integer * 60) + substr(_hora, 4, 2)::integer
    else null::integer
  end;
$$;

-- Helper: valida intervalo [ini, fim) dentro do expediente e pausas do estabelecimento em _data_base
create or replace function public._agenda_intervalo_no_dia_estab(
  _site_config jsonb,
  _data_base date,
  _ini timestamptz,
  _fim timestamptz
)
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  _agenda jsonb := coalesce(_site_config->'agenda', '{}'::jsonb);
  _exp record;
  _abre_min integer;
  _fecha_min integer;
  _eh_virada boolean;
  _abertura timestamptz;
  _fechamento timestamptz;
  _pausa jsonb;
  _p_ini timestamptz;
  _p_fim timestamptz;
begin
  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(_agenda->'dias_bloqueados', '[]'::jsonb)) as dt(val)
    where dt.val = to_char(_data_base, 'YYYY-MM-DD')
  ) then
    return 'Não há atendimento nesta data (dia bloqueado).';
  end if;

  select * into _exp from public._agenda_expediente_sp(_site_config->'horarios', _data_base);
  _abre_min := public._agenda_hhmm_para_min(_exp.abre);
  _fecha_min := public._agenda_hhmm_para_min(_exp.fecha);
  if not coalesce(_exp.aberto, false) or _abre_min is null or _fecha_min is null or _fecha_min = _abre_min then
    return 'O estabelecimento está fechado neste dia da semana.';
  end if;

  _eh_virada := _fecha_min < _abre_min;
  _abertura := ((_data_base::text || ' ' || _exp.abre || ':00')::timestamp at time zone 'America/Sao_Paulo');
  _fechamento := ((_data_base::text || ' ' || _exp.fecha || ':00')::timestamp at time zone 'America/Sao_Paulo');
  if _eh_virada then
    _fechamento := _fechamento + interval '1 day';
  end if;

  if _ini < _abertura or _fim > _fechamento then
    return 'O serviço selecionado ultrapassa o horário de funcionamento.';
  end if;

  for _pausa in select value from jsonb_array_elements(coalesce(_agenda->'pausas', '[]'::jsonb))
  loop
    if (_pausa->>'inicio') ~ '^(?:[01]\d|2[0-3]):[0-5]\d$' and (_pausa->>'fim') ~ '^(?:[01]\d|2[0-3]):[0-5]\d$' then
      _p_ini := ((_data_base::text || ' ' || (_pausa->>'inicio') || ':00')::timestamp at time zone 'America/Sao_Paulo');
      _p_fim := ((_data_base::text || ' ' || (_pausa->>'fim') || ':00')::timestamp at time zone 'America/Sao_Paulo');
      if _eh_virada and _p_ini < _abertura then
        _p_ini := _p_ini + interval '1 day';
        _p_fim := _p_fim + interval '1 day';
      end if;
      if _p_fim <= _p_ini then
        _p_fim := _p_fim + interval '1 day';
      end if;
      if tstzrange(_ini, _fim, '[)') && tstzrange(_p_ini, _p_fim, '[)') then
        return 'O horário selecionado invade o intervalo de pausa do estabelecimento.';
      end if;
    end if;
  end loop;

  return null;
end;
$$;

-- Helper: valida interseção completa entre estabelecimento e escala individual da profissional
create or replace function public._agenda_profissional_atende_intervalo(
  _site_config jsonb,
  _prof_id uuid,
  _inicio timestamptz,
  _fim timestamptz
)
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  _data_ini date;
  _data_ontem date;
  _data_expediente date;
  _err_hoje text;
  _err_ontem text;
  _exp_ontem record;
  _o_abre integer;
  _o_fecha integer;
  _prof public.profissionais%rowtype;
  _horarios jsonb;
  _pausa jsonb;
  _p_ini timestamptz;
  _p_fim timestamptz;
  _dow integer;
  _idx_seg_dom integer;
  _dia_cfg jsonb;
  _turno jsonb;
  _t_ini timestamptz;
  _t_fim timestamptz;
  _cabe_turno boolean := false;
  _bloqueio jsonb;
  _bloq_ini timestamptz;
  _bloq_fim timestamptz;
  _bloq_prof text;
  _prof_codigo text;
  _prof_legado text;
begin
  if _inicio is null or _fim is null or _fim <= _inicio then
    return 'Intervalo de horário inválido.';
  end if;

  _data_ini := (_inicio at time zone 'America/Sao_Paulo')::date;
  _data_ontem := _data_ini - 1;
  _data_expediente := _data_ini;

  _err_hoje := public._agenda_intervalo_no_dia_estab(_site_config, _data_ini, _inicio, _fim);
  if _err_hoje is not null then
    select * into _exp_ontem from public._agenda_expediente_sp(_site_config->'horarios', _data_ontem);
    _o_abre := public._agenda_hhmm_para_min(_exp_ontem.abre);
    _o_fecha := public._agenda_hhmm_para_min(_exp_ontem.fecha);
    if coalesce(_exp_ontem.aberto, false) and _o_abre is not null and _o_fecha is not null and _o_fecha < _o_abre then
      _err_ontem := public._agenda_intervalo_no_dia_estab(_site_config, _data_ontem, _inicio, _fim);
      if _err_ontem is null then
        _data_expediente := _data_ontem;
      else
        return _err_ontem;
      end if;
    else
      return _err_hoje;
    end if;
  end if;

  -- Bloqueios pontuais do painel do dono (folga/horário indisponível):
  -- sem profissional bloqueia o estabelecimento; com código, só ele.
  if _prof_id is not null then
    select p.codigo_publico, p.codigo_legado
      into _prof_codigo, _prof_legado
      from public.profissionais p
     where p.id = _prof_id
     limit 1;
  end if;

  for _bloqueio in
    select value
      from jsonb_array_elements(coalesce(_site_config->'agenda'->'bloqueios_intervalos', '[]'::jsonb))
  loop
    _bloq_prof := nullif(trim(coalesce(_bloqueio->>'profissional_codigo', '')), '');
    if _bloq_prof is null
       or (_prof_id is not null and _bloq_prof in (_prof_codigo, _prof_legado, _prof_id::text)) then
      begin
        _bloq_ini := (_bloqueio->>'inicio')::timestamptz;
        _bloq_fim := (_bloqueio->>'fim')::timestamptz;
      exception when others then
        _bloq_ini := null;
        _bloq_fim := null;
      end;
      if _bloq_ini is not null
         and _bloq_fim is not null
         and _bloq_fim > _bloq_ini
         and tstzrange(_inicio, _fim, '[)') && tstzrange(_bloq_ini, _bloq_fim, '[)') then
        return case
          when _bloq_prof is null then 'Horário bloqueado pelo estabelecimento.'
          else 'Horário bloqueado para este profissional.'
        end;
      end if;
    end if;
  end loop;

  if _prof_id is null then
    return null;
  end if;

  select * into _prof from public.profissionais where id = _prof_id limit 1;
  if not found or not _prof.ativo or _prof.excluido_em is not null then
    return 'Profissional indisponível para novos agendamentos.';
  end if;

  _horarios := coalesce(_prof.horarios, '{}'::jsonb);

  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(_horarios->'dias_bloqueados', '[]'::jsonb)) as dt(val)
    where dt.val in (to_char(_data_ini, 'YYYY-MM-DD'), to_char(_data_expediente, 'YYYY-MM-DD'))
  ) then
    return 'Profissional indisponível nesta data (folga ou férias).';
  end if;

  for _pausa in select value from jsonb_array_elements(coalesce(_horarios->'pausas', '[]'::jsonb))
  loop
    if (_pausa->>'inicio') ~ '^(?:[01]\d|2[0-3]):[0-5]\d$' and (_pausa->>'fim') ~ '^(?:[01]\d|2[0-3]):[0-5]\d$' then
      _p_ini := ((_data_ini::text || ' ' || (_pausa->>'inicio') || ':00')::timestamp at time zone 'America/Sao_Paulo');
      _p_fim := ((_data_ini::text || ' ' || (_pausa->>'fim') || ':00')::timestamp at time zone 'America/Sao_Paulo');
      if _p_fim > _p_ini and tstzrange(_inicio, _fim, '[)') && tstzrange(_p_ini, _p_fim, '[)') then
        return 'Horário coincide com a pausa da profissional.';
      end if;
    end if;
  end loop;

  if coalesce((_horarios->>'usar_horario_salao')::boolean, true) = false then
    _dow := extract(dow from _data_expediente)::integer;
    _idx_seg_dom := case when _dow = 0 then 6 else _dow - 1 end;
    _dia_cfg := (_horarios->'dias') -> _idx_seg_dom;

    if _dia_cfg is null or coalesce((_dia_cfg->>'aberto')::boolean, false) is not true then
      return 'Profissional não atende neste dia da semana.';
    end if;

    for _turno in select value from jsonb_array_elements(coalesce(_dia_cfg->'turnos', '[]'::jsonb))
    loop
      if (_turno->>'inicio') ~ '^(?:[01]\d|2[0-3]):[0-5]\d$' and (_turno->>'fim') ~ '^(?:[01]\d|2[0-3]):[0-5]\d$' then
        _t_ini := ((_data_expediente::text || ' ' || (_turno->>'inicio') || ':00')::timestamp at time zone 'America/Sao_Paulo');
        _t_fim := ((_data_expediente::text || ' ' || (_turno->>'fim') || ':00')::timestamp at time zone 'America/Sao_Paulo');
        if _t_fim > _t_ini and _inicio >= _t_ini and _fim <= _t_fim then
          _cabe_turno := true;
          exit;
        end if;
      end if;
    end loop;

    if not _cabe_turno then
      return 'Horário fora do turno de trabalho da profissional.';
    end if;
  end if;

  return null;
end;
$$;

-- Helper: calcula duração e preço autoritativos no banco considerando overrides da profissional
create or replace function public._agenda_resolver_servicos_prof(
  _site_id uuid,
  _servico_ids text[],
  _intervalo_entre integer,
  _prof_id uuid default null
)
returns table(snapshots jsonb, duracao_total integer, preco_total numeric)
language plpgsql
stable
set search_path = public
as $$
declare
  _id text;
  _row record;
  _vinc record;
  _snaps jsonb := '[]'::jsonb;
  _dur integer := 0;
  _preco numeric := 0;
  _qtd integer := 0;
  _dur_srv integer;
  _preco_srv numeric;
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

    _dur_srv := greatest(5, least(480, coalesce(_row.duracao_min, 30)));
    _preco_srv := _row.preco;

    if _prof_id is not null then
      select ps.duracao_min, ps.preco
        into _vinc
        from public.profissional_servicos ps
        where ps.profissional_id = _prof_id
          and ps.site_id = _site_id
          and ps.servico_id = _id
        limit 1;

      if not found then
        raise exception 'A profissional selecionada não realiza todos os serviços escolhidos.';
      end if;

      if _vinc.duracao_min is not null then
        _dur_srv := greatest(5, least(480, _vinc.duracao_min));
      end if;
      if _vinc.preco is not null then
        _preco_srv := greatest(0, _vinc.preco);
      end if;
    end if;

    _qtd := _qtd + 1;
    _intervalo_srv := greatest(0, least(30, coalesce(_row.intervalo_min, 0)));
    _dur := _dur + _dur_srv + _intervalo_srv;
    _preco := _preco + coalesce(_preco_srv, 0);
    _snaps := _snaps || jsonb_build_array(
      jsonb_build_object(
        'id', _row.codigo_item,
        'nome', _row.nome,
        'duracao_min', _dur_srv,
        'intervalo_min', _intervalo_srv,
        'preco', case when _preco_srv is null then null else round(_preco_srv, 2) end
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

create or replace function public._agenda_resolver_servicos(_site_id uuid, _servico_ids text[], _intervalo_entre integer)
returns table(snapshots jsonb, duracao_total integer, preco_total numeric)
language sql
stable
set search_path = public
as $$
  select * from public._agenda_resolver_servicos_prof(_site_id, _servico_ids, _intervalo_entre, null);
$$;

-- Helper: serializadores JSONB (admin x público estrito)
create or replace function public._agenda_serializar_profissional(_prof public.profissionais)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', _prof.id,
    'site_id', _prof.site_id,
    'codigo_publico', _prof.codigo_publico,
    'nome', _prof.nome,
    'especialidade', _prof.especialidade,
    'foto_path', _prof.foto_path,
    'foto_alt', _prof.foto_alt,
    'ativo', _prof.ativo,
    'ordem', _prof.ordem,
    'horarios', _prof.horarios,
    'comissao_percent', _prof.comissao_percent,
    'servicos', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'servico_id', ps.servico_id,
          'duracao_min', ps.duracao_min,
          'preco', ps.preco,
          'comissao_percent', ps.comissao_percent
        )
        order by ps.servico_id
      )
      from public.profissional_servicos ps
      where ps.profissional_id = _prof.id
    ), '[]'::jsonb),
    'excluido_em', _prof.excluido_em,
    'created_at', _prof.created_at,
    'updated_at', _prof.updated_at
  );
$$;

create or replace function public._agenda_serializar_agendamento_admin(_ag public.agendamentos)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', _ag.id,
    'site_id', _ag.site_id,
    'profissional_id', _ag.profissional_id,
    'profissional_nome', coalesce(
      nullif(_ag.profissional_nome, ''),
      (select p.nome from public.profissionais p where p.id = _ag.profissional_id limit 1)
    ),
    'nome_cliente', _ag.nome_cliente,
    'telefone', _ag.telefone,
    'servicos', _ag.servicos,
    'duracao_total_min', _ag.duracao_total_min,
    'preco_total', _ag.preco_total,
    'valor_servico', _ag.valor_servico,
    'comissao_percent', _ag.comissao_percent,
    'comissao_valor', _ag.comissao_valor,
    'comissao_paga', _ag.comissao_paga,
    'inicio', _ag.inicio,
    'fim', _ag.fim,
    'status', _ag.status,
    'observacao', _ag.observacao,
    'created_at', _ag.created_at
  );
$$;

create or replace function public._agenda_serializar_agendamento_publico(_ag public.agendamentos)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', _ag.id,
    'site_id', _ag.site_id,
    'profissional_id', (
      select p.codigo_publico from public.profissionais p where p.id = _ag.profissional_id limit 1
    ),
    'profissional_nome', coalesce(
      nullif(_ag.profissional_nome, ''),
      (select p.nome from public.profissionais p where p.id = _ag.profissional_id limit 1)
    ),
    'nome_cliente', _ag.nome_cliente,
    'telefone', _ag.telefone,
    'servicos', _ag.servicos,
    'duracao_total_min', _ag.duracao_total_min,
    'preco_total', _ag.preco_total,
    'inicio', _ag.inicio,
    'fim', _ag.fim,
    'status', _ag.status,
    'observacao', _ag.observacao,
    'created_at', _ag.created_at
  );
$$;

-- 6.3b) RPC pública: lista equipe pública segura (nunca expõe UUID interno nem comissão)
drop function if exists public.get_equipe_publica(text);
create or replace function public.get_equipe_publica(_slug text)
returns setof jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_strip_nulls(
    jsonb_build_object(
      'codigo', p.codigo_publico,
      'nome', p.nome,
      'especialidade', p.especialidade,
      'foto', nullif(p.foto_path, ''),
      'fotoAlt', case when nullif(p.foto_path, '') is not null then nullif(p.foto_alt, '') else null end,
      'ordem', p.ordem,
      'servicos_ids', coalesce((
        select jsonb_agg(ps.servico_id order by ps.servico_id)
        from public.profissional_servicos ps
        where ps.profissional_id = p.id
          and ps.site_id = p.site_id
      ), '[]'::jsonb),
      'servicos_override', (
        select jsonb_object_agg(
          ps.servico_id,
          jsonb_build_object('duracao_min', ps.duracao_min, 'preco', ps.preco)
        )
        from public.profissional_servicos ps
        where ps.profissional_id = p.id
          and ps.site_id = p.site_id
          and (ps.duracao_min is not null or ps.preco is not null)
      )
    )
  )
  from public.profissionais p
  join public.sites_gerados s on s.id = p.site_id
  join public.clientes c on c.id = s.cliente_id
  where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
    and s.publicado = true
    and c.status = 'ativo'
    and p.ativo = true
    and p.excluido_em is null
  order by p.ordem asc, p.created_at asc, p.id asc;
$$;

revoke all on function public.get_equipe_publica(text) from public;
grant execute on function public.get_equipe_publica(text) to anon, authenticated;

-- 6.4) RPC pública: retorna APENAS horários livres (interseção estabelecimento + equipe + overrides)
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
  _exp record;
  _hoje_sp date := (now() at time zone 'America/Sao_Paulo')::date;
  _abertura timestamptz;
  _fechamento timestamptz;
  _cursor timestamptz;
  _cand_fim timestamptz;
  _min_permitido timestamptz;
  _prof_req text := nullif(trim(coalesce(_profissional_id, '')), '');
  _prof_sel public.profissionais%rowtype;
  _tem_equipe boolean := false;
  _servicos_limpos text[];
  _qtd_servicos integer;
  _dur_sel integer;
  _cand record;
  _dur_min integer := null;
  _cand_ok_fim timestamptz;
begin
  if lower(coalesce(_prof_req, '')) = 'qualquer' then
    _prof_req := null;
  end if;

  _servicos_limpos := array(select distinct trim(x) from unnest(coalesce(_servico_ids, '{}'::text[])) as x where trim(x) <> '');
  _qtd_servicos := coalesce(array_length(_servicos_limpos, 1), 0);
  if _qtd_servicos = 0 then
    return;
  end if;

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
  if not coalesce(_exp.aberto, false) or _exp.abre !~ '^(?:[01]\d|2[0-3]):[0-5]\d$' or _exp.fecha !~ '^(?:[01]\d|2[0-3]):[0-5]\d$' then
    return;
  end if;

  _abertura := ((_data::text || ' ' || _exp.abre || ':00')::timestamp at time zone 'America/Sao_Paulo');
  _fechamento := ((_data::text || ' ' || _exp.fecha || ':00')::timestamp at time zone 'America/Sao_Paulo');
  if _fechamento <= _abertura then
    _fechamento := _fechamento + interval '1 day';
  end if;

  _min_permitido := now() + make_interval(mins => _antecedencia);

  select exists(select 1 from public.profissionais p where p.site_id = _site.id) into _tem_equipe;

  -- Caso 1: profissional específica selecionada por codigo_publico
  if _prof_req is not null then
    select * into _prof_sel
      from public.profissionais p
      where p.site_id = _site.id
        and (p.codigo_publico = _prof_req or p.codigo_legado = _prof_req)
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      return;
    end if;

    begin
      select duracao_total into _dur_sel
        from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, _prof_sel.id);
    exception when raise_exception then
      return;
    end;

    _cursor := _abertura;
    while _cursor + make_interval(mins => _dur_sel) <= _fechamento loop
      _cand_fim := _cursor + make_interval(mins => _dur_sel);
      if _cursor >= _min_permitido
        and public._agenda_profissional_atende_intervalo(_site.config, _prof_sel.id, _cursor, _cand_fim) is null
        and not exists (
          select 1
          from public.agendamentos a
          where a.site_id = _site.id
            and a.status <> 'cancelado'
            and a.profissional_id = _prof_sel.id
            and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_cursor, _cand_fim, '[)')
        )
      then
        hora := to_char(_cursor at time zone 'America/Sao_Paulo', 'HH24:MI');
        inicio := _cursor;
        fim := _cand_fim;
        return next;
      end if;
      _cursor := _cursor + make_interval(mins => _passo);
    end loop;
    return;
  end if;

  -- Caso 2: Qualquer profissional com equipe cadastrada
  if _tem_equipe then
    -- LATERAL obrigatório: _agenda_resolver_servicos_prof é set-returning e o
    -- Postgres proíbe função set-returning dentro de agregado (min(...)).
    select min(r.duracao_total)
      into _dur_min
      from public.profissionais p
      cross join lateral public._agenda_resolver_servicos_prof(
        _site.id, _servicos_limpos, _intervalo_entre, p.id
      ) as r
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_limpos)
        ) = _qtd_servicos;

    if _dur_min is null then
      return;
    end if;

    _cursor := _abertura;
    while _cursor + make_interval(mins => _dur_min) <= _fechamento loop
      if _cursor >= _min_permitido then
        _cand_ok_fim := null;
        for _cand in
          select
            p.id as prof_id,
            r.duracao_total as dur
          from public.profissionais p
          cross join lateral public._agenda_resolver_servicos_prof(
            _site.id, _servicos_limpos, _intervalo_entre, p.id
          ) as r
          where p.site_id = _site.id
            and p.ativo = true
            and p.excluido_em is null
            and (
              select count(distinct ps.servico_id)
              from public.profissional_servicos ps
              join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
              where ps.profissional_id = p.id
                and ps.site_id = _site.id
                and ps.servico_id = any(_servicos_limpos)
            ) = _qtd_servicos
          order by p.ordem asc, p.created_at asc, p.id asc
        loop
          _cand_fim := _cursor + make_interval(mins => _cand.dur);
          if public._agenda_profissional_atende_intervalo(_site.config, _cand.prof_id, _cursor, _cand_fim) is null
            and not exists (
              select 1
              from public.agendamentos a
              where a.site_id = _site.id
                and a.status <> 'cancelado'
                and a.profissional_id = _cand.prof_id
                and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_cursor, _cand_fim, '[)')
            )
          then
            _cand_ok_fim := _cand_fim;
            exit;
          end if;
        end loop;

        if _cand_ok_fim is not null then
          hora := to_char(_cursor at time zone 'America/Sao_Paulo', 'HH24:MI');
          inicio := _cursor;
          fim := _cand_ok_fim;
          return next;
        end if;
      end if;
      _cursor := _cursor + make_interval(mins => _passo);
    end loop;
    return;
  end if;

  -- Caso 3: site sem equipe configurada (regra global do estabelecimento)
  select duracao_total into _dur_sel
    from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, null);

  _cursor := _abertura;
  while _cursor + make_interval(mins => _dur_sel) <= _fechamento loop
    _cand_fim := _cursor + make_interval(mins => _dur_sel);
    if _cursor >= _min_permitido
      and public._agenda_profissional_atende_intervalo(_site.config, null, _cursor, _cand_fim) is null
      and not exists (
        select 1
        from public.agendamentos a
        where a.site_id = _site.id
          and a.status <> 'cancelado'
          and a.profissional_id is null
          and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_cursor, _cand_fim, '[)')
      )
    then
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

-- 6.5) RPC pública: cria agendamento com duração calculada no banco, equipe, trava GIST e anti-abuso
drop function if exists public.criar_agendamento_publico(text, text[], timestamptz, text, text, text, text);
create or replace function public.criar_agendamento_publico(
  _slug text,
  _servico_ids text[],
  _inicio timestamptz,
  _nome text,
  _telefone text,
  _profissional_id text default null,
  _observacao text default ''
)
returns table(agendamento jsonb, codigo_cancelamento text, profissional_codigo text)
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
  _nome_limpo text := left(trim(coalesce(_nome, '')), 80);
  _tel_digitos text := regexp_replace(coalesce(_telefone, ''), '\D', '', 'g');
  _obs_limpo text := left(trim(coalesce(_observacao, '')), 200);
  _codigo text;
  _hash text;
  _prof_req text := nullif(trim(coalesce(_profissional_id, '')), '');
  _prof_row public.profissionais%rowtype;
  _prof_final_id uuid := null;
  _prof_nome text := null;
  _prof_cod_pub text := null;
  _tem_equipe boolean := false;
  _servicos_limpos text[];
  _qtd_servicos integer;
  _futuros integer;
  _criado public.agendamentos%rowtype;
  _erro_escala text;
  _primeiro_erro_escala text := null;
  _cand record;
  _cand_fim timestamptz;
  _achou_livre boolean := false;
begin
  if lower(coalesce(_prof_req, '')) = 'qualquer' then
    _prof_req := null;
  end if;

  if _nome_limpo = '' then
    raise exception 'Informe seu nome para confirmar o agendamento.';
  end if;

  if _tel_digitos ~ '^55\d{10,11}$' then
    _tel_digitos := substr(_tel_digitos, 3);
  end if;
  if char_length(_tel_digitos) not in (10, 11) then
    raise exception 'Informe um WhatsApp válido com DDD (10 ou 11 dígitos).';
  end if;

  _servicos_limpos := array(select distinct trim(x) from unnest(coalesce(_servico_ids, '{}'::text[])) as x where trim(x) <> '');
  _qtd_servicos := coalesce(array_length(_servicos_limpos, 1), 0);
  if _qtd_servicos = 0 then
    raise exception 'Selecione pelo menos um serviço.';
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

  perform pg_advisory_xact_lock(hashtext('ag:' || _site.id::text));

  _antecedencia := greatest(0, least(1440, coalesce(nullif(_agenda->>'antecedencia_min', '')::integer, 60)));
  _limite_dias := greatest(1, least(90, coalesce(nullif(_agenda->>'limite_dias', '')::integer, 30)));
  _intervalo_entre := greatest(0, least(30, coalesce(nullif(_agenda->>'intervalo_entre_min', '')::integer, 0)));

  _data_sp := (_inicio at time zone 'America/Sao_Paulo')::date;
  if _data_sp < _hoje_sp or (_data_sp - _hoje_sp) > _limite_dias then
    raise exception 'Agendamentos disponíveis apenas para os próximos % dia(s).', _limite_dias;
  end if;

  if _inicio < now() + make_interval(mins => _antecedencia) then
    raise exception 'Este horário exige antecedência mínima de % minuto(s).', _antecedencia;
  end if;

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

  select exists(select 1 from public.profissionais p where p.site_id = _site.id) into _tem_equipe;

  if _prof_req is not null then
    select * into _prof_row
      from public.profissionais p
      where p.site_id = _site.id
        and (p.codigo_publico = _prof_req or p.codigo_legado = _prof_req)
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      raise exception 'Profissional selecionada não está disponível neste site.';
    end if;

    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, _prof_row.id);
    _fim := _inicio + make_interval(mins => _srv.duracao_total);

    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _prof_row.id, _inicio, _fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;

    _prof_final_id := _prof_row.id;
    _prof_nome := _prof_row.nome;
    _prof_cod_pub := _prof_row.codigo_publico;
  elsif _tem_equipe then
    if not exists (
      select 1 from public.profissionais p
      where p.site_id = _site.id and p.ativo = true and p.excluido_em is null
    ) then
      raise exception 'Nenhuma profissional ativa disponível no momento.';
    end if;

    if not exists (
      select 1
      from public.profissionais p
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_limpos)
        ) = _qtd_servicos
    ) then
      raise exception 'Nenhuma profissional realiza todos os serviços selecionados juntos.';
    end if;

    for _cand in
      select p.*
      from public.profissionais p
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_limpos)
        ) = _qtd_servicos
      order by p.ordem asc, p.created_at asc, p.id asc
    loop
      select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, _cand.id);
      _cand_fim := _inicio + make_interval(mins => _srv.duracao_total);
      _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _cand.id, _inicio, _cand_fim);

      if _erro_escala is not null then
        if _primeiro_erro_escala is null then
          _primeiro_erro_escala := _erro_escala;
        end if;
        continue;
      end if;

      if not exists (
        select 1
        from public.agendamentos a
        where a.site_id = _site.id
          and a.status <> 'cancelado'
          and a.profissional_id = _cand.id
          and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_inicio, _cand_fim, '[)')
      ) then
        _prof_final_id := _cand.id;
        _prof_nome := _cand.nome;
        _prof_cod_pub := _cand.codigo_publico;
        _fim := _cand_fim;
        _achou_livre := true;
        exit;
      end if;
    end loop;

    if not _achou_livre then
      if _primeiro_erro_escala is not null then
        raise exception '%', _primeiro_erro_escala;
      end if;
      raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
    end if;
  else
    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, null);
    _fim := _inicio + make_interval(mins => _srv.duracao_total);
    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, null, _inicio, _fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;
  end if;

  _codigo := upper(left(replace(gen_random_uuid()::text, '-', ''), 20));
  _hash := encode(sha256(convert_to(_codigo, 'UTF8')), 'hex');

  perform set_config('app.internal_rpc', '1', true);

  begin
    insert into public.agendamentos (
      site_id, cliente_id, profissional_id, profissional_nome,
      nome_cliente, nome_contato, telefone, servicos,
      duracao_total_min, preco_total, valor_servico, comissao_percent, comissao_valor, comissao_paga,
      inicio, fim, data_hora, status, observacao, token_hash
    )
    values (
      _site.id, _site.cliente_id, _prof_final_id, _prof_nome,
      _nome_limpo, _nome_limpo, _tel_digitos, _srv.snapshots,
      _srv.duracao_total, _srv.preco_total, null, null, null, false,
      _inicio, _fim, _inicio, 'confirmado', _obs_limpo, _hash
    )
    returning * into _criado;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
  end;

  agendamento := public._agenda_serializar_agendamento_publico(_criado);
  codigo_cancelamento := _codigo;
  profissional_codigo := _prof_cod_pub;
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

  perform set_config('app.internal_rpc', '1', true);

  update public.agendamentos
     set status = 'cancelado',
         valor_servico = null,
         comissao_percent = null,
         comissao_valor = null,
         comissao_paga = false
   where site_id = _site_id
     and token_hash = _hash
     and status <> 'cancelado'
   returning * into _atualizado;

  if not found then
    raise exception 'Código inválido ou agendamento já cancelado.';
  end if;

  return public._agenda_serializar_agendamento_publico(_atualizado);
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
  _intervalo_entre integer;
  _hash text := encode(sha256(convert_to(upper(trim(coalesce(_codigo, ''))), 'UTF8')), 'hex');
  _atual public.agendamentos%rowtype;
  _novo_fim timestamptz;
  _data_sp date;
  _hoje_sp date := (now() at time zone 'America/Sao_Paulo')::date;
  _prof_req text := nullif(trim(coalesce(_profissional_id, '')), '');
  _eh_qualquer boolean := lower(trim(coalesce(_profissional_id, ''))) = 'qualquer';
  _prof_row public.profissionais%rowtype;
  _prof_final_id uuid := null;
  _prof_nome text := null;
  _tem_equipe boolean := false;
  _servicos_ids text[];
  _qtd_servicos integer;
  _srv record;
  _snapshots jsonb;
  _duracao integer;
  _preco numeric;
  _erro_escala text;
  _cand record;
  _cand_fim timestamptz;
  _achou boolean := false;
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

  perform pg_advisory_xact_lock(hashtext('ag:' || _site.id::text));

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
  _intervalo_entre := greatest(0, least(30, coalesce(nullif(_agenda->>'intervalo_entre_min', '')::integer, 0)));

  _data_sp := (_novo_inicio at time zone 'America/Sao_Paulo')::date;
  if _data_sp < _hoje_sp or (_data_sp - _hoje_sp) > _limite_dias then
    raise exception 'Agendamentos disponíveis apenas para os próximos % dia(s).', _limite_dias;
  end if;

  if _novo_inicio < now() + make_interval(mins => _antecedencia) then
    raise exception 'Este horário exige antecedência mínima de % minuto(s).', _antecedencia;
  end if;

  select array_agg(distinct s->>'id')
    into _servicos_ids
    from jsonb_array_elements(coalesce(_atual.servicos, '[]'::jsonb)) as s;
  _qtd_servicos := coalesce(array_length(_servicos_ids, 1), 0);

  select exists(select 1 from public.profissionais p where p.site_id = _site.id) into _tem_equipe;

  if _eh_qualquer then
    _prof_req := null;
  end if;

  if _prof_req is not null then
    select * into _prof_row
      from public.profissionais p
      where p.site_id = _site.id
        and (p.codigo_publico = _prof_req or p.codigo_legado = _prof_req)
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      raise exception 'Profissional indisponível para remarcação.';
    end if;

    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_ids, _intervalo_entre, _prof_row.id);
    _snapshots := _srv.snapshots;
    _duracao := _srv.duracao_total;
    _preco := _srv.preco_total;
    _novo_fim := _novo_inicio + make_interval(mins => _duracao);

    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _prof_row.id, _novo_inicio, _novo_fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;

    _prof_final_id := _prof_row.id;
    _prof_nome := _prof_row.nome;
  elsif _tem_equipe and _eh_qualquer then
    for _cand in
      select p.*
      from public.profissionais p
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_ids)
        ) = _qtd_servicos
      order by p.ordem asc, p.created_at asc, p.id asc
    loop
      select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_ids, _intervalo_entre, _cand.id);
      _cand_fim := _novo_inicio + make_interval(mins => _srv.duracao_total);
      if public._agenda_profissional_atende_intervalo(_site.config, _cand.id, _novo_inicio, _cand_fim) is null
        and not exists (
          select 1
          from public.agendamentos a
          where a.site_id = _site.id
            and a.id <> _atual.id
            and a.status <> 'cancelado'
            and a.profissional_id = _cand.id
            and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_novo_inicio, _cand_fim, '[)')
        )
      then
        _prof_final_id := _cand.id;
        _prof_nome := _cand.nome;
        _snapshots := _srv.snapshots;
        _duracao := _srv.duracao_total;
        _preco := _srv.preco_total;
        _novo_fim := _cand_fim;
        _achou := true;
        exit;
      end if;
    end loop;

    if not _achou then
      raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
    end if;
  elsif _atual.profissional_id is not null then
    select * into _prof_row
      from public.profissionais p
      where p.id = _atual.profissional_id
        and p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      raise exception 'Profissional indisponível para remarcação.';
    end if;

    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_ids, _intervalo_entre, _prof_row.id);
    _snapshots := _srv.snapshots;
    _duracao := _srv.duracao_total;
    _preco := _srv.preco_total;
    _novo_fim := _novo_inicio + make_interval(mins => _duracao);

    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _prof_row.id, _novo_inicio, _novo_fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;

    _prof_final_id := _prof_row.id;
    _prof_nome := _prof_row.nome;
  else
    _prof_final_id := null;
    _prof_nome := null;
    _snapshots := _atual.servicos;
    _duracao := _atual.duracao_total_min;
    _preco := _atual.preco_total;
    _novo_fim := _novo_inicio + make_interval(mins => _duracao);
    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, null, _novo_inicio, _novo_fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;
  end if;

  perform set_config('app.internal_rpc', '1', true);

  begin
    update public.agendamentos
       set inicio = _novo_inicio,
           fim = _novo_fim,
           data_hora = _novo_inicio,
           profissional_id = _prof_final_id,
           profissional_nome = _prof_nome,
           servicos = _snapshots,
           duracao_total_min = _duracao,
           preco_total = _preco,
           status = 'confirmado',
           valor_servico = null,
           comissao_percent = null,
           comissao_valor = null,
           comissao_paga = false
     where id = _atual.id
     returning * into _atualizado;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
  end;

  return public._agenda_serializar_agendamento_publico(_atualizado);
end;
$$;

revoke all on function public.remarcar_agendamento_publico(text, text, timestamptz, text) from public;
grant execute on function public.remarcar_agendamento_publico(text, text, timestamptz, text) to anon, authenticated;

-- 6.7) RPCs ADMINISTRATIVAS DE EQUIPE, AGENDA E COMISSÕES (exclusivas para papel 'admin')
create or replace function public.admin_listar_profissionais(
  _site_id uuid,
  _incluir_excluidos boolean default false
)
returns setof jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  return query
  select public._agenda_serializar_profissional(p)
    from public.profissionais p
    where p.site_id = _site_id
      and (coalesce(_incluir_excluidos, false) = true or p.excluido_em is null)
    order by p.ordem asc, p.nome asc, p.created_at asc;
end;
$$;

revoke all on function public.admin_listar_profissionais(uuid, boolean) from public;
grant execute on function public.admin_listar_profissionais(uuid, boolean) to authenticated;

create or replace function public.admin_salvar_profissional(
  _id uuid,
  _site_id uuid,
  _nome text,
  _especialidade text,
  _foto_path text,
  _foto_alt text,
  _ativo boolean,
  _ordem integer,
  _horarios jsonb,
  _comissao_percent numeric,
  _servicos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _nome_limpo text := left(trim(coalesce(_nome, '')), 80);
  _esp_limpa text := left(trim(coalesce(_especialidade, '')), 60);
  _foto_limpa text := trim(coalesce(_foto_path, ''));
  _alt_limpo text := left(trim(coalesce(_foto_alt, '')), 140);
  _com_pct numeric(5,2) := round(coalesce(_comissao_percent, 0)::numeric, 2);
  _horarios_ok jsonb;
  _prof_atual public.profissionais%rowtype;
  _dia jsonb;
  _t jsonb;
  _pausa jsonb;
  _t1_ini integer;
  _t1_fim integer;
  _t2_ini integer;
  _t2_fim integer;
  _turno_count integer;
  _usar_salao boolean;
  _srv jsonb;
  _srv_id text;
  _srv_dur integer;
  _srv_preco numeric(10,2);
  _srv_com numeric(5,2);
  _prof_id uuid;
  _cod_pub text;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  if not exists (select 1 from public.sites_gerados s where s.id = _site_id) then
    raise exception 'Site não encontrado.';
  end if;

  if _nome_limpo = '' then
    raise exception 'Informe o nome da profissional.';
  end if;

  if _foto_limpa <> '' then
    if char_length(_foto_limpa) > 420000
      or not (
        _foto_limpa ~* '^https://'
        or _foto_limpa ~ '^/assets/'
        or _foto_limpa ~* '^data:image/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$'
        or _foto_limpa ~ '^[0-9a-fA-F-]{36}/[a-zA-Z0-9_-]{6,64}\.(webp|jpg|jpeg|png)$'
      )
    then
      raise exception 'Formato ou caminho de imagem inválido.';
    end if;
    if _alt_limpo = '' then
      raise exception 'Informe o texto alternativo (alt) da foto da profissional.';
    end if;
  else
    _alt_limpo := '';
  end if;

  if coalesce(_comissao_percent, 0) < 0 or coalesce(_comissao_percent, 0) > 100
    or _com_pct <> coalesce(_comissao_percent, 0)::numeric
  then
    raise exception 'A comissão deve estar entre 0%% e 100%% com no máximo 2 casas decimais.';
  end if;

  if _horarios is null or jsonb_typeof(_horarios) <> 'object' then
    raise exception 'Configuração de horários inválida.';
  end if;

  if jsonb_typeof(_horarios->'dias') <> 'array' or jsonb_array_length(_horarios->'dias') <> 7 then
    raise exception 'Informe os 7 dias da semana.';
  end if;

  _usar_salao := coalesce((_horarios->>'usar_horario_salao')::boolean, true);

  for _dia in select value from jsonb_array_elements(_horarios->'dias')
  loop
    _turno_count := coalesce(jsonb_array_length(coalesce(_dia->'turnos', '[]'::jsonb)), 0);
    if _turno_count > 2 then
      raise exception 'Máximo de 2 turnos por dia.';
    end if;
    if not _usar_salao and coalesce((_dia->>'aberto')::boolean, false) and _turno_count = 0 then
      raise exception 'Todo dia aberto no horário próprio precisa ter pelo menos 1 turno válido.';
    end if;

    _t1_ini := null;
    _t1_fim := null;
    _t2_ini := null;
    _t2_fim := null;

    for _t in select value from jsonb_array_elements(coalesce(_dia->'turnos', '[]'::jsonb))
    loop
      if _t1_ini is null then
        _t1_ini := public._agenda_hhmm_para_min(_t->>'inicio');
        _t1_fim := public._agenda_hhmm_para_min(_t->>'fim');
        if _t1_ini is null or _t1_fim is null or _t1_fim <= _t1_ini then
          raise exception 'A hora final do turno deve ser maior que a hora inicial.';
        end if;
      else
        _t2_ini := public._agenda_hhmm_para_min(_t->>'inicio');
        _t2_fim := public._agenda_hhmm_para_min(_t->>'fim');
        if _t2_ini is null or _t2_fim is null or _t2_fim <= _t2_ini then
          raise exception 'A hora final do turno deve ser maior que a hora inicial.';
        end if;
        if _t1_ini < _t2_fim and _t2_ini < _t1_fim then
          raise exception 'Os dois turnos do mesmo dia não podem se sobrepor.';
        end if;
      end if;
    end loop;
  end loop;

  for _pausa in select value from jsonb_array_elements(coalesce(_horarios->'pausas', '[]'::jsonb))
  loop
    _t1_ini := public._agenda_hhmm_para_min(_pausa->>'inicio');
    _t1_fim := public._agenda_hhmm_para_min(_pausa->>'fim');
    if _t1_ini is null or _t1_fim is null or _t1_fim <= _t1_ini then
      raise exception 'O fim da pausa deve ser maior que o início.';
    end if;
  end loop;

  _horarios_ok := jsonb_build_object(
    'usar_horario_salao', _usar_salao,
    'dias', _horarios->'dias',
    'pausas', coalesce(_horarios->'pausas', '[]'::jsonb),
    'dias_bloqueados', coalesce(_horarios->'dias_bloqueados', '[]'::jsonb)
  );

  if _id is not null then
    select * into _prof_atual
      from public.profissionais p
      where p.id = _id
      limit 1;
    if not found or _prof_atual.site_id <> _site_id then
      raise exception 'Profissional não encontrada ou pertence a outro site.';
    end if;
    if _prof_atual.excluido_em is not null then
      raise exception 'Profissional já excluída.';
    end if;

    update public.profissionais
       set nome = _nome_limpo,
           especialidade = _esp_limpa,
           foto_path = _foto_limpa,
           foto_alt = _alt_limpo,
           ativo = coalesce(_ativo, true),
           ordem = greatest(0, least(1000, coalesce(_ordem, _prof_atual.ordem))),
           horarios = _horarios_ok,
           comissao_percent = _com_pct
     where id = _id and site_id = _site_id
     returning id into _prof_id;
  else
    _cod_pub := 'eq-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    insert into public.profissionais (
      site_id, codigo_publico, nome, especialidade, foto_path, foto_alt,
      ativo, ordem, horarios, comissao_percent
    )
    values (
      _site_id,
      _cod_pub,
      _nome_limpo,
      _esp_limpa,
      _foto_limpa,
      _alt_limpo,
      coalesce(_ativo, true),
      greatest(0, least(1000, coalesce(_ordem, 0))),
      _horarios_ok,
      _com_pct
    )
    returning id into _prof_id;
  end if;

  delete from public.profissional_servicos
   where profissional_id = _prof_id
     and site_id = _site_id;

  if _servicos is not null and jsonb_typeof(_servicos) = 'array' then
    for _srv in select value from jsonb_array_elements(_servicos)
    loop
      _srv_id := nullif(trim(coalesce(_srv->>'servico_id', '')), '');
      if _srv_id is null then
        continue;
      end if;

      if not exists (
        select 1 from public.servicos_site ss
        where ss.site_id = _site_id and ss.codigo_item = _srv_id
      ) then
        raise exception 'Um ou mais serviços vinculados não pertencem a este site.';
      end if;

      _srv_dur := case
        when (_srv->>'duracao_min') is null or (_srv->>'duracao_min') in ('', 'null') then null
        else (_srv->>'duracao_min')::integer
      end;
      if _srv_dur is not null and (_srv_dur < 5 or _srv_dur > 480) then
        raise exception 'Duração personalizada deve estar entre 5 e 480 minutos.';
      end if;

      _srv_preco := case
        when (_srv->>'preco') is null or (_srv->>'preco') in ('', 'null') then null
        else round((_srv->>'preco')::numeric, 2)
      end;
      if _srv_preco is not null and _srv_preco < 0 then
        raise exception 'Preço personalizado inválido.';
      end if;

      _srv_com := case
        when (_srv->>'comissao_percent') is null or (_srv->>'comissao_percent') in ('', 'null') then null
        else round((_srv->>'comissao_percent')::numeric, 2)
      end;
      if _srv_com is not null and (_srv_com < 0 or _srv_com > 100) then
        raise exception 'Comissão personalizada deve estar entre 0%% e 100%%.';
      end if;

      insert into public.profissional_servicos (
        profissional_id, site_id, servico_id, duracao_min, preco, comissao_percent
      )
      values (
        _prof_id, _site_id, _srv_id, _srv_dur, _srv_preco, _srv_com
      )
      on conflict (profissional_id, servico_id) do update
        set duracao_min = excluded.duracao_min,
            preco = excluded.preco,
            comissao_percent = excluded.comissao_percent;
    end loop;
  end if;

  select * into _prof_atual from public.profissionais where id = _prof_id;
  return public._agenda_serializar_profissional(_prof_atual);
end;
$$;

revoke all on function public.admin_salvar_profissional(uuid, uuid, text, text, text, text, boolean, integer, jsonb, numeric, jsonb) from public;
grant execute on function public.admin_salvar_profissional(uuid, uuid, text, text, text, text, boolean, integer, jsonb, numeric, jsonb) to authenticated;

create or replace function public.admin_reordenar_profissionais(
  _site_id uuid,
  _ids_ordenados uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  update public.profissionais p
     set ordem = (u.pos - 1)::integer
    from unnest(coalesce(_ids_ordenados, '{}'::uuid[])) with ordinality as u(pid, pos)
   where p.id = u.pid
     and p.site_id = _site_id
     and p.excluido_em is null;
end;
$$;

revoke all on function public.admin_reordenar_profissionais(uuid, uuid[]) from public;
grant execute on function public.admin_reordenar_profissionais(uuid, uuid[]) to authenticated;

create or replace function public.admin_excluir_profissional(
  _id uuid,
  _site_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _atual public.profissionais%rowtype;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  select * into _atual from public.profissionais where id = _id limit 1;
  if not found or _atual.site_id <> _site_id then
    raise exception 'Profissional não encontrada ou pertence a outro site.';
  end if;

  if _atual.excluido_em is not null then
    return public._agenda_serializar_profissional(_atual);
  end if;

  update public.profissionais
     set ativo = false,
         excluido_em = now()
   where id = _id
     and site_id = _site_id
   returning * into _atual;

  return public._agenda_serializar_profissional(_atual);
end;
$$;

revoke all on function public.admin_excluir_profissional(uuid, uuid) from public;
grant execute on function public.admin_excluir_profissional(uuid, uuid) to authenticated;

create or replace function public.admin_listar_agendamentos(_site_id uuid)
returns setof jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  return query
  select public._agenda_serializar_agendamento_admin(a)
    from public.agendamentos a
    where a.site_id = _site_id
    order by a.inicio asc;
end;
$$;

revoke all on function public.admin_listar_agendamentos(uuid) from public;
grant execute on function public.admin_listar_agendamentos(uuid) to authenticated;

create or replace function public.admin_criar_agendamento(
  _site_id uuid,
  _servico_ids text[],
  _inicio timestamptz,
  _nome text,
  _telefone text,
  _profissional_id text default null,
  _observacao text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _site record;
  _agenda jsonb;
  _intervalo_entre integer;
  _nome_limpo text := left(trim(coalesce(_nome, '')), 80);
  _tel_digitos text := regexp_replace(coalesce(_telefone, ''), '\D', '', 'g');
  _obs_limpo text := left(trim(coalesce(_observacao, '')), 200);
  _prof_req text := nullif(trim(coalesce(_profissional_id, '')), '');
  _prof_row public.profissionais%rowtype;
  _prof_final_id uuid := null;
  _prof_nome text := null;
  _tem_equipe boolean := false;
  _servicos_limpos text[];
  _qtd_servicos integer;
  _srv record;
  _fim timestamptz;
  _erro_escala text;
  _cand record;
  _cand_fim timestamptz;
  _achou boolean := false;
  _codigo text;
  _hash text;
  _criado public.agendamentos%rowtype;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  if lower(coalesce(_prof_req, '')) = 'qualquer' then
    _prof_req := null;
  end if;

  if _nome_limpo = '' then
    raise exception 'Informe o nome do cliente.';
  end if;

  if _tel_digitos ~ '^55\d{10,11}$' then
    _tel_digitos := substr(_tel_digitos, 3);
  end if;
  if char_length(_tel_digitos) not in (10, 11) then
    raise exception 'Informe um WhatsApp válido com DDD (10 ou 11 dígitos).';
  end if;

  _servicos_limpos := array(select distinct trim(x) from unnest(coalesce(_servico_ids, '{}'::text[])) as x where trim(x) <> '');
  _qtd_servicos := coalesce(array_length(_servicos_limpos, 1), 0);
  if _qtd_servicos = 0 then
    raise exception 'Selecione pelo menos um serviço.';
  end if;

  select s.id, s.cliente_id, s.config
    into _site
    from public.sites_gerados s
    where s.id = _site_id
    limit 1;

  if not found then
    raise exception 'Site não encontrado.';
  end if;

  perform pg_advisory_xact_lock(hashtext('ag:' || _site.id::text));

  _agenda := coalesce(_site.config->'agenda', '{}'::jsonb);
  _intervalo_entre := greatest(0, least(30, coalesce(nullif(_agenda->>'intervalo_entre_min', '')::integer, 0)));

  select exists(select 1 from public.profissionais p where p.site_id = _site.id) into _tem_equipe;

  if _prof_req is not null then
    select * into _prof_row
      from public.profissionais p
      where p.site_id = _site.id
        and (p.id::text = _prof_req or p.codigo_publico = _prof_req or p.codigo_legado = _prof_req)
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      raise exception 'Profissional indisponível ou pertencente a outro site.';
    end if;

    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, _prof_row.id);
    _fim := _inicio + make_interval(mins => _srv.duracao_total);
    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _prof_row.id, _inicio, _fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;

    _prof_final_id := _prof_row.id;
    _prof_nome := _prof_row.nome;
  elsif _tem_equipe then
    if not exists (
      select 1
      from public.profissionais p
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_limpos)
        ) = _qtd_servicos
    ) then
      raise exception 'Nenhuma profissional ativa realiza todos os serviços selecionados.';
    end if;

    for _cand in
      select p.*
      from public.profissionais p
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_limpos)
        ) = _qtd_servicos
      order by p.ordem asc, p.created_at asc, p.id asc
    loop
      select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, _cand.id);
      _cand_fim := _inicio + make_interval(mins => _srv.duracao_total);
      if public._agenda_profissional_atende_intervalo(_site.config, _cand.id, _inicio, _cand_fim) is null
        and not exists (
          select 1
          from public.agendamentos a
          where a.site_id = _site.id
            and a.status <> 'cancelado'
            and a.profissional_id = _cand.id
            and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_inicio, _cand_fim, '[)')
        )
      then
        _prof_final_id := _cand.id;
        _prof_nome := _cand.nome;
        _fim := _cand_fim;
        _achou := true;
        exit;
      end if;
    end loop;

    if not _achou then
      raise exception 'Nenhuma profissional disponível neste horário (verifique escala ou conflitos).';
    end if;
  else
    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, null);
    _fim := _inicio + make_interval(mins => _srv.duracao_total);
    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, null, _inicio, _fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;
  end if;

  _codigo := upper(left(replace(gen_random_uuid()::text, '-', ''), 20));
  _hash := encode(sha256(convert_to(_codigo, 'UTF8')), 'hex');

  perform set_config('app.internal_rpc', '1', true);

  begin
    insert into public.agendamentos (
      site_id, cliente_id, profissional_id, profissional_nome,
      nome_cliente, nome_contato, telefone, servicos,
      duracao_total_min, preco_total, valor_servico, comissao_percent, comissao_valor, comissao_paga,
      inicio, fim, data_hora, status, observacao, token_hash
    )
    values (
      _site.id, _site.cliente_id, _prof_final_id, _prof_nome,
      _nome_limpo, _nome_limpo, _tel_digitos, _srv.snapshots,
      _srv.duracao_total, _srv.preco_total, null, null, null, false,
      _inicio, _fim, _inicio, 'confirmado', _obs_limpo, _hash
    )
    returning * into _criado;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
  end;

  return public._agenda_serializar_agendamento_admin(_criado);
end;
$$;

revoke all on function public.admin_criar_agendamento(uuid, text[], timestamptz, text, text, text, text) from public;
grant execute on function public.admin_criar_agendamento(uuid, text[], timestamptz, text, text, text, text) to authenticated;

-- Núcleo compartilhado (admin e painel do dono): comissão/snapshot ao concluir
create or replace function public._agenda_alterar_status_interno(
  _agendamento_id uuid,
  _status text
)
returns public.agendamentos
language plpgsql
security definer
set search_path = public
as $$
declare
  _atual public.agendamentos%rowtype;
  _prof_base_pct numeric(5,2) := 0;
  _srv jsonb;
  _preco_item numeric(12,2);
  _pct_item numeric(5,2);
  _valor_total numeric(12,2) := 0;
  _comissao_total numeric(12,2) := 0;
  _pct_efetivo numeric(5,2) := 0;
  _atualizado public.agendamentos%rowtype;
begin
  if _status not in ('confirmado', 'cancelado', 'concluido', 'faltou') then
    raise exception 'Status inválido.';
  end if;

  select * into _atual from public.agendamentos where id = _agendamento_id limit 1;
  if not found then
    raise exception 'Agendamento não encontrado.';
  end if;

  perform set_config('app.internal_rpc', '1', true);

  if _status = 'concluido' then
    -- Idempotência: preserva snapshot histórico caso já tenha sido concluído anteriormente
    if _atual.status = 'concluido' and _atual.comissao_valor is not null then
      return _atual;
    end if;

    if _atual.profissional_id is not null then
      select coalesce(p.comissao_percent, 0)
        into _prof_base_pct
        from public.profissionais p
        where p.id = _atual.profissional_id
        limit 1;
      _prof_base_pct := coalesce(_prof_base_pct, 0);
    end if;

    for _srv in select value from jsonb_array_elements(coalesce(_atual.servicos, '[]'::jsonb))
    loop
      _preco_item := case
        when (_srv->>'preco') is null or (_srv->>'preco') in ('', 'null') then 0
        else greatest(0, round((_srv->>'preco')::numeric, 2))
      end;

      _pct_item := _prof_base_pct;
      if _atual.profissional_id is not null then
        select coalesce(ps.comissao_percent, _prof_base_pct)
          into _pct_item
          from public.profissional_servicos ps
          where ps.profissional_id = _atual.profissional_id
            and ps.servico_id = (_srv->>'id')
          limit 1;
        _pct_item := coalesce(_pct_item, _prof_base_pct);
      end if;
      _pct_item := greatest(0, least(100, _pct_item));

      _valor_total := _valor_total + _preco_item;
      _comissao_total := _comissao_total + round((_preco_item * _pct_item) / 100.0, 2);
    end loop;

    if _valor_total = 0 and coalesce(_atual.preco_total, 0) > 0 then
      _valor_total := round(_atual.preco_total::numeric, 2);
      _comissao_total := round((_valor_total * _prof_base_pct) / 100.0, 2);
    end if;

    _pct_efetivo := case
      when _valor_total > 0 then greatest(0, least(100, round((_comissao_total * 100.0) / _valor_total, 2)))
      else greatest(0, least(100, round(_prof_base_pct, 2)))
    end;

    update public.agendamentos
       set status = 'concluido',
           valor_servico = _valor_total,
           comissao_percent = _pct_efetivo,
           comissao_valor = _comissao_total,
           comissao_paga = false
     where id = _agendamento_id
     returning * into _atualizado;
  else
    update public.agendamentos
       set status = _status,
           valor_servico = null,
           comissao_percent = null,
           comissao_valor = null,
           comissao_paga = false
     where id = _agendamento_id
     returning * into _atualizado;
  end if;

  return _atualizado;
end;
$$;

revoke all on function public._agenda_alterar_status_interno(uuid, text) from public, anon, authenticated;

create or replace function public.admin_alterar_status_agendamento(
  _agendamento_id uuid,
  _status text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  return public._agenda_serializar_agendamento_admin(
    public._agenda_alterar_status_interno(_agendamento_id, _status)
  );
end;
$$;

revoke all on function public.admin_alterar_status_agendamento(uuid, text) from public;
grant execute on function public.admin_alterar_status_agendamento(uuid, text) to authenticated;

create or replace function public.admin_marcar_comissao_paga(
  _site_id uuid,
  _agendamento_ids uuid[],
  _paga boolean default true
)
returns setof jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  if _agendamento_ids is null or array_length(_agendamento_ids, 1) is null then
    return;
  end if;

  perform set_config('app.internal_rpc', '1', true);

  return query
  with updated as (
    update public.agendamentos a
       set comissao_paga = coalesce(_paga, true)
     where a.site_id = _site_id
       and a.id = any(_agendamento_ids)
       and a.status = 'concluido'
    returning a.*
  )
  select public._agenda_serializar_agendamento_admin(u) from updated u;
end;
$$;

revoke all on function public.admin_marcar_comissao_paga(uuid, uuid[], boolean) from public;
grant execute on function public.admin_marcar_comissao_paga(uuid, uuid[], boolean) to authenticated;

-- Núcleo compartilhado (admin e painel do dono): valida escala, profissional e conflito
create or replace function public._agenda_remarcar_interno(
  _agendamento_id uuid,
  _novo_inicio timestamptz,
  _profissional_id text default null,
  _alterar_profissional boolean default false
)
returns public.agendamentos
language plpgsql
security definer
set search_path = public
as $$
declare
  _atual public.agendamentos%rowtype;
  _site record;
  _agenda jsonb;
  _intervalo_entre integer;
  _prof_req text := nullif(trim(coalesce(_profissional_id, '')), '');
  _prof_row public.profissionais%rowtype;
  _prof_final_id uuid := null;
  _prof_nome text := null;
  _servicos_ids text[];
  _srv record;
  _snapshots jsonb;
  _duracao integer;
  _preco numeric;
  _novo_fim timestamptz;
  _erro_escala text;
  _atualizado public.agendamentos%rowtype;
begin
  select * into _atual from public.agendamentos where id = _agendamento_id limit 1;
  if not found then
    raise exception 'Agendamento não encontrado.';
  end if;

  select s.id, s.config into _site from public.sites_gerados s where s.id = _atual.site_id limit 1;
  if not found then
    raise exception 'Site não encontrado.';
  end if;

  perform pg_advisory_xact_lock(hashtext('ag:' || _site.id::text));

  _agenda := coalesce(_site.config->'agenda', '{}'::jsonb);
  _intervalo_entre := greatest(0, least(30, coalesce(nullif(_agenda->>'intervalo_entre_min', '')::integer, 0)));

  select array_agg(distinct s->>'id')
    into _servicos_ids
    from jsonb_array_elements(coalesce(_atual.servicos, '[]'::jsonb)) as s;

  if coalesce(_alterar_profissional, false) then
    if lower(coalesce(_prof_req, '')) = 'qualquer' or _prof_req is null then
      _prof_final_id := null;
      _prof_nome := null;
    else
      select * into _prof_row
        from public.profissionais p
        where p.site_id = _site.id
          and (p.id::text = _prof_req or p.codigo_publico = _prof_req or p.codigo_legado = _prof_req)
          and p.ativo = true
          and p.excluido_em is null
        limit 1;
      if not found then
        raise exception 'Profissional indisponível ou pertencente a outro site.';
      end if;
      _prof_final_id := _prof_row.id;
      _prof_nome := _prof_row.nome;
    end if;
  elsif _atual.profissional_id is not null then
    select * into _prof_row
      from public.profissionais p
      where p.id = _atual.profissional_id
        and p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
      limit 1;
    if not found then
      raise exception 'Profissional indisponível ou pertencente a outro site.';
    end if;
    _prof_final_id := _prof_row.id;
    _prof_nome := _prof_row.nome;
  end if;

  if _prof_final_id is not null then
    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_ids, _intervalo_entre, _prof_final_id);
    _snapshots := _srv.snapshots;
    _duracao := _srv.duracao_total;
    _preco := _srv.preco_total;
  else
    _snapshots := _atual.servicos;
    _duracao := _atual.duracao_total_min;
    _preco := _atual.preco_total;
  end if;

  _novo_fim := _novo_inicio + make_interval(mins => _duracao);
  _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _prof_final_id, _novo_inicio, _novo_fim);
  if _erro_escala is not null then
    raise exception '%', _erro_escala;
  end if;

  perform set_config('app.internal_rpc', '1', true);

  begin
    update public.agendamentos
       set inicio = _novo_inicio,
           fim = _novo_fim,
           data_hora = _novo_inicio,
           profissional_id = _prof_final_id,
           profissional_nome = _prof_nome,
           servicos = _snapshots,
           duracao_total_min = _duracao,
           preco_total = _preco,
           status = 'confirmado',
           valor_servico = null,
           comissao_percent = null,
           comissao_valor = null,
           comissao_paga = false
     where id = _atual.id
     returning * into _atualizado;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
  end;

  return _atualizado;
end;
$$;

revoke all on function public._agenda_remarcar_interno(uuid, timestamptz, text, boolean) from public, anon, authenticated;

create or replace function public.admin_remarcar_agendamento(
  _agendamento_id uuid,
  _novo_inicio timestamptz,
  _profissional_id text default null,
  _alterar_profissional boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  return public._agenda_serializar_agendamento_admin(
    public._agenda_remarcar_interno(
      _agendamento_id,
      _novo_inicio,
      _profissional_id,
      _alterar_profissional
    )
  );
end;
$$;

revoke all on function public.admin_remarcar_agendamento(uuid, timestamptz, text, boolean) from public;
grant execute on function public.admin_remarcar_agendamento(uuid, timestamptz, text, boolean) to authenticated;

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

-- Revoga SELECT direto em colunas financeiras/comissão/token_hash para proteção adicional
revoke select on table public.agendamentos from authenticated;
grant select (
  id, site_id, cliente_id, profissional_id, profissional_nome,
  nome_cliente, nome_contato, telefone, servicos,
  duracao_total_min, preco_total, inicio, fim, data_hora,
  status, observacao, created_at
) on table public.agendamentos to authenticated;
grant insert, update, delete on table public.agendamentos to authenticated;

grant select, insert, update, delete on table public.sites_gerados to authenticated;
grant select, insert, update, delete on table public.servicos_site to authenticated;
grant select, insert, update, delete on table public.profissionais_site to authenticated;

revoke select on table public.profissionais from authenticated;
grant select (
  id, site_id, codigo_publico, codigo_legado, nome, especialidade,
  foto_path, foto_alt, ativo, ordem, horarios, excluido_em, created_at, updated_at
) on table public.profissionais to authenticated;
grant insert, update, delete on table public.profissionais to authenticated;

revoke select on table public.profissional_servicos from authenticated;
grant select (profissional_id, site_id, servico_id, duracao_min, preco) on table public.profissional_servicos to authenticated;
grant insert, update, delete on table public.profissional_servicos to authenticated;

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
drop policy if exists "profissionais_select" on public.profissionais;
drop policy if exists "profissionais_write" on public.profissionais;
drop policy if exists "profissional_servicos_select" on public.profissional_servicos;
drop policy if exists "profissional_servicos_write" on public.profissional_servicos;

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

-- profissionais e profissional_servicos: apenas admin escreve; dono do site ativo lê colunas não-financeiras
create policy "profissionais_select"
  on public.profissionais
  for select
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or (
      excluido_em is null
      and exists (
        select 1
        from public.sites_gerados s
        join public.clientes c on c.id = s.cliente_id
        where s.id = profissionais.site_id
          and c.owner_id = (select auth.uid())
          and public.site_ativo(c.id)
      )
    )
  );

create policy "profissionais_write"
  on public.profissionais
  for all
  to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

create policy "profissional_servicos_select"
  on public.profissional_servicos
  for select
  to authenticated
  using (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.sites_gerados s
      join public.clientes c on c.id = s.cliente_id
      where s.id = profissional_servicos.site_id
        and c.owner_id = (select auth.uid())
        and public.site_ativo(c.id)
    )
  );

create policy "profissional_servicos_write"
  on public.profissional_servicos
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
-- 10) PAINEL DO DONO (senha por site + sessão opaca; acesso só via RPC)
-- =============================================================================
-- Modelo: o admin define a senha de cada site; o dono entra em /dono/:slug.
-- A senha fica somente como hash bcrypt. O token de sessão (12h) fica somente
-- como hash SHA-256. As tabelas abaixo não têm policy nem grant para
-- anon/authenticated: todo acesso passa pelas RPCs security definer, que
-- validam slug + token e retornam apenas dados daquele site.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.dono_acessos (
  site_id uuid primary key references public.sites_gerados(id) on delete cascade,
  senha_hash text not null,
  tentativas_falhas integer not null default 0,
  bloqueado_ate timestamptz,
  ultimo_login_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.dono_acessos add column if not exists tentativas_falhas integer not null default 0;
alter table public.dono_acessos add column if not exists bloqueado_ate timestamptz;
alter table public.dono_acessos add column if not exists ultimo_login_em timestamptz;
alter table public.dono_acessos add column if not exists created_at timestamptz not null default now();
alter table public.dono_acessos add column if not exists updated_at timestamptz not null default now();

alter table public.dono_acessos drop constraint if exists dono_acessos_senha_hash_check;
alter table public.dono_acessos
  add constraint dono_acessos_senha_hash_check
  check (char_length(senha_hash) between 50 and 100);

alter table public.dono_acessos drop constraint if exists dono_acessos_tentativas_check;
alter table public.dono_acessos
  add constraint dono_acessos_tentativas_check
  check (tentativas_falhas >= 0 and tentativas_falhas <= 100);

create table if not exists public.dono_sessoes (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites_gerados(id) on delete cascade,
  token_hash text not null unique,
  expira_em timestamptz not null,
  revogado_em timestamptz,
  ultimo_uso_em timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.dono_sessoes add column if not exists revogado_em timestamptz;
alter table public.dono_sessoes add column if not exists ultimo_uso_em timestamptz not null default now();
alter table public.dono_sessoes add column if not exists created_at timestamptz not null default now();

create index if not exists idx_dono_sessoes_site_expira
  on public.dono_sessoes (site_id, expira_em desc);

alter table public.dono_acessos enable row level security;
alter table public.dono_acessos force row level security;
alter table public.dono_sessoes enable row level security;
alter table public.dono_sessoes force row level security;

revoke all on table public.dono_acessos from public, anon, authenticated;
revoke all on table public.dono_sessoes from public, anon, authenticated;

-- Helper interno: hash do token opaco (nunca guardar o token puro)
create or replace function public._dono_hash_token(_token text)
returns text
language sql
immutable
security definer
set search_path = public, extensions
as $$
  select encode(digest(coalesce(_token, ''), 'sha256'), 'hex');
$$;

revoke all on function public._dono_hash_token(text) from public, anon, authenticated;

-- Helper interno: valida slug + token e devolve o site_id da sessão.
-- Cliente suspenso/pendente não entra, mesmo com token ainda válido.
create or replace function public._dono_validar_sessao(_slug text, _token text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site_id uuid;
  _sessao_id uuid;
  _ultimo_uso timestamptz;
begin
  if _token is null or _token !~ '^[0-9a-f]{64}$' then
    raise exception 'Sessão expirada. Entre novamente.';
  end if;

  select s.id, ds.id, ds.ultimo_uso_em
    into _site_id, _sessao_id, _ultimo_uso
    from public.sites_gerados s
    join public.clientes c on c.id = s.cliente_id
    join public.dono_sessoes ds on ds.site_id = s.id
   where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
     and c.status = 'ativo'
     and ds.token_hash = public._dono_hash_token(_token)
     and ds.revogado_em is null
     and ds.expira_em > now()
   limit 1;

  if _site_id is null then
    raise exception 'Sessão expirada. Entre novamente.';
  end if;

  if _ultimo_uso < now() - interval '5 minutes' then
    update public.dono_sessoes
       set ultimo_uso_em = now()
     where id = _sessao_id;
  end if;

  return _site_id;
end;
$$;

revoke all on function public._dono_validar_sessao(text, text) from public, anon, authenticated;

-- Serializador do dono: sem comissão, sem token, sem UUID de profissional
create or replace function public._dono_serializar_agendamento(_ag public.agendamentos)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', _ag.id,
    'profissional_codigo', (
      select p.codigo_publico from public.profissionais p where p.id = _ag.profissional_id limit 1
    ),
    'profissional_nome', coalesce(
      nullif(_ag.profissional_nome, ''),
      (select p.nome from public.profissionais p where p.id = _ag.profissional_id limit 1)
    ),
    'nome_cliente', _ag.nome_cliente,
    'telefone', _ag.telefone,
    'servicos', _ag.servicos,
    'duracao_total_min', _ag.duracao_total_min,
    'preco_total', _ag.preco_total,
    'valor_servico', _ag.valor_servico,
    'inicio', _ag.inicio,
    'fim', _ag.fim,
    'status', _ag.status,
    'observacao', _ag.observacao,
    'created_at', _ag.created_at
  );
$$;

revoke all on function public._dono_serializar_agendamento(public.agendamentos) from public, anon, authenticated;

-- Login do dono: senha por site, bloqueio após 5 erros (15 minutos)
create or replace function public.dono_login(_slug text, _senha text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site record;
  _token text;
  _expira timestamptz;
begin
  if _senha is null or char_length(_senha) = 0 or octet_length(_senha) > 72 then
    raise exception 'Senha incorreta ou acesso não liberado.';
  end if;

  select
    s.id as site_id,
    s.slug,
    s.publicado,
    s.config,
    c.status as cliente_status,
    da.senha_hash,
    da.tentativas_falhas,
    da.bloqueado_ate
    into _site
    from public.sites_gerados s
    join public.clientes c on c.id = s.cliente_id
    join public.dono_acessos da on da.site_id = s.id
   where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
   limit 1
   for update of da;

  if not found or _site.cliente_status <> 'ativo' then
    -- Custo parecido com o de uma senha errada, sem revelar o motivo
    perform crypt(_senha, '$2a$12$abcdefghijklmnopqrstuuabcdefghijklmnopqrstuvwxyzabcde');
    raise exception 'Senha incorreta ou acesso não liberado.';
  end if;

  if _site.bloqueado_ate is not null and _site.bloqueado_ate > now() then
    raise exception 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  end if;

  if _site.senha_hash <> crypt(_senha, _site.senha_hash) then
    if coalesce(_site.tentativas_falhas, 0) + 1 >= 5 then
      update public.dono_acessos
         set tentativas_falhas = 0,
             bloqueado_ate = now() + interval '15 minutes',
             updated_at = now()
       where site_id = _site.site_id;
      raise exception 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    end if;

    update public.dono_acessos
       set tentativas_falhas = coalesce(tentativas_falhas, 0) + 1,
           updated_at = now()
     where site_id = _site.site_id;
    raise exception 'Senha incorreta ou acesso não liberado.';
  end if;

  update public.dono_acessos
     set tentativas_falhas = 0,
         bloqueado_ate = null,
         ultimo_login_em = now(),
         updated_at = now()
   where site_id = _site.site_id;

  delete from public.dono_sessoes
   where site_id = _site.site_id
     and (expira_em <= now() or revogado_em is not null);

  _token := encode(gen_random_bytes(32), 'hex');
  _expira := now() + interval '12 hours';

  insert into public.dono_sessoes (site_id, token_hash, expira_em)
  values (_site.site_id, public._dono_hash_token(_token), _expira);

  return jsonb_build_object(
    'token', _token,
    'expira_em', _expira,
    'slug', _site.slug,
    'publicado', _site.publicado,
    'nome_negocio', coalesce(nullif(_site.config->>'nomeNegocio', ''), _site.slug),
    'logo', _site.config->'logo'
  );
end;
$$;

revoke all on function public.dono_login(text, text) from public;
grant execute on function public.dono_login(text, text) to anon, authenticated;

create or replace function public.dono_logout(_slug text, _token text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if _token is not null and _token ~ '^[0-9a-f]{64}$' then
    update public.dono_sessoes ds
       set revogado_em = now()
      from public.sites_gerados s
     where ds.site_id = s.id
       and s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
       and ds.token_hash = public._dono_hash_token(_token)
       and ds.revogado_em is null;
  end if;
  return true;
end;
$$;

revoke all on function public.dono_logout(text, text) from public;
grant execute on function public.dono_logout(text, text) to anon, authenticated;

-- Painel completo do dono: site, equipe, agenda, bloqueios e financeiro real
create or replace function public.dono_obter_painel(_slug text, _token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site_id uuid;
  _site record;
  _profissionais jsonb;
  _agendamentos jsonb;
  _financeiro jsonb;
  _hoje_ini timestamptz;
  _semana_ini timestamptz;
  _mes_ini timestamptz;
begin
  _site_id := public._dono_validar_sessao(_slug, _token);

  select s.slug, s.publicado, s.config
    into _site
    from public.sites_gerados s
   where s.id = _site_id
   limit 1;

  if not found then
    raise exception 'Sessão expirada. Entre novamente.';
  end if;

  _hoje_ini := date_trunc('day', now() at time zone 'America/Sao_Paulo')
    at time zone 'America/Sao_Paulo';
  _semana_ini := date_trunc('week', now() at time zone 'America/Sao_Paulo')
    at time zone 'America/Sao_Paulo';
  _mes_ini := date_trunc('month', now() at time zone 'America/Sao_Paulo')
    at time zone 'America/Sao_Paulo';

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'codigo', p.codigo_publico,
        'nome', p.nome,
        'especialidade', p.especialidade,
        'ativo', p.ativo
      )
      order by p.ordem asc, p.created_at asc
    ),
    '[]'::jsonb
  )
    into _profissionais
    from public.profissionais p
   where p.site_id = _site_id
     and p.excluido_em is null;

  select coalesce(jsonb_agg(x.item order by x.inicio asc), '[]'::jsonb)
    into _agendamentos
    from (
      select public._dono_serializar_agendamento(a) as item, a.inicio
        from (
          (
            select *
              from public.agendamentos
             where site_id = _site_id
               and inicio >= _hoje_ini - interval '7 days'
               and inicio < _hoje_ini
             order by inicio desc
             limit 100
          )
          union all
          (
            select *
              from public.agendamentos
             where site_id = _site_id
               and inicio >= _hoje_ini
               and inicio < now() + interval '90 days'
             order by inicio asc
             limit 400
          )
        ) a
    ) x;

  with periodos(chave, inicio, fim) as (
    values
      ('hoje', _hoje_ini, _hoje_ini + interval '1 day'),
      ('semana', _semana_ini, _semana_ini + interval '7 days'),
      ('mes', _mes_ini, _mes_ini + interval '1 month')
  ),
  agregados as (
    select
      p.chave,
      coalesce(sum(coalesce(a.valor_servico, a.preco_total, 0))
        filter (where a.status = 'concluido'), 0) as recebido,
      coalesce(sum(coalesce(a.preco_total, 0))
        filter (where a.status = 'confirmado'), 0) as previsto,
      count(*) filter (where a.status = 'concluido') as concluidos,
      count(*) filter (where a.status = 'confirmado') as confirmados
    from periodos p
    left join public.agendamentos a
      on a.site_id = _site_id
     and a.inicio >= p.inicio
     and a.inicio < p.fim
    group by p.chave
  )
  select jsonb_object_agg(
    chave,
    jsonb_build_object(
      'recebido', round(recebido, 2),
      'previsto', round(previsto, 2),
      'concluidos', concluidos,
      'confirmados', confirmados,
      'ticket_medio', case
        when concluidos > 0 then round(recebido / concluidos, 2)
        else 0
      end
    )
  )
    into _financeiro
    from agregados;

  return jsonb_build_object(
    'slug', _site.slug,
    'publicado', _site.publicado,
    'nome_negocio', coalesce(nullif(_site.config->>'nomeNegocio', ''), _site.slug),
    'logo', _site.config->'logo',
    'cor_principal', _site.config->>'corPrincipal',
    'cor_destaque', _site.config->>'corDestaque',
    'servicos', coalesce(_site.config->'servicos', '[]'::jsonb),
    'horarios', coalesce(_site.config->'horarios', '[]'::jsonb),
    'whatsapp', coalesce(_site.config->>'whatsapp', ''),
    'endereco', coalesce(_site.config->>'endereco', ''),
    'instagram', coalesce(_site.config->>'instagram', ''),
    'agenda_ativa', coalesce((_site.config->'agenda'->>'ativa')::boolean, false),
    'bloqueios', coalesce(_site.config->'agenda'->'bloqueios_intervalos', '[]'::jsonb),
    'profissionais', _profissionais,
    'agendamentos', _agendamentos,
    'financeiro', coalesce(_financeiro, '{}'::jsonb)
  );
end;
$$;

revoke all on function public.dono_obter_painel(text, text) from public;
grant execute on function public.dono_obter_painel(text, text) to anon, authenticated;

create or replace function public.dono_alterar_status(
  _slug text,
  _token text,
  _agendamento_id uuid,
  _status text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site_id uuid;
  _atualizado public.agendamentos%rowtype;
begin
  _site_id := public._dono_validar_sessao(_slug, _token);

  if _status not in ('confirmado', 'concluido', 'faltou', 'cancelado') then
    raise exception 'Status inválido.';
  end if;

  if not exists (
    select 1
      from public.agendamentos a
     where a.id = _agendamento_id
       and a.site_id = _site_id
  ) then
    raise exception 'Agendamento não encontrado.';
  end if;

  _atualizado := public._agenda_alterar_status_interno(_agendamento_id, _status);
  return public._dono_serializar_agendamento(_atualizado);
end;
$$;

revoke all on function public.dono_alterar_status(text, text, uuid, text) from public;
grant execute on function public.dono_alterar_status(text, text, uuid, text) to anon, authenticated;

create or replace function public.dono_remarcar(
  _slug text,
  _token text,
  _agendamento_id uuid,
  _novo_inicio timestamptz,
  _profissional_codigo text default null,
  _alterar_profissional boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site_id uuid;
  _atualizado public.agendamentos%rowtype;
begin
  _site_id := public._dono_validar_sessao(_slug, _token);

  if _novo_inicio is null or _novo_inicio < now() - interval '5 minutes' then
    raise exception 'Escolha um novo horário no futuro.';
  end if;

  if not exists (
    select 1
      from public.agendamentos a
     where a.id = _agendamento_id
       and a.site_id = _site_id
  ) then
    raise exception 'Agendamento não encontrado.';
  end if;

  _atualizado := public._agenda_remarcar_interno(
    _agendamento_id,
    _novo_inicio,
    _profissional_codigo,
    coalesce(_alterar_profissional, false)
  );
  return public._dono_serializar_agendamento(_atualizado);
end;
$$;

revoke all on function public.dono_remarcar(text, text, uuid, timestamptz, text, boolean) from public;
grant execute on function public.dono_remarcar(text, text, uuid, timestamptz, text, boolean) to anon, authenticated;

-- Bloquear folga/horário: grava no config do próprio site e a agenda pública
-- passa a respeitar o intervalo (ver _agenda_profissional_atende_intervalo).
create or replace function public.dono_criar_bloqueio(
  _slug text,
  _token text,
  _inicio timestamptz,
  _fim timestamptz,
  _profissional_codigo text default null,
  _motivo text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site_id uuid;
  _config jsonb;
  _bloqueios jsonb;
  _novo jsonb;
  _prof_codigo text := nullif(trim(coalesce(_profissional_codigo, '')), '');
  _item jsonb;
  _item_fim timestamptz;
begin
  _site_id := public._dono_validar_sessao(_slug, _token);

  if _inicio is null or _fim is null or _fim <= _inicio then
    raise exception 'Informe um período válido para bloquear.';
  end if;
  if _fim <= now() then
    raise exception 'Esse período já passou.';
  end if;
  if _inicio < now() - interval '1 day' or _inicio > now() + interval '365 days' then
    raise exception 'Escolha uma data dentro do próximo ano.';
  end if;
  if _fim - _inicio > interval '31 days' then
    raise exception 'Bloqueie no máximo 31 dias por vez.';
  end if;

  if _prof_codigo is not null then
    select p.codigo_publico
      into _prof_codigo
      from public.profissionais p
     where p.site_id = _site_id
       and (p.codigo_publico = _prof_codigo or p.codigo_legado = _prof_codigo)
       and p.ativo = true
       and p.excluido_em is null
     limit 1;
    if _prof_codigo is null then
      raise exception 'Profissional não encontrado neste site.';
    end if;
  end if;

  select s.config
    into _config
    from public.sites_gerados s
   where s.id = _site_id
   for update;

  _bloqueios := '[]'::jsonb;
  for _item in
    select value
      from jsonb_array_elements(coalesce(_config->'agenda'->'bloqueios_intervalos', '[]'::jsonb))
  loop
    begin
      _item_fim := (_item->>'fim')::timestamptz;
    exception when others then
      _item_fim := null;
    end;
    if _item_fim is not null and _item_fim > now() then
      _bloqueios := _bloqueios || jsonb_build_array(_item);
    end if;
  end loop;

  if jsonb_array_length(_bloqueios) >= 120 then
    raise exception 'Limite de bloqueios atingido. Remova um bloqueio antigo.';
  end if;

  _novo := jsonb_build_object(
    'id', gen_random_uuid()::text,
    'inicio', to_char(_inicio at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'fim', to_char(_fim at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'profissional_codigo', _prof_codigo,
    'motivo', left(trim(coalesce(_motivo, '')), 120)
  );
  _bloqueios := _bloqueios || jsonb_build_array(_novo);

  begin
    update public.sites_gerados
       set config = jsonb_set(
             coalesce(config, '{}'::jsonb),
             '{agenda,bloqueios_intervalos}',
             _bloqueios,
             true
           )
     where id = _site_id;
  exception when check_violation then
    raise exception 'Não foi possível salvar o bloqueio: o site está no limite de tamanho.';
  end;

  return _novo;
end;
$$;

revoke all on function public.dono_criar_bloqueio(text, text, timestamptz, timestamptz, text, text) from public;
grant execute on function public.dono_criar_bloqueio(text, text, timestamptz, timestamptz, text, text) to anon, authenticated;

create or replace function public.dono_remover_bloqueio(
  _slug text,
  _token text,
  _bloqueio_id text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site_id uuid;
  _config jsonb;
  _bloqueios jsonb := '[]'::jsonb;
  _item jsonb;
  _removido boolean := false;
begin
  _site_id := public._dono_validar_sessao(_slug, _token);

  select s.config
    into _config
    from public.sites_gerados s
   where s.id = _site_id
   for update;

  for _item in
    select value
      from jsonb_array_elements(coalesce(_config->'agenda'->'bloqueios_intervalos', '[]'::jsonb))
  loop
    if coalesce(_item->>'id', '') = coalesce(_bloqueio_id, '') then
      _removido := true;
    else
      _bloqueios := _bloqueios || jsonb_build_array(_item);
    end if;
  end loop;

  if not _removido then
    raise exception 'Bloqueio não encontrado.';
  end if;

  update public.sites_gerados
     set config = jsonb_set(
           coalesce(config, '{}'::jsonb),
           '{agenda,bloqueios_intervalos}',
           _bloqueios,
           true
         )
   where id = _site_id;

  return true;
end;
$$;

revoke all on function public.dono_remover_bloqueio(text, text, text) from public;
grant execute on function public.dono_remover_bloqueio(text, text, text) to anon, authenticated;

create or replace function public.dono_trocar_senha(
  _slug text,
  _token text,
  _senha_atual text,
  _nova_senha text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site_id uuid;
  _senha_hash text;
begin
  _site_id := public._dono_validar_sessao(_slug, _token);

  if _nova_senha is null
     or char_length(_nova_senha) < 6
     or octet_length(_nova_senha) > 72 then
    raise exception 'A nova senha precisa ter pelo menos 6 caracteres.';
  end if;
  if _senha_atual is null or octet_length(_senha_atual) > 72 then
    raise exception 'Senha atual incorreta.';
  end if;
  if _nova_senha = _senha_atual then
    raise exception 'A nova senha precisa ser diferente da atual.';
  end if;

  select da.senha_hash
    into _senha_hash
    from public.dono_acessos da
   where da.site_id = _site_id
   for update;

  if _senha_hash is null or _senha_hash <> crypt(_senha_atual, _senha_hash) then
    raise exception 'Senha atual incorreta.';
  end if;

  update public.dono_acessos
     set senha_hash = crypt(_nova_senha, gen_salt('bf', 12)),
         tentativas_falhas = 0,
         bloqueado_ate = null,
         updated_at = now()
   where site_id = _site_id;

  -- Mantém somente a sessão atual; as outras precisam entrar com a nova senha
  update public.dono_sessoes
     set revogado_em = now()
   where site_id = _site_id
     and revogado_em is null
     and token_hash <> public._dono_hash_token(_token);

  return true;
end;
$$;

revoke all on function public.dono_trocar_senha(text, text, text, text) from public;
grant execute on function public.dono_trocar_senha(text, text, text, text) to anon, authenticated;

-- Admin: definir/resetar a senha do dono de um site (revoga sessões abertas)
create or replace function public.admin_definir_senha_dono(_site_id uuid, _senha text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  if _senha is null or char_length(_senha) < 6 or octet_length(_senha) > 72 then
    raise exception 'A senha do dono precisa ter pelo menos 6 caracteres.';
  end if;

  if not exists (select 1 from public.sites_gerados s where s.id = _site_id) then
    raise exception 'Site não encontrado.';
  end if;

  insert into public.dono_acessos (site_id, senha_hash)
  values (_site_id, crypt(_senha, gen_salt('bf', 12)))
  on conflict (site_id) do update
    set senha_hash = excluded.senha_hash,
        tentativas_falhas = 0,
        bloqueado_ate = null,
        updated_at = now();

  update public.dono_sessoes
     set revogado_em = now()
   where site_id = _site_id
     and revogado_em is null;

  return true;
end;
$$;

revoke all on function public.admin_definir_senha_dono(uuid, text) from public, anon;
grant execute on function public.admin_definir_senha_dono(uuid, text) to authenticated;

-- Admin: desativar o acesso do dono (sem senha definida, ninguém entra)
create or replace function public.admin_remover_acesso_dono(_site_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  update public.dono_sessoes
     set revogado_em = now()
   where site_id = _site_id
     and revogado_em is null;

  delete from public.dono_acessos where site_id = _site_id;
  return true;
end;
$$;

revoke all on function public.admin_remover_acesso_dono(uuid) from public, anon;
grant execute on function public.admin_remover_acesso_dono(uuid) to authenticated;

-- Admin: status do acesso de cada site (nunca retorna senha nem hash)
create or replace function public.admin_listar_acessos_dono()
returns setof jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  return query
  select jsonb_build_object(
    'site_id', da.site_id,
    'senha_definida', true,
    'atualizado_em', da.updated_at,
    'ultimo_login_em', da.ultimo_login_em,
    'bloqueado_ate', da.bloqueado_ate
  )
  from public.dono_acessos da;
end;
$$;

revoke all on function public.admin_listar_acessos_dono() from public, anon;
grant execute on function public.admin_listar_acessos_dono() to authenticated;

-- =============================================================================
-- CADASTRE SEU USUÁRIO COMO ADMIN (onde achar o UUID: Authentication > Users)
-- Descomente a linha abaixo, cole o UUID e execute uma vez:
-- =============================================================================
-- insert into public.user_roles (user_id, role) values ('COLE-O-UUID-DO-MEU-USUARIO', 'admin');

-- =============================================================================
-- 11) SEGURANÇA V2 — mesmo conteúdo do incremental supabase-seguranca.sql
-- =============================================================================
-- As funções públicas/dono recriadas abaixo já existem nas seções anteriores;
-- as definições desta seção são as ÚLTIMAS do arquivo e são as que valem
-- (create or replace + drop da assinatura antiga do criar_agendamento).
-- Rodar o arquivo inteiro de novo continua idempotente: no caminho, a seção
-- 6.5 recria a assinatura antiga de 7 argumentos e esta seção a substitui
-- pela de 9 — o estado final é sempre o mesmo. Se a execução parar no meio,
-- rode o arquivo (ou só o incremental) até o fim antes de liberar o front.

-- =============================================================================
-- VISÃO WEB — SEGURANÇA V2 (incremental, idempotente)
-- Rate limit por IP (hash, nunca IP puro), honeypot no agendamento público,
-- senha do dono com mínimo de 10 caracteres, revogação de sessões do dono e
-- auditoria (triggers) das tabelas principais.
--
-- COMO RODAR: no SQL Editor do Supabase (projeto painel-adm), DEPOIS do
-- supabase.sql / supabase-painel-dono.sql já executados. Pode rodar de novo
-- sem erro (create table if not exists, create or replace, drop trigger/
-- policy if exists + create). Não apaga tabela nem dado de negócio.
-- Este mesmo conteúdo está incorporado ao final do supabase.sql completo
-- (seção "SEGURANÇA V2"): rodar o arquivo inteiro do zero termina no mesmo
-- estado, porque as definições desta seção são as últimas e vencem.
--
-- COMPATIBILIDADE COM O FRONT:
-- * criar_agendamento_publico ganha _honeypot/_form_aberto_em COM default:
--   front antigo (sem os parâmetros) continua funcionando após este SQL.
--   Front novo chamando com os parâmetros novos ANTES deste SQL recebe erro
--   do PostgREST (função não encontrada com esses argumentos) — publicar o
--   front novo depois de rodar este SQL, ou tratar esse erro no front.
-- * Nenhuma outra assinatura/retorno muda. Mensagens novas: rate limit
--   ('Muitas tentativas, tente em alguns minutos.') e senha mínima 10.
--
-- LIMITES (janela fixa alinhada por epoch; na virada da janela pode passar
-- até 2x o limite em poucos segundos — aceitável para este porte):
--   criar_agendamento_publico ..... 5/hora por IP
--   criar (teto do site) .......... 30/dia por site, todos os IPs
--   cancelar_agendamento_publico .. 10/hora por IP
--   remarcar_agendamento_publico .. 10/hora por IP
--   get_horarios_livres ........... 60/minuto por IP
--   get_site_publico .............. 120/minuto por IP
--   dono_login .................... 10/hora por IP (+ bloqueio por site)
--
-- ATENÇÃO — ROLLBACK E CONTADORES (limitação conhecida do Postgres):
-- Cada chamada RPC roda numa transação. Se a função levanta exceção, TUDO
-- que ela escreveu volta atrás, inclusive o incremento do rate limit.
-- Na prática:
-- * Chamadas que terminam SEM erro contam normalmente (é o abuso que importa
--   em criar_agendamento: agendamento falso criado consome a cota).
-- * A chamada que estoura o limite é barrada e o contador fica no teto:
--   as seguintes também são barradas até virar a janela.
-- * Tentativas que falham DEPOIS do incremento (validação, conflito de
--   horário, código inválido no cancelar/remarcar) NÃO consomem cota,
--   porque a exceção desfaz o incremento: nesses, o limite conta sucessos,
--   não adivinhações (o código de cancelamento é longo e aleatório).
-- * EXCEÇÃO — dono_login: as falhas RETORNAM jsonb {'erro': mensagem} em
--   vez de levantar exceção, justamente para o contador de falhas, o
--   bloqueio de 15 min, o rate limit por IP e o evento de auditoria
--   'dono_login_falhas' PERSISTIREM. O front trata o campo 'erro' como
--   erro de login (mensagem genérica igual à de antes).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- =============================================================================
-- 1) RATE LIMIT — tabela fechada (sem policy, sem grant p/ anon/authenticated)
-- =============================================================================
create table if not exists public.rate_limits (
  chave text not null,
  janela_inicio timestamptz not null,
  contador integer not null default 0 check (contador >= 0),
  primary key (chave, janela_inicio)
);

create index if not exists idx_rate_limits_janela
  on public.rate_limits (janela_inicio);

alter table public.rate_limits enable row level security;
alter table public.rate_limits force row level security;
revoke all on table public.rate_limits from public, anon, authenticated;
-- Sem policy de propósito: só funções security definer (dono postgres) acessam.

-- Helper interno: IP do cliente a partir do header que o PostgREST expõe.
-- Primeiro IP do x-forwarded-for; null quando ausente/inválido (SQL Editor,
-- chamada interna). Nunca é gravado puro em tabela nenhuma.
create or replace function public._seguranca_ip_atual()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  _headers text := current_setting('request.headers', true);
  _xff text;
  _ip text;
begin
  if _headers is null or trim(_headers) = '' then
    return null;
  end if;

  begin
    _xff := coalesce(
      (_headers::jsonb) ->> 'x-forwarded-for',
      (_headers::jsonb) ->> 'X-Forwarded-For'
    );
  exception when others then
    return null;
  end;

  if _xff is null then
    return null;
  end if;

  _ip := trim(split_part(_xff, ',', 1));
  if _ip = '' or char_length(_ip) > 64 then
    return null;
  end if;

  return _ip;
end;
$$;

revoke all on function public._seguranca_ip_atual() from public, anon, authenticated;

-- Helper interno: hash do IP para auditoria (null sem IP). SHA-256 sem segredo
-- é reversível por força bruta no espaço IPv4 — serve para correlação pelo
-- admin, não como anonimização forte (exigiria HMAC com segredo no Vault).
create or replace function public._seguranca_hash_ip()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public._seguranca_ip_atual() is null then null
    else encode(sha256(convert_to(public._seguranca_ip_atual(), 'UTF8')), 'hex')
  end;
$$;

revoke all on function public._seguranca_hash_ip() from public, anon, authenticated;

-- Função interna de rate limit. Chave = sha256(ip:acao:escopo) em hex.
-- _por_ip = false é só para o teto diário do site (vale para todos os IPs;
-- chave sha256('site:acao:escopo')). Incremento atômico via upsert: chamadas
-- concorrentes da mesma chave serializam na linha.
create or replace function public._rate_limit(
  _acao text,
  _limite integer,
  _janela_segundos integer,
  _escopo text default '',
  _por_ip boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _ip text := coalesce(public._seguranca_ip_atual(), 'sem-ip');
  _chave text;
  _janela timestamptz;
  _contador integer;
begin
  _limite := greatest(1, coalesce(_limite, 1));
  _janela_segundos := greatest(1, coalesce(_janela_segundos, 1));

  _chave := encode(
    sha256(convert_to(
      case when coalesce(_por_ip, true)
        then _ip || ':' || coalesce(_acao, '') || ':' || coalesce(_escopo, '')
        else 'site:' || coalesce(_acao, '') || ':' || coalesce(_escopo, '')
      end,
      'UTF8'
    )),
    'hex'
  );

  _janela := to_timestamp(
    (floor(extract(epoch from now()) / _janela_segundos) * _janela_segundos)::double precision
  );

  insert into public.rate_limits (chave, janela_inicio, contador)
  values (_chave, _janela, 1)
  on conflict (chave, janela_inicio) do update
    set contador = public.rate_limits.contador + 1
  returning contador into _contador;

  if _contador > _limite then
    raise exception 'Muitas tentativas, tente em alguns minutos.';
  end if;

  -- Limpeza oportunística barata (~1% das chamadas, no máximo 1000 linhas).
  if random() < 0.01 then
    delete from public.rate_limits
     where ctid in (
       select ctid from public.rate_limits
        where janela_inicio < now() - interval '2 days'
        limit 1000
     );
  end if;
end;
$$;

revoke all on function public._rate_limit(text, integer, integer, text, boolean)
  from public, anon, authenticated;

-- Limpeza manual/agendada das janelas velhas. Sem grant para a API: rodar no
-- SQL Editor ou via pg_cron, se a extensão estiver habilitada no projeto:
--   select cron.schedule('limpar-rate-limits', '17 4 * * *',
--     $$select public.limpar_rate_limits_antigos()$$);
create or replace function public.limpar_rate_limits_antigos()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  _apagados integer;
begin
  delete from public.rate_limits
   where janela_inicio < now() - interval '2 days';
  get diagnostics _apagados = row_count;
  return _apagados;
end;
$$;

revoke all on function public.limpar_rate_limits_antigos()
  from public, anon, authenticated;

-- =============================================================================
-- 2) AUDITORIA — quem fez o quê, sem segredos, somente leitura para admin
-- =============================================================================
create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  ator text not null,
  acao text not null,
  tabela text not null,
  registro_id text,
  resumo jsonb not null default '{}'::jsonb,
  hash_ip text
);

create index if not exists idx_auditoria_criado_em
  on public.auditoria (criado_em desc, id desc);
create index if not exists idx_auditoria_tabela_registro
  on public.auditoria (tabela, registro_id);

alter table public.auditoria enable row level security;
alter table public.auditoria force row level security;

-- Nem admin insere/edita/apaga pela API: só os triggers security definer e
-- eventos internos gravam. Admin apenas lê (grant + policy abaixo).
revoke all on table public.auditoria from public, anon, authenticated;
grant select on table public.auditoria to authenticated;

drop policy if exists "auditoria_select_admin" on public.auditoria;
create policy "auditoria_select_admin"
  on public.auditoria
  for select
  to authenticated
  using (public.has_role((select auth.uid()), 'admin'));

-- Trigger genérica de auditoria. Resumo por ALLOWLIST de campos seguros por
-- tabela: nunca grava senha_hash, token_hash, config, foto_path, telefone,
-- whatsapp, endereço, nome do cliente nem observação. Em UPDATE grava a lista
-- de campos alterados (só nomes) + antes/depois dos campos da allowlist.
create or replace function public._auditoria_registrar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _ator text;
  _allow text[];
  _old jsonb;
  _new jsonb;
  _resumo jsonb;
  _antes jsonb;
  _depois jsonb;
  _campos jsonb;
begin
  if _uid is not null then
    _ator := _uid::text;
  elsif coalesce(current_setting('app.ator', true), '') <> '' then
    _ator := left(current_setting('app.ator', true), 120);
  elsif session_user = 'authenticator'
     or coalesce(current_setting('request.headers', true), '') <> '' then
    _ator := 'publico';
  else
    _ator := 'sistema';
  end if;

  _allow := case tg_table_name
    when 'clientes' then array['nome', 'status', 'valor_mensal', 'cidade', 'uf', 'owner_id']
    when 'sites_gerados' then array['slug', 'template_id', 'publicado', 'cliente_id', 'dominio_proprio']
    when 'agendamentos' then array['site_id', 'cliente_id', 'profissional_id', 'status',
                                   'inicio', 'fim', 'duracao_total_min', 'preco_total']
    when 'profissionais' then array['site_id', 'codigo_publico', 'nome', 'ativo', 'ordem',
                                    'comissao_percent', 'excluido_em']
    when 'dono_acessos' then array['site_id', 'tentativas_falhas', 'bloqueado_ate', 'ultimo_login_em']
    when 'assinaturas' then array['cliente_id', 'mes', 'valor', 'pago']
    when 'user_roles' then array['user_id', 'role']
    else array[]::text[]
  end;

  if tg_op in ('UPDATE', 'DELETE') then
    _old := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    _new := to_jsonb(new);
  end if;

  if tg_op = 'INSERT' then
    select coalesce(jsonb_object_agg(k, _new -> k), '{}'::jsonb)
      into _depois
      from unnest(_allow) as k
     where _new ? k;
    _resumo := jsonb_build_object('registro', _depois);
  elsif tg_op = 'DELETE' then
    select coalesce(jsonb_object_agg(k, _old -> k), '{}'::jsonb)
      into _antes
      from unnest(_allow) as k
     where _old ? k;
    _resumo := jsonb_build_object('registro', _antes);
  else
    select coalesce(jsonb_agg(k order by k), '[]'::jsonb)
      into _campos
      from jsonb_object_keys(_new) as k
     where (_old -> k) is distinct from (_new -> k)
       and k not in ('updated_at', 'ultimo_uso_em');

    select coalesce(jsonb_object_agg(k, _old -> k), '{}'::jsonb)
      into _antes
      from unnest(_allow) as k
     where (_old -> k) is distinct from (_new -> k);

    select coalesce(jsonb_object_agg(k, _new -> k), '{}'::jsonb)
      into _depois
      from unnest(_allow) as k
     where (_old -> k) is distinct from (_new -> k);

    _resumo := jsonb_build_object(
      'campos_alterados', _campos,
      'antes', _antes,
      'depois', _depois
    );

    -- Flags de campos grandes/sensíveis: registra QUE mudou, nunca o valor.
    if tg_table_name = 'sites_gerados'
       and (_old -> 'config') is distinct from (_new -> 'config') then
      _resumo := _resumo || jsonb_build_object('config_alterada', true);
    end if;
    if tg_table_name = 'dono_acessos'
       and (_old -> 'senha_hash') is distinct from (_new -> 'senha_hash') then
      _resumo := _resumo || jsonb_build_object('senha_alterada', true);
    end if;
    if tg_table_name = 'profissionais'
       and (_old -> 'foto_path') is distinct from (_new -> 'foto_path') then
      _resumo := _resumo || jsonb_build_object('foto_alterada', true);
    end if;
  end if;

  insert into public.auditoria (ator, acao, tabela, registro_id, resumo, hash_ip)
  values (
    _ator,
    lower(tg_op),
    tg_table_name,
    coalesce(_new ->> 'id', _old ->> 'id', _new ->> 'site_id', _old ->> 'site_id'),
    _resumo,
    public._seguranca_hash_ip()
  );

  return null;
end;
$$;

revoke all on function public._auditoria_registrar() from public, anon, authenticated;

drop trigger if exists trg_auditoria_clientes on public.clientes;
create trigger trg_auditoria_clientes
  after insert or update or delete on public.clientes
  for each row execute function public._auditoria_registrar();

drop trigger if exists trg_auditoria_sites_gerados on public.sites_gerados;
create trigger trg_auditoria_sites_gerados
  after insert or update or delete on public.sites_gerados
  for each row execute function public._auditoria_registrar();

drop trigger if exists trg_auditoria_agendamentos on public.agendamentos;
create trigger trg_auditoria_agendamentos
  after insert or update or delete on public.agendamentos
  for each row execute function public._auditoria_registrar();

drop trigger if exists trg_auditoria_profissionais on public.profissionais;
create trigger trg_auditoria_profissionais
  after insert or update or delete on public.profissionais
  for each row execute function public._auditoria_registrar();

drop trigger if exists trg_auditoria_dono_acessos on public.dono_acessos;
create trigger trg_auditoria_dono_acessos
  after insert or update or delete on public.dono_acessos
  for each row execute function public._auditoria_registrar();

drop trigger if exists trg_auditoria_assinaturas on public.assinaturas;
create trigger trg_auditoria_assinaturas
  after insert or update or delete on public.assinaturas
  for each row execute function public._auditoria_registrar();

drop trigger if exists trg_auditoria_user_roles on public.user_roles;
create trigger trg_auditoria_user_roles
  after insert or update or delete on public.user_roles
  for each row execute function public._auditoria_registrar();

-- =============================================================================
-- 3) RPCs PÚBLICAS RECRIADAS COM RATE LIMIT (+ honeypot no criar)
-- Corpos idênticos aos atuais, só com as inserções marcadas. get_site_publico
-- e get_horarios_livres deixam de ser STABLE (agora escrevem o contador).
-- =============================================================================
-- get_site_publico: mesma consulta/retorno de antes, agora em plpgsql para
-- poder contar a chamada antes de responder.
create or replace function public.get_site_publico(_slug text)
returns table(
  site_id uuid,
  template_id text,
  template_version integer,
  cliente_status text,
  config jsonb
)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._rate_limit('get_site_publico', 120, 60, '');

  return query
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
end;
$$;

revoke all on function public.get_site_publico(text) from public;
grant execute on function public.get_site_publico(text) to anon, authenticated;

create or replace function public.get_horarios_livres(
  _slug text,
  _data date,
  _servico_ids text[],
  _profissional_id text default null
)
returns table(hora text, inicio timestamptz, fim timestamptz)
language plpgsql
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
  _exp record;
  _hoje_sp date := (now() at time zone 'America/Sao_Paulo')::date;
  _abertura timestamptz;
  _fechamento timestamptz;
  _cursor timestamptz;
  _cand_fim timestamptz;
  _min_permitido timestamptz;
  _prof_req text := nullif(trim(coalesce(_profissional_id, '')), '');
  _prof_sel public.profissionais%rowtype;
  _tem_equipe boolean := false;
  _servicos_limpos text[];
  _qtd_servicos integer;
  _dur_sel integer;
  _cand record;
  _dur_min integer := null;
  _cand_ok_fim timestamptz;
begin
  perform public._rate_limit('get_horarios_livres', 60, 60, '');

  if lower(coalesce(_prof_req, '')) = 'qualquer' then
    _prof_req := null;
  end if;

  _servicos_limpos := array(select distinct trim(x) from unnest(coalesce(_servico_ids, '{}'::text[])) as x where trim(x) <> '');
  _qtd_servicos := coalesce(array_length(_servicos_limpos, 1), 0);
  if _qtd_servicos = 0 then
    return;
  end if;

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
  if not coalesce(_exp.aberto, false) or _exp.abre !~ '^(?:[01]\d|2[0-3]):[0-5]\d$' or _exp.fecha !~ '^(?:[01]\d|2[0-3]):[0-5]\d$' then
    return;
  end if;

  _abertura := ((_data::text || ' ' || _exp.abre || ':00')::timestamp at time zone 'America/Sao_Paulo');
  _fechamento := ((_data::text || ' ' || _exp.fecha || ':00')::timestamp at time zone 'America/Sao_Paulo');
  if _fechamento <= _abertura then
    _fechamento := _fechamento + interval '1 day';
  end if;

  _min_permitido := now() + make_interval(mins => _antecedencia);

  select exists(select 1 from public.profissionais p where p.site_id = _site.id) into _tem_equipe;

  -- Caso 1: profissional específica selecionada por codigo_publico
  if _prof_req is not null then
    select * into _prof_sel
      from public.profissionais p
      where p.site_id = _site.id
        and (p.codigo_publico = _prof_req or p.codigo_legado = _prof_req)
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      return;
    end if;

    begin
      select duracao_total into _dur_sel
        from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, _prof_sel.id);
    exception when raise_exception then
      return;
    end;

    _cursor := _abertura;
    while _cursor + make_interval(mins => _dur_sel) <= _fechamento loop
      _cand_fim := _cursor + make_interval(mins => _dur_sel);
      if _cursor >= _min_permitido
        and public._agenda_profissional_atende_intervalo(_site.config, _prof_sel.id, _cursor, _cand_fim) is null
        and not exists (
          select 1
          from public.agendamentos a
          where a.site_id = _site.id
            and a.status <> 'cancelado'
            and a.profissional_id = _prof_sel.id
            and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_cursor, _cand_fim, '[)')
        )
      then
        hora := to_char(_cursor at time zone 'America/Sao_Paulo', 'HH24:MI');
        inicio := _cursor;
        fim := _cand_fim;
        return next;
      end if;
      _cursor := _cursor + make_interval(mins => _passo);
    end loop;
    return;
  end if;

  -- Caso 2: Qualquer profissional com equipe cadastrada
  if _tem_equipe then
    -- LATERAL obrigatório: _agenda_resolver_servicos_prof é set-returning e o
    -- Postgres proíbe função set-returning dentro de agregado (min(...)).
    select min(r.duracao_total)
      into _dur_min
      from public.profissionais p
      cross join lateral public._agenda_resolver_servicos_prof(
        _site.id, _servicos_limpos, _intervalo_entre, p.id
      ) as r
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_limpos)
        ) = _qtd_servicos;

    if _dur_min is null then
      return;
    end if;

    _cursor := _abertura;
    while _cursor + make_interval(mins => _dur_min) <= _fechamento loop
      if _cursor >= _min_permitido then
        _cand_ok_fim := null;
        for _cand in
          select
            p.id as prof_id,
            r.duracao_total as dur
          from public.profissionais p
          cross join lateral public._agenda_resolver_servicos_prof(
            _site.id, _servicos_limpos, _intervalo_entre, p.id
          ) as r
          where p.site_id = _site.id
            and p.ativo = true
            and p.excluido_em is null
            and (
              select count(distinct ps.servico_id)
              from public.profissional_servicos ps
              join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
              where ps.profissional_id = p.id
                and ps.site_id = _site.id
                and ps.servico_id = any(_servicos_limpos)
            ) = _qtd_servicos
          order by p.ordem asc, p.created_at asc, p.id asc
        loop
          _cand_fim := _cursor + make_interval(mins => _cand.dur);
          if public._agenda_profissional_atende_intervalo(_site.config, _cand.prof_id, _cursor, _cand_fim) is null
            and not exists (
              select 1
              from public.agendamentos a
              where a.site_id = _site.id
                and a.status <> 'cancelado'
                and a.profissional_id = _cand.prof_id
                and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_cursor, _cand_fim, '[)')
            )
          then
            _cand_ok_fim := _cand_fim;
            exit;
          end if;
        end loop;

        if _cand_ok_fim is not null then
          hora := to_char(_cursor at time zone 'America/Sao_Paulo', 'HH24:MI');
          inicio := _cursor;
          fim := _cand_ok_fim;
          return next;
        end if;
      end if;
      _cursor := _cursor + make_interval(mins => _passo);
    end loop;
    return;
  end if;

  -- Caso 3: site sem equipe configurada (regra global do estabelecimento)
  select duracao_total into _dur_sel
    from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, null);

  _cursor := _abertura;
  while _cursor + make_interval(mins => _dur_sel) <= _fechamento loop
    _cand_fim := _cursor + make_interval(mins => _dur_sel);
    if _cursor >= _min_permitido
      and public._agenda_profissional_atende_intervalo(_site.config, null, _cursor, _cand_fim) is null
      and not exists (
        select 1
        from public.agendamentos a
        where a.site_id = _site.id
          and a.status <> 'cancelado'
          and a.profissional_id is null
          and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_cursor, _cand_fim, '[)')
      )
    then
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

-- Assinatura nova tem 2 parametros a mais (com default). O DROP da assinatura
-- antiga e obrigatorio: sem ele, chamada posicional com 7 argumentos fica
-- ambigua entre as duas versoes. Front antigo (7 args) casa com a nova pelos
-- defaults; front novo (9 args nomeados) so funciona depois deste SQL.
drop function if exists public.criar_agendamento_publico(text, text[], timestamptz, text, text, text, text);
create or replace function public.criar_agendamento_publico(
  _slug text,
  _servico_ids text[],
  _inicio timestamptz,
  _nome text,
  _telefone text,
  _profissional_id text default null,
  _observacao text default '',
  _honeypot text default '',
  _form_aberto_em timestamptz default null
)
returns table(agendamento jsonb, codigo_cancelamento text, profissional_codigo text)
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
  _nome_limpo text := left(trim(coalesce(_nome, '')), 80);
  _tel_digitos text := regexp_replace(coalesce(_telefone, ''), '\D', '', 'g');
  _obs_limpo text := left(trim(coalesce(_observacao, '')), 200);
  _codigo text;
  _hash text;
  _prof_req text := nullif(trim(coalesce(_profissional_id, '')), '');
  _prof_row public.profissionais%rowtype;
  _prof_final_id uuid := null;
  _prof_nome text := null;
  _prof_cod_pub text := null;
  _tem_equipe boolean := false;
  _servicos_limpos text[];
  _qtd_servicos integer;
  _futuros integer;
  _criado public.agendamentos%rowtype;
  _erro_escala text;
  _primeiro_erro_escala text := null;
  _cand record;
  _cand_fim timestamptz;
  _achou_livre boolean := false;
begin
  -- Anti-bot (honeypot + tempo minimo de preenchimento): erro generico,
  -- sem revelar o motivo. _form_aberto_em null = front antigo, nao bloqueia.
  if coalesce(trim(_honeypot), '') <> ''
     or (_form_aberto_em is not null and now() - _form_aberto_em < interval '3 seconds') then
    raise exception 'Confira os dados do agendamento e tente novamente.';
  end if;

  perform public._rate_limit('criar_agendamento_publico', 5, 3600, '');

  if lower(coalesce(_prof_req, '')) = 'qualquer' then
    _prof_req := null;
  end if;

  if _nome_limpo = '' then
    raise exception 'Informe seu nome para confirmar o agendamento.';
  end if;

  if _tel_digitos ~ '^55\d{10,11}$' then
    _tel_digitos := substr(_tel_digitos, 3);
  end if;
  if char_length(_tel_digitos) not in (10, 11) then
    raise exception 'Informe um WhatsApp válido com DDD (10 ou 11 dígitos).';
  end if;

  _servicos_limpos := array(select distinct trim(x) from unnest(coalesce(_servico_ids, '{}'::text[])) as x where trim(x) <> '');
  _qtd_servicos := coalesce(array_length(_servicos_limpos, 1), 0);
  if _qtd_servicos = 0 then
    raise exception 'Selecione pelo menos um serviço.';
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

  perform pg_advisory_xact_lock(hashtext('ag:' || _site.id::text));

  -- Teto diario do site (todos os IPs): conta tentativas que ja passaram
  -- das validacoes basicas (nome/telefone/servicos/site ativo/agenda ativa).
  perform public._rate_limit('criar_agendamento_publico_dia_site', 30, 86400, _site.id::text, false);

  _antecedencia := greatest(0, least(1440, coalesce(nullif(_agenda->>'antecedencia_min', '')::integer, 60)));
  _limite_dias := greatest(1, least(90, coalesce(nullif(_agenda->>'limite_dias', '')::integer, 30)));
  _intervalo_entre := greatest(0, least(30, coalesce(nullif(_agenda->>'intervalo_entre_min', '')::integer, 0)));

  _data_sp := (_inicio at time zone 'America/Sao_Paulo')::date;
  if _data_sp < _hoje_sp or (_data_sp - _hoje_sp) > _limite_dias then
    raise exception 'Agendamentos disponíveis apenas para os próximos % dia(s).', _limite_dias;
  end if;

  if _inicio < now() + make_interval(mins => _antecedencia) then
    raise exception 'Este horário exige antecedência mínima de % minuto(s).', _antecedencia;
  end if;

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

  select exists(select 1 from public.profissionais p where p.site_id = _site.id) into _tem_equipe;

  if _prof_req is not null then
    select * into _prof_row
      from public.profissionais p
      where p.site_id = _site.id
        and (p.codigo_publico = _prof_req or p.codigo_legado = _prof_req)
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      raise exception 'Profissional selecionada não está disponível neste site.';
    end if;

    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, _prof_row.id);
    _fim := _inicio + make_interval(mins => _srv.duracao_total);

    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _prof_row.id, _inicio, _fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;

    _prof_final_id := _prof_row.id;
    _prof_nome := _prof_row.nome;
    _prof_cod_pub := _prof_row.codigo_publico;
  elsif _tem_equipe then
    if not exists (
      select 1 from public.profissionais p
      where p.site_id = _site.id and p.ativo = true and p.excluido_em is null
    ) then
      raise exception 'Nenhuma profissional ativa disponível no momento.';
    end if;

    if not exists (
      select 1
      from public.profissionais p
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_limpos)
        ) = _qtd_servicos
    ) then
      raise exception 'Nenhuma profissional realiza todos os serviços selecionados juntos.';
    end if;

    for _cand in
      select p.*
      from public.profissionais p
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_limpos)
        ) = _qtd_servicos
      order by p.ordem asc, p.created_at asc, p.id asc
    loop
      select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, _cand.id);
      _cand_fim := _inicio + make_interval(mins => _srv.duracao_total);
      _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _cand.id, _inicio, _cand_fim);

      if _erro_escala is not null then
        if _primeiro_erro_escala is null then
          _primeiro_erro_escala := _erro_escala;
        end if;
        continue;
      end if;

      if not exists (
        select 1
        from public.agendamentos a
        where a.site_id = _site.id
          and a.status <> 'cancelado'
          and a.profissional_id = _cand.id
          and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_inicio, _cand_fim, '[)')
      ) then
        _prof_final_id := _cand.id;
        _prof_nome := _cand.nome;
        _prof_cod_pub := _cand.codigo_publico;
        _fim := _cand_fim;
        _achou_livre := true;
        exit;
      end if;
    end loop;

    if not _achou_livre then
      if _primeiro_erro_escala is not null then
        raise exception '%', _primeiro_erro_escala;
      end if;
      raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
    end if;
  else
    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_limpos, _intervalo_entre, null);
    _fim := _inicio + make_interval(mins => _srv.duracao_total);
    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, null, _inicio, _fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;
  end if;

  _codigo := upper(left(replace(gen_random_uuid()::text, '-', ''), 20));
  _hash := encode(sha256(convert_to(_codigo, 'UTF8')), 'hex');

  perform set_config('app.internal_rpc', '1', true);

  begin
    insert into public.agendamentos (
      site_id, cliente_id, profissional_id, profissional_nome,
      nome_cliente, nome_contato, telefone, servicos,
      duracao_total_min, preco_total, valor_servico, comissao_percent, comissao_valor, comissao_paga,
      inicio, fim, data_hora, status, observacao, token_hash
    )
    values (
      _site.id, _site.cliente_id, _prof_final_id, _prof_nome,
      _nome_limpo, _nome_limpo, _tel_digitos, _srv.snapshots,
      _srv.duracao_total, _srv.preco_total, null, null, null, false,
      _inicio, _fim, _inicio, 'confirmado', _obs_limpo, _hash
    )
    returning * into _criado;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
  end;

  agendamento := public._agenda_serializar_agendamento_publico(_criado);
  codigo_cancelamento := _codigo;
  profissional_codigo := _prof_cod_pub;
  return next;
end;
$$;

revoke all on function public.criar_agendamento_publico(text, text[], timestamptz, text, text, text, text, text, timestamptz) from public;
grant execute on function public.criar_agendamento_publico(text, text[], timestamptz, text, text, text, text, text, timestamptz) to anon, authenticated;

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
  perform public._rate_limit('cancelar_agendamento_publico', 10, 3600, '');

  select s.id into _site_id
    from public.sites_gerados s
    where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
    limit 1;

  if _site_id is null then
    raise exception 'Site não encontrado.';
  end if;

  perform set_config('app.internal_rpc', '1', true);

  update public.agendamentos
     set status = 'cancelado',
         valor_servico = null,
         comissao_percent = null,
         comissao_valor = null,
         comissao_paga = false
   where site_id = _site_id
     and token_hash = _hash
     and status <> 'cancelado'
   returning * into _atualizado;

  if not found then
    raise exception 'Código inválido ou agendamento já cancelado.';
  end if;

  return public._agenda_serializar_agendamento_publico(_atualizado);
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
  _intervalo_entre integer;
  _hash text := encode(sha256(convert_to(upper(trim(coalesce(_codigo, ''))), 'UTF8')), 'hex');
  _atual public.agendamentos%rowtype;
  _novo_fim timestamptz;
  _data_sp date;
  _hoje_sp date := (now() at time zone 'America/Sao_Paulo')::date;
  _prof_req text := nullif(trim(coalesce(_profissional_id, '')), '');
  _eh_qualquer boolean := lower(trim(coalesce(_profissional_id, ''))) = 'qualquer';
  _prof_row public.profissionais%rowtype;
  _prof_final_id uuid := null;
  _prof_nome text := null;
  _tem_equipe boolean := false;
  _servicos_ids text[];
  _qtd_servicos integer;
  _srv record;
  _snapshots jsonb;
  _duracao integer;
  _preco numeric;
  _erro_escala text;
  _cand record;
  _cand_fim timestamptz;
  _achou boolean := false;
  _atualizado public.agendamentos%rowtype;
begin
  perform public._rate_limit('remarcar_agendamento_publico', 10, 3600, '');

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

  perform pg_advisory_xact_lock(hashtext('ag:' || _site.id::text));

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
  _intervalo_entre := greatest(0, least(30, coalesce(nullif(_agenda->>'intervalo_entre_min', '')::integer, 0)));

  _data_sp := (_novo_inicio at time zone 'America/Sao_Paulo')::date;
  if _data_sp < _hoje_sp or (_data_sp - _hoje_sp) > _limite_dias then
    raise exception 'Agendamentos disponíveis apenas para os próximos % dia(s).', _limite_dias;
  end if;

  if _novo_inicio < now() + make_interval(mins => _antecedencia) then
    raise exception 'Este horário exige antecedência mínima de % minuto(s).', _antecedencia;
  end if;

  select array_agg(distinct s->>'id')
    into _servicos_ids
    from jsonb_array_elements(coalesce(_atual.servicos, '[]'::jsonb)) as s;
  _qtd_servicos := coalesce(array_length(_servicos_ids, 1), 0);

  select exists(select 1 from public.profissionais p where p.site_id = _site.id) into _tem_equipe;

  if _eh_qualquer then
    _prof_req := null;
  end if;

  if _prof_req is not null then
    select * into _prof_row
      from public.profissionais p
      where p.site_id = _site.id
        and (p.codigo_publico = _prof_req or p.codigo_legado = _prof_req)
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      raise exception 'Profissional indisponível para remarcação.';
    end if;

    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_ids, _intervalo_entre, _prof_row.id);
    _snapshots := _srv.snapshots;
    _duracao := _srv.duracao_total;
    _preco := _srv.preco_total;
    _novo_fim := _novo_inicio + make_interval(mins => _duracao);

    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _prof_row.id, _novo_inicio, _novo_fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;

    _prof_final_id := _prof_row.id;
    _prof_nome := _prof_row.nome;
  elsif _tem_equipe and _eh_qualquer then
    for _cand in
      select p.*
      from public.profissionais p
      where p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
        and (
          select count(distinct ps.servico_id)
          from public.profissional_servicos ps
          join public.servicos_site ss on ss.site_id = _site.id and ss.codigo_item = ps.servico_id and ss.ativo = true
          where ps.profissional_id = p.id
            and ps.site_id = _site.id
            and ps.servico_id = any(_servicos_ids)
        ) = _qtd_servicos
      order by p.ordem asc, p.created_at asc, p.id asc
    loop
      select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_ids, _intervalo_entre, _cand.id);
      _cand_fim := _novo_inicio + make_interval(mins => _srv.duracao_total);
      if public._agenda_profissional_atende_intervalo(_site.config, _cand.id, _novo_inicio, _cand_fim) is null
        and not exists (
          select 1
          from public.agendamentos a
          where a.site_id = _site.id
            and a.id <> _atual.id
            and a.status <> 'cancelado'
            and a.profissional_id = _cand.id
            and tstzrange(a.inicio, a.fim, '[)') && tstzrange(_novo_inicio, _cand_fim, '[)')
        )
      then
        _prof_final_id := _cand.id;
        _prof_nome := _cand.nome;
        _snapshots := _srv.snapshots;
        _duracao := _srv.duracao_total;
        _preco := _srv.preco_total;
        _novo_fim := _cand_fim;
        _achou := true;
        exit;
      end if;
    end loop;

    if not _achou then
      raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
    end if;
  elsif _atual.profissional_id is not null then
    select * into _prof_row
      from public.profissionais p
      where p.id = _atual.profissional_id
        and p.site_id = _site.id
        and p.ativo = true
        and p.excluido_em is null
      limit 1;

    if not found then
      raise exception 'Profissional indisponível para remarcação.';
    end if;

    select * into _srv from public._agenda_resolver_servicos_prof(_site.id, _servicos_ids, _intervalo_entre, _prof_row.id);
    _snapshots := _srv.snapshots;
    _duracao := _srv.duracao_total;
    _preco := _srv.preco_total;
    _novo_fim := _novo_inicio + make_interval(mins => _duracao);

    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, _prof_row.id, _novo_inicio, _novo_fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;

    _prof_final_id := _prof_row.id;
    _prof_nome := _prof_row.nome;
  else
    _prof_final_id := null;
    _prof_nome := null;
    _snapshots := _atual.servicos;
    _duracao := _atual.duracao_total_min;
    _preco := _atual.preco_total;
    _novo_fim := _novo_inicio + make_interval(mins => _duracao);
    _erro_escala := public._agenda_profissional_atende_intervalo(_site.config, null, _novo_inicio, _novo_fim);
    if _erro_escala is not null then
      raise exception '%', _erro_escala;
    end if;
  end if;

  perform set_config('app.internal_rpc', '1', true);

  begin
    update public.agendamentos
       set inicio = _novo_inicio,
           fim = _novo_fim,
           data_hora = _novo_inicio,
           profissional_id = _prof_final_id,
           profissional_nome = _prof_nome,
           servicos = _snapshots,
           duracao_total_min = _duracao,
           preco_total = _preco,
           status = 'confirmado',
           valor_servico = null,
           comissao_percent = null,
           comissao_valor = null,
           comissao_paga = false
     where id = _atual.id
     returning * into _atualizado;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado, escolha outro.' using errcode = '23P01';
  end;

  return public._agenda_serializar_agendamento_publico(_atualizado);
end;
$$;

revoke all on function public.remarcar_agendamento_publico(text, text, timestamptz, text) from public;
grant execute on function public.remarcar_agendamento_publico(text, text, timestamptz, text) to anon, authenticated;

-- =============================================================================
-- 4) DONO: login com rate limit + evento de auditoria, senha mínima de 10
-- (bcrypt custo 12 e sessão de 12h permanecem como estão)
-- =============================================================================
create or replace function public.dono_login(_slug text, _senha text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site record;
  _token text;
  _expira timestamptz;
begin
  perform public._rate_limit('dono_login', 10, 3600, '');

  if _senha is null or char_length(_senha) = 0 or octet_length(_senha) > 72 then
    return jsonb_build_object('erro', 'Senha incorreta ou acesso não liberado.');
  end if;

  select
    s.id as site_id,
    s.slug,
    s.publicado,
    s.config,
    c.status as cliente_status,
    da.senha_hash,
    da.tentativas_falhas,
    da.bloqueado_ate
    into _site
    from public.sites_gerados s
    join public.clientes c on c.id = s.cliente_id
    join public.dono_acessos da on da.site_id = s.id
   where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
   limit 1
   for update of da;

  if not found or _site.cliente_status <> 'ativo' then
    -- Custo parecido com o de uma senha errada, sem revelar o motivo
    perform crypt(_senha, '$2a$12$abcdefghijklmnopqrstuuabcdefghijklmnopqrstuvwxyzabcde');
    return jsonb_build_object('erro', 'Senha incorreta ou acesso não liberado.');
  end if;

  if _site.bloqueado_ate is not null and _site.bloqueado_ate > now() then
    return jsonb_build_object('erro', 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');
  end if;

  if _site.senha_hash <> crypt(_senha, _site.senha_hash) then
    if coalesce(_site.tentativas_falhas, 0) + 1 >= 5 then
      update public.dono_acessos
         set tentativas_falhas = 0,
             bloqueado_ate = now() + interval '15 minutes',
             updated_at = now()
       where site_id = _site.site_id;
      -- Evento para a tela Seguranca do admin (sem senha, sem hash).
      insert into public.auditoria (ator, acao, tabela, registro_id, resumo, hash_ip)
      values (
        'publico', 'dono_login_falhas', 'dono_acessos', _site.site_id::text,
        jsonb_build_object(
          'slug', _site.slug,
          'tentativas', 5,
          'bloqueado_ate', now() + interval '15 minutes'
        ),
        public._seguranca_hash_ip()
      );
      return jsonb_build_object('erro', 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');
    end if;

    update public.dono_acessos
       set tentativas_falhas = coalesce(tentativas_falhas, 0) + 1,
           updated_at = now()
     where site_id = _site.site_id;
    return jsonb_build_object('erro', 'Senha incorreta ou acesso não liberado.');
  end if;

  update public.dono_acessos
     set tentativas_falhas = 0,
         bloqueado_ate = null,
         ultimo_login_em = now(),
         updated_at = now()
   where site_id = _site.site_id;

  delete from public.dono_sessoes
   where site_id = _site.site_id
     and (expira_em <= now() or revogado_em is not null);

  _token := encode(gen_random_bytes(32), 'hex');
  _expira := now() + interval '12 hours';

  insert into public.dono_sessoes (site_id, token_hash, expira_em)
  values (_site.site_id, public._dono_hash_token(_token), _expira);

  return jsonb_build_object(
    'token', _token,
    'expira_em', _expira,
    'slug', _site.slug,
    'publicado', _site.publicado,
    'nome_negocio', coalesce(nullif(_site.config->>'nomeNegocio', ''), _site.slug),
    'logo', _site.config->'logo'
  );
end;
$$;

revoke all on function public.dono_login(text, text) from public;
grant execute on function public.dono_login(text, text) to anon, authenticated;

create or replace function public.dono_trocar_senha(
  _slug text,
  _token text,
  _senha_atual text,
  _nova_senha text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site_id uuid;
  _senha_hash text;
begin
  _site_id := public._dono_validar_sessao(_slug, _token);

  if _nova_senha is null
     or char_length(_nova_senha) < 10
     or octet_length(_nova_senha) > 72 then
    raise exception 'A nova senha precisa ter pelo menos 10 caracteres.';
  end if;
  if _senha_atual is null or octet_length(_senha_atual) > 72 then
    raise exception 'Senha atual incorreta.';
  end if;
  if _nova_senha = _senha_atual then
    raise exception 'A nova senha precisa ser diferente da atual.';
  end if;

  select da.senha_hash
    into _senha_hash
    from public.dono_acessos da
   where da.site_id = _site_id
   for update;

  if _senha_hash is null or _senha_hash <> crypt(_senha_atual, _senha_hash) then
    raise exception 'Senha atual incorreta.';
  end if;

  update public.dono_acessos
     set senha_hash = crypt(_nova_senha, gen_salt('bf', 12)),
         tentativas_falhas = 0,
         bloqueado_ate = null,
         updated_at = now()
   where site_id = _site_id;

  -- Mantém somente a sessão atual; as outras precisam entrar com a nova senha
  update public.dono_sessoes
     set revogado_em = now()
   where site_id = _site_id
     and revogado_em is null
     and token_hash <> public._dono_hash_token(_token);

  return true;
end;
$$;

revoke all on function public.dono_trocar_senha(text, text, text, text) from public;
grant execute on function public.dono_trocar_senha(text, text, text, text) to anon, authenticated;

create or replace function public.admin_definir_senha_dono(_site_id uuid, _senha text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  if _senha is null or char_length(_senha) < 10 or octet_length(_senha) > 72 then
    raise exception 'A senha do dono precisa ter pelo menos 10 caracteres.';
  end if;

  if not exists (select 1 from public.sites_gerados s where s.id = _site_id) then
    raise exception 'Site não encontrado.';
  end if;

  insert into public.dono_acessos (site_id, senha_hash)
  values (_site_id, crypt(_senha, gen_salt('bf', 12)))
  on conflict (site_id) do update
    set senha_hash = excluded.senha_hash,
        tentativas_falhas = 0,
        bloqueado_ate = null,
        updated_at = now();

  update public.dono_sessoes
     set revogado_em = now()
   where site_id = _site_id
     and revogado_em is null;

  return true;
end;
$$;

revoke all on function public.admin_definir_senha_dono(uuid, text) from public, anon;
grant execute on function public.admin_definir_senha_dono(uuid, text) to authenticated;

-- =============================================================================
-- 5) ADMIN: revogar sessões do dono e listar auditoria (tela Segurança)
-- =============================================================================
create or replace function public.admin_revogar_sessoes_dono(_site_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _apagadas integer;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  if not exists (select 1 from public.sites_gerados s where s.id = _site_id) then
    raise exception 'Site não encontrado.';
  end if;

  delete from public.dono_sessoes where site_id = _site_id;
  get diagnostics _apagadas = row_count;

  insert into public.auditoria (ator, acao, tabela, registro_id, resumo, hash_ip)
  values (
    coalesce((select auth.uid())::text, 'sistema'),
    'admin_revogar_sessoes_dono',
    'dono_sessoes',
    _site_id::text,
    jsonb_build_object('sessoes_apagadas', _apagadas),
    public._seguranca_hash_ip()
  );

  return true;
end;
$$;

revoke all on function public.admin_revogar_sessoes_dono(uuid) from public, anon;
grant execute on function public.admin_revogar_sessoes_dono(uuid) to authenticated;

-- Array JSON (mais recentes primeiro); resumo sai como texto JSON p/ a tela.
create or replace function public.admin_listar_auditoria(_limite integer default 100)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _limite_saneado integer := least(500, greatest(1, coalesce(_limite, 100)));
  _resultado jsonb;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Acesso restrito a administradores.';
  end if;

  select coalesce(jsonb_agg(item order by criado_em desc, id desc), '[]'::jsonb)
    into _resultado
    from (
      select
        a.id,
        a.criado_em,
        jsonb_build_object(
          'id', a.id,
          'criado_em', a.criado_em,
          'ator', a.ator,
          'acao', a.acao,
          'tabela', a.tabela,
          'registro_id', a.registro_id,
          'resumo', a.resumo::text
        ) as item
      from public.auditoria a
      order by a.criado_em desc, a.id desc
      limit _limite_saneado
    ) recentes;

  return _resultado;
end;
$$;

revoke all on function public.admin_listar_auditoria(integer) from public, anon;
grant execute on function public.admin_listar_auditoria(integer) to authenticated;

-- =============================================================================
-- 12) SEGURANÇA V3 (mesmo conteúdo de supabase-seguranca-v3.sql)
-- =============================================================================
-- =============================================================================
-- VISÃO WEB — SEGURANÇA V3 (incremental, idempotente, sem drop de tabela/dado)
-- Execute no SQL Editor do projeto painel-adm APÓS supabase.sql / v2.
--
-- ATENÇÃO — MFA NO BANCO: ao aplicar este SQL, todo acesso de ADMIN aos
-- dados (tabelas e RPCs admin) passa a exigir sessão aal2 (MFA TOTP
-- verificado). Só a senha (aal1) não lê nem altera nada de admin, nem
-- chamando a API do Supabase direto. O admin precisa ter o autenticador
-- cadastrado ANTES de aplicar; se perder o autenticador, a recuperação é
-- pelo dashboard do Supabase (Authentication > Users > remover o fator
-- MFA do usuário) com a conta dona do projeto — guarde esse acesso.
-- Rotas públicas (/s/:slug, agendamento público, /dono/:slug) e a
-- recuperação de senha NÃO são afetadas.
-- =============================================================================

-- 1) has_role('admin') exige aal2 quando quem chama é o próprio usuário.
--    Isso protege de uma vez: policies RLS de admin E RPCs security
--    definer que checam has_role(auth.uid(),'admin'). Chamadas internas
--    (auth.uid() null, ex.: SQL Editor/service role) mantêm a checagem
--    pura de papel. Papel 'client' não muda.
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
      and (
        _role <> 'admin'
        or _user_id is distinct from (select auth.uid())
        or coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
      )
  );
$$;

revoke all on function public.has_role(uuid, public.app_role) from public;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

-- Helper puro (sem aal) só para a policy restritiva saber se o chamador
-- é admin; não concede acesso a nada por si só.
create or replace function public._eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = 'admin'
  );
$$;

revoke all on function public._eh_admin() from public, anon;
grant execute on function public._eh_admin() to authenticated;

-- 2) Policy RESTRICTIVE de aal2 nas tabelas com acesso admin (defesa em
--    profundidade além do has_role). Não-admin (dono/cliente) não é
--    afetado; anon não entra (policy só para authenticated).
--    user_roles fica fora de propósito: o usuário precisa ler o próprio
--    papel em aal1 para a interface mostrar a tela de MFA.
do $$
declare
  _t text;
begin
  foreach _t in array array[
    'clientes', 'assinaturas', 'agendamentos', 'sites_gerados',
    'servicos_site', 'profissionais_site', 'profissionais',
    'profissional_servicos', 'auditoria',
    'dono_acessos', 'dono_sessoes', 'rate_limits'
  ] loop
    execute format('drop policy if exists %I on public.%I', _t || '_exige_aal2_admin', _t);
    execute format(
      $pol$create policy %I on public.%I as restrictive for all to authenticated
      using (not public._eh_admin() or coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2')
      with check (not public._eh_admin() or coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2')$pol$,
      _t || '_exige_aal2_admin', _t
    );
  end loop;
end
$$;

-- 3) IP confiável para rate limit/auditoria: cf-connecting-ip (posto pela
--    Cloudflare, sobrescreve qualquer valor do cliente) e, na falta dele,
--    o ÚLTIMO IP do x-forwarded-for (anexado pelo proxy mais próximo;
--    o primeiro é o que o cliente pode forjar). Sem header: null.
create or replace function public._seguranca_ip_atual()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  _headers text := current_setting('request.headers', true);
  _h jsonb;
  _ip text;
begin
  if _headers is null or trim(_headers) = '' then
    return null;
  end if;
  begin
    _h := _headers::jsonb;
  exception when others then
    return null;
  end;

  _ip := trim(coalesce(_h ->> 'cf-connecting-ip', _h ->> 'CF-Connecting-IP', ''));
  if _ip = '' then
    _ip := trim(coalesce(_h ->> 'x-forwarded-for', _h ->> 'X-Forwarded-For', ''));
    if _ip <> '' then
      -- último elemento da cadeia
      _ip := trim(split_part(_ip, ',', array_length(string_to_array(_ip, ','), 1)));
    end if;
  end if;

  if _ip = '' or char_length(_ip) > 64 then
    return null;
  end if;
  return _ip;
end;
$$;

revoke all on function public._seguranca_ip_atual() from public, anon, authenticated;

-- 4) Bloqueio de login do dono por site+IP (anti lockout-DoS): tabela sem
--    grant/policy para anon/authenticated; só a RPC dono_login acessa.
create table if not exists public.dono_login_bloqueios (
  site_id uuid not null references public.sites_gerados(id) on delete cascade,
  ip_hash text not null,
  tentativas_falhas integer not null default 0,
  bloqueado_ate timestamptz,
  updated_at timestamptz not null default now(),
  primary key (site_id, ip_hash)
);

alter table public.dono_login_bloqueios enable row level security;
alter table public.dono_login_bloqueios force row level security;
revoke all on table public.dono_login_bloqueios from public, anon, authenticated;

-- Limpa bloqueios globais antigos (modelo anterior travava o site todo).
update public.dono_acessos
   set tentativas_falhas = 0, bloqueado_ate = null
 where bloqueado_ate is not null or tentativas_falhas <> 0;

-- 5) dono_login v3: bloqueio por site+IP + teto global alto por site.
create or replace function public.dono_login(_slug text, _senha text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  _site record;
  _token text;
  _expira timestamptz;
  _ip_hash text := coalesce(public._seguranca_hash_ip(), 'sem-ip');
  _bloq record;
begin
  perform public._rate_limit('dono_login', 10, 3600, '');
  -- Teto global por site (anti força-bruta distribuída). Alto de propósito
  -- para não virar DoS fácil contra o dono legítimo.
  perform public._rate_limit(
    'dono_login_site', 120, 3600,
    lower(trim(left(coalesce(_slug, ''), 40))), false
  );

  if _senha is null or char_length(_senha) = 0 or octet_length(_senha) > 72 then
    return jsonb_build_object('erro', 'Senha incorreta ou acesso não liberado.');
  end if;

  select
    s.id as site_id,
    s.slug,
    s.publicado,
    s.config,
    c.status as cliente_status,
    da.senha_hash,
    da.tentativas_falhas,
    da.bloqueado_ate
    into _site
    from public.sites_gerados s
    join public.clientes c on c.id = s.cliente_id
    join public.dono_acessos da on da.site_id = s.id
   where s.slug = lower(trim(left(coalesce(_slug, ''), 40)))
   limit 1
   for update of da;

  if not found or _site.cliente_status <> 'ativo' then
    -- Custo parecido com o de uma senha errada, sem revelar o motivo
    perform crypt(_senha, '$2a$12$abcdefghijklmnopqrstuuabcdefghijklmnopqrstuvwxyzabcde');
    return jsonb_build_object('erro', 'Senha incorreta ou acesso não liberado.');
  end if;

  -- Bloqueio por site+IP (v3): quem erra 5x trava só o próprio IP;
  -- o dono legítimo em outro IP continua entrando.
  select b.tentativas_falhas, b.bloqueado_ate
    into _bloq
    from public.dono_login_bloqueios b
   where b.site_id = _site.site_id and b.ip_hash = _ip_hash
   for update;
  if found and _bloq.bloqueado_ate is not null and _bloq.bloqueado_ate > now() then
    return jsonb_build_object('erro', 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');
  end if;

  if _site.senha_hash <> crypt(_senha, _site.senha_hash) then
    insert into public.dono_login_bloqueios (site_id, ip_hash, tentativas_falhas, updated_at)
    values (_site.site_id, _ip_hash, 1, now())
    on conflict (site_id, ip_hash) do update
      set tentativas_falhas = public.dono_login_bloqueios.tentativas_falhas + 1,
          updated_at = now()
    returning tentativas_falhas into _bloq;

    if _bloq.tentativas_falhas >= 5 then
      update public.dono_login_bloqueios
         set tentativas_falhas = 0,
             bloqueado_ate = now() + interval '15 minutes',
             updated_at = now()
       where site_id = _site.site_id and ip_hash = _ip_hash;
      insert into public.auditoria (ator, acao, tabela, registro_id, resumo, hash_ip)
      values (
        'publico', 'dono_login_falhas', 'dono_acessos', _site.site_id::text,
        jsonb_build_object(
          'slug', _site.slug,
          'tentativas', 5,
          'bloqueio', 'site+ip',
          'bloqueado_ate', now() + interval '15 minutes'
        ),
        public._seguranca_hash_ip()
      );
      return jsonb_build_object('erro', 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');
    end if;

    return jsonb_build_object('erro', 'Senha incorreta ou acesso não liberado.');
  end if;

  delete from public.dono_login_bloqueios
   where site_id = _site.site_id and ip_hash = _ip_hash;
  update public.dono_acessos
     set tentativas_falhas = 0,
         bloqueado_ate = null,
         ultimo_login_em = now(),
         updated_at = now()
   where site_id = _site.site_id;

  delete from public.dono_sessoes
   where site_id = _site.site_id
     and (expira_em <= now() or revogado_em is not null);

  _token := encode(gen_random_bytes(32), 'hex');
  _expira := now() + interval '12 hours';

  insert into public.dono_sessoes (site_id, token_hash, expira_em)
  values (_site.site_id, public._dono_hash_token(_token), _expira);

  return jsonb_build_object(
    'token', _token,
    'expira_em', _expira,
    'slug', _site.slug,
    'publicado', _site.publicado,
    'nome_negocio', coalesce(nullif(_site.config->>'nomeNegocio', ''), _site.slug),
    'logo', _site.config->'logo'
  );
end;
$$;

revoke all on function public.dono_login(text, text) from public;
grant execute on function public.dono_login(text, text) to anon, authenticated;

-- 6) Storage: fim da listagem pública. O bucket continua público para
--    leitura das fotos por URL direta (/object/public/...), que não passa
--    por policy; SELECT via API (listar) fica só para admin (aal2).
drop policy if exists "site_imagens_public_select" on storage.objects;
drop policy if exists "site_imagens_admin_select" on storage.objects;
create policy "site_imagens_admin_select"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'site-imagens'
    and public.has_role((select auth.uid()), 'admin')
  );

-- 7) Reautenticação antes de excluir: o que o servidor impõe agora é
--    aal2 para qualquer DELETE de admin (has_role + policy restritiva).
--    A confirmação de senha no navegador continua sendo UX (não há como
--    validar a senha do Auth dentro do Postgres sem ler auth.users, o
--    que não fazemos). Limitação documentada: quem já está em aal2 com
--    a sessão aberta pode excluir sem redigitar a senha chamando a API
--    direto — mitigado pelo logout por inatividade do painel e pelo MFA.
