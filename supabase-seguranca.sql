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
