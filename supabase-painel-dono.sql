-- =============================================================================
-- VISÃO WEB — PAINEL DO DONO + CORREÇÃO DE HORÁRIOS LIVRES (incremental)
-- Rode UMA vez no SQL Editor do Supabase (projeto painel-adm).
-- Idempotente: pode rodar de novo sem apagar dados nem quebrar o site público.
-- Contém somente:
--   1) bloqueios pontuais na validação de escala;
--   2) núcleos internos de status/remarcação compartilhados admin/dono
--      (as RPCs admin continuam iguais por fora);
--   3) get_horarios_livres corrigida (commit 92a4a93, ainda não rodada);
--   4) tabelas dono_acessos/dono_sessoes + RPCs do painel do dono e do admin.
-- =============================================================================

-- 1) Escala com bloqueios pontuais do painel do dono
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


-- 2) Status/remarcação: núcleo interno + RPC admin (comportamento igual)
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


-- 3) Horários livres corrigidos (Qualquer profissional)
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
