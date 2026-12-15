-- =============================================================================
-- VISÃO WEB — SUÍTE DE TESTES DE ISOLAMENTO E SEGURANÇA (Camada 3)
-- Execute no SQL Editor do Supabase (ou psql) APÓS executar supabase.sql.
-- Roda inteiramente dentro de BEGIN ... ROLLBACK para não sujar seu banco.
-- =============================================================================

begin;

do $$
declare
  v_admin_id uuid := '11111111-1111-1111-1111-111111111111';
  v_client_a_id uuid := '22222222-2222-2222-2222-222222222222';
  v_client_b_id uuid := '33333333-3333-3333-3333-333333333333';
  v_no_role_id uuid := '44444444-4444-4444-4444-444444444444';

  v_cli_a_id uuid;
  v_cli_b_id uuid;
  v_site_a_id uuid;
  v_site_b_id uuid;
  v_site_clinica_id uuid;
  v_site_salao_id uuid;
  v_count integer;
  v_status text;
  v_cfg jsonb;
  v_suspended_at timestamptz;
  v_blocked boolean;
  v_site_ag_id uuid;
  v_data_util date;
  v_ini_0800 timestamptz;
  v_ini_0820 timestamptz;
  v_ini_0830 timestamptz;
  v_ini_1000 timestamptz;
  v_ini_1040 timestamptz;
  v_ini_1120 timestamptz;
  v_ini_1400 timestamptz;
  v_ag_res jsonb;
  v_codigo_ag text;
  v_prof1_id uuid;
  v_prof2_id uuid;
  v_prof_pub_cod text;
  v_site_eq_id uuid;
  v_ag_id uuid;
  v_res_json jsonb;
  -- Segurança v2 (seções x/y/z)
  v_seg_msg text;
  v_seg_i integer;
  v_seg_token_a text;
  v_seg_cli_c_id uuid;
  v_seg_site_b_id uuid;
  v_seg_tabela text;
begin
  -- ---------------------------------------------------------------------------
  -- SETUP DE FIXTURES (como owner/postgres antes de trocar de role)
  -- ---------------------------------------------------------------------------
  insert into auth.users (id, email, aud, role, created_at, updated_at)
  values
    (v_admin_id, 'admin-test@visaoweb.local', 'authenticated', 'authenticated', now(), now()),
    (v_client_a_id, 'client-a@visaoweb.local', 'authenticated', 'authenticated', now(), now()),
    (v_client_b_id, 'client-b@visaoweb.local', 'authenticated', 'authenticated', now(), now()),
    (v_no_role_id, 'sem-papel@visaoweb.local', 'authenticated', 'authenticated', now(), now())
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values
    (v_admin_id, 'admin'),
    (v_client_a_id, 'client'),
    (v_client_b_id, 'client')
  on conflict (user_id, role) do nothing;

  insert into public.clientes (user_id, owner_id, nome, site_url, whatsapp, endereco, valor_mensal, status)
  values (v_admin_id, v_client_a_id, 'Barbearia Alfa', 'https://alfa-teste.com.br', '(11) 99999-1111', 'Rua A, 10', 80.00, 'ativo')
  returning id into v_cli_a_id;

  insert into public.clientes (user_id, owner_id, nome, site_url, whatsapp, endereco, valor_mensal, status, suspension_reason)
  values (v_admin_id, v_client_b_id, 'Studio Beta', 'https://beta-teste.com.br', '(11) 99999-2222', 'Rua B, 20', 200.00, 'suspenso', 'Inadimplência teste')
  returning id into v_cli_b_id;

  insert into public.assinaturas (cliente_id, mes, valor, pago)
  values
    (v_cli_a_id, '2026-12-01', 80.00, true),
    (v_cli_b_id, '2026-12-01', 200.00, false);

  insert into public.agendamentos (cliente_id, nome_contato, telefone, data_hora, observacao)
  values
    (v_cli_a_id, 'João', '11988887777', now() + interval '1 day', 'Corte'),
    (v_cli_b_id, 'Maria', '11977776666', now() + interval '1 day', 'Escova');

  insert into public.sites_gerados (cliente_id, user_id, slug, template_id, template_version, config, publicado)
  values
    (v_cli_a_id, v_admin_id, 'alfa-barbearia', 'barbearia', 1, '{"nomeNegocio":"Barbearia Alfa","corPrincipal":"#1e3a5f"}'::jsonb, true)
  returning id into v_site_a_id;

  insert into public.sites_gerados (cliente_id, user_id, slug, template_id, template_version, config, publicado)
  values
    (v_cli_b_id, v_admin_id, 'beta-studio', 'academia', 1, '{"nomeNegocio":"Studio Beta","corPrincipal":"#0f172a"}'::jsonb, true)
  returning id into v_site_b_id;

  insert into public.sites_gerados (cliente_id, user_id, slug, template_id, template_version, config, publicado)
  values
    (v_cli_a_id, v_admin_id, 'alfa-rascunho', 'loja-virtual', 1, '{"nomeNegocio":"Alfa Rascunho"}'::jsonb, false);

  -- IP simulado (header que o PostgREST expõe) para o rate limit da
  -- Segurança v2 contar por IP de teste, e não no balde compartilhado
  -- 'sem-ip'. Troca de IP antes das seções (r)/(t) porque criar_agendamento
  -- tem limite de 5 sucessos/hora por IP e a suíte cria mais que isso.
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.10"}', true);

  -- ---------------------------------------------------------------------------
  -- (a) TESTE ANON: nenhum acesso direto às tabelas; Gate retorna só status
  -- ---------------------------------------------------------------------------
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);

  v_blocked := false;
  begin
    perform count(*) from public.clientes;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (a): anon conseguiu consultar public.clientes';
  end if;

  v_blocked := false;
  begin
    insert into public.clientes (nome, site_url, whatsapp, valor_mensal)
    values ('Invasor', 'https://invasor.com', '11999999999', 100);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (a): anon conseguiu inserir em public.clientes';
  end if;

  select status into v_status from public.get_site_status('HTTPS://WWW.ALFA-TESTE.COM.BR/');
  if v_status is distinct from 'ativo' then
    raise exception 'FALHA (a): get_site_status deveria retornar ativo, retornou %', v_status;
  end if;

  select count(*), max(status) into v_count, v_status from public.get_site_status('nao-existe-xyz.com.br');
  if v_count <> 1 or v_status is not null then
    raise exception 'FALHA (a): get_site_status deve retornar 1 linha NULL para domínio inexistente';
  end if;
  raise notice 'PASSOU (a): anon bloqueado em todas as tabelas e RPC Gate retorna formato uniforme.';

  -- ---------------------------------------------------------------------------
  -- (b) TESTE ISOLAMENTO CLIENTE A -> CLIENTE B
  -- ---------------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_client_a_id, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.clientes where id = v_cli_b_id;
  if v_count <> 0 then
    raise exception 'FALHA (b): Cliente A leu registro do Cliente B em clientes';
  end if;

  select count(*) into v_count from public.assinaturas where cliente_id = v_cli_b_id;
  if v_count <> 0 then
    raise exception 'FALHA (b): Cliente A leu assinatura do Cliente B';
  end if;

  select count(*) into v_count from public.agendamentos where cliente_id = v_cli_b_id;
  if v_count <> 0 then
    raise exception 'FALHA (b): Cliente A leu agendamentos do Cliente B';
  end if;

  v_blocked := false;
  begin
    insert into public.agendamentos (cliente_id, nome_contato, telefone, data_hora)
    values (v_cli_b_id, 'Teste Cruzado', '11999990000', now());
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (b): Cliente A conseguiu inserir agendamento no Cliente B';
  end if;
  raise notice 'PASSOU (b): isolamento horizontal entre clientes verificado.';

  -- ---------------------------------------------------------------------------
  -- (c) TESTE ESCALAÇÃO DE PRIVILÉGIO DO CLIENTE
  -- ---------------------------------------------------------------------------
  v_blocked := false;
  begin
    insert into public.user_roles (user_id, role) values (v_client_a_id, 'admin');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (c): Cliente A conseguiu inserir admin em user_roles';
  end if;

  v_blocked := false;
  begin
    update public.clientes set valor_mensal = 0.00 where id = v_cli_a_id;
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (c): Cliente A conseguiu alterar valor_mensal';
  end if;

  v_blocked := false;
  begin
    update public.clientes set status = 'suspenso' where id = v_cli_a_id;
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (c): Cliente A conseguiu alterar status';
  end if;

  -- Atualização permitida (whatsapp) com site ativo deve funcionar
  update public.clientes set whatsapp = '(11) 98888-1111' where id = v_cli_a_id;
  raise notice 'PASSOU (c): escalação de papel e edição de colunas sensíveis bloqueadas.';

  -- ---------------------------------------------------------------------------
  -- (d) TESTE CLIENTE SUSPENSO BLOQUEADO PARA ESCRITA/OPERAÇÃO
  -- ---------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_client_b_id, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.agendamentos where cliente_id = v_cli_b_id;
  if v_count <> 0 then
    raise exception 'FALHA (d): Cliente suspenso conseguiu ler agendamentos';
  end if;

  v_blocked := false;
  begin
    insert into public.agendamentos (cliente_id, nome_contato, telefone, data_hora)
    values (v_cli_b_id, 'Bloqueado', '11999990000', now());
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (d): Cliente suspenso conseguiu criar agendamento';
  end if;

  update public.clientes set whatsapp = '(11) 90000-0000' where id = v_cli_b_id;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FALHA (d): Cliente suspenso conseguiu atualizar whatsapp';
  end if;
  raise notice 'PASSOU (d): cliente suspenso bloqueado no banco.';

  -- ---------------------------------------------------------------------------
  -- (e) TESTE ADMIN: lê tudo, suspende, reativa (limpa suspended_at) e exclui
  -- ---------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  select count(*) into v_count from public.clientes where id in (v_cli_a_id, v_cli_b_id);
  if v_count <> 2 then
    raise exception 'FALHA (e): Admin não enxergou ambos os clientes';
  end if;

  update public.clientes set status = 'suspenso', suspension_reason = 'Teste' where id = v_cli_a_id;
  select suspended_at into v_suspended_at from public.clientes where id = v_cli_a_id;
  if v_suspended_at is null then
    raise exception 'FALHA (e): suspended_at não foi preenchido ao suspender';
  end if;

  update public.clientes set status = 'ativo' where id = v_cli_a_id;
  select suspended_at into v_suspended_at from public.clientes where id = v_cli_a_id;
  if v_suspended_at is not null then
    raise exception 'FALHA (e): suspended_at não foi limpo ao reativar';
  end if;

  -- ---------------------------------------------------------------------------
  -- (f) TESTE CONSTRAINTS DE INTEGRIDADE NO BANCO
  -- ---------------------------------------------------------------------------
  v_blocked := false;
  begin
    insert into public.clientes (nome, site_url, whatsapp, valor_mensal)
    values ('Negativo', 'https://ok.com', '11999999999', -10);
  exception when check_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (f): aceitou valor_mensal negativo';
  end if;

  v_blocked := false;
  begin
    insert into public.clientes (nome, site_url, whatsapp, valor_mensal)
    values ('XSS', 'javascript:alert(1)', '11999999999', 100);
  exception when check_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (f): aceitou site_url javascript:';
  end if;
  raise notice 'PASSOU (e)+(f): fluxo admin e constraints de integridade validados.';

  -- ---------------------------------------------------------------------------
  -- (g) TESTE USUÁRIO AUTENTICADO SEM NENHUM PAPEL EM user_roles
  -- ---------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_no_role_id, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.clientes;
  if v_count <> 0 then
    raise exception 'FALHA (g): usuário sem papel enxergou clientes';
  end if;

  select count(*) into v_count from public.assinaturas;
  if v_count <> 0 then
    raise exception 'FALHA (g): usuário sem papel enxergou assinaturas';
  end if;

  select count(*) into v_count from public.agendamentos;
  if v_count <> 0 then
    raise exception 'FALHA (g): usuário sem papel enxergou agendamentos';
  end if;

  select count(*) into v_count from public.user_roles;
  if v_count <> 0 then
    raise exception 'FALHA (g): usuário sem papel enxergou user_roles';
  end if;

  v_blocked := false;
  begin
    insert into public.clientes (nome, site_url, whatsapp, valor_mensal)
    values ('Sem Papel', 'https://sempapel.com', '11999999999', 100);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (g): usuário sem papel conseguiu inserir cliente';
  end if;

  raise notice 'PASSOU (g): usuário autenticado sem papel não vê e não altera nada.';

  -- ---------------------------------------------------------------------------
  -- (h) TESTE ANON EM sites_gerados E RPC get_site_publico (ativo, suspenso, rascunho)
  -- ---------------------------------------------------------------------------
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);

  v_blocked := false;
  begin
    perform count(*) from public.sites_gerados;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (h): anon conseguiu consultar public.sites_gerados';
  end if;

  select cliente_status, config into v_status, v_cfg
  from public.get_site_publico('alfa-barbearia');
  if v_status is distinct from 'ativo' or v_cfg is null then
    raise exception 'FALHA (h): get_site_publico deveria retornar config para site ativo';
  end if;

  -- Cliente suspenso: NÃO pode vazar config!
  select cliente_status, config into v_status, v_cfg
  from public.get_site_publico('beta-studio');
  if v_status is distinct from 'suspenso' or v_cfg is not null then
    raise exception 'FALHA (h): get_site_publico vazou config para cliente suspenso ou não retornou suspenso';
  end if;

  -- Rascunho e inexistente devem retornar 0 linhas (idênticos)
  select count(*) into v_count from public.get_site_publico('alfa-rascunho');
  if v_count <> 0 then
    raise exception 'FALHA (h): rascunho apareceu em get_site_publico';
  end if;

  select count(*) into v_count from public.get_site_publico('slug-inexistente-999');
  if v_count <> 0 then
    raise exception 'FALHA (h): slug inexistente retornou linha em get_site_publico';
  end if;
  raise notice 'PASSOU (h): sites_gerados bloqueado para anon e get_site_publico protege suspensos/rascunhos.';

  -- ---------------------------------------------------------------------------
  -- (i) TESTE ISOLAMENTO EM sites_gerados (Cliente A x B e sem papel)
  -- ---------------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_client_a_id, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.sites_gerados where id = v_site_b_id;
  if v_count <> 0 then
    raise exception 'FALHA (i): Cliente A leu site do Cliente B em sites_gerados';
  end if;

  v_blocked := false;
  begin
    insert into public.sites_gerados (cliente_id, slug, template_id, config)
    values (v_cli_a_id, 'site-cliente-api', 'barbearia', '{}'::jsonb);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (i): cliente não-admin conseguiu inserir em sites_gerados';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_no_role_id, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.sites_gerados;
  if v_count <> 0 then
    raise exception 'FALHA (i): usuário sem papel enxergou sites_gerados';
  end if;
  raise notice 'PASSOU (i): isolamento horizontal e escrita restrita a admin em sites_gerados.';

  -- ---------------------------------------------------------------------------
  -- (j) TESTE CONSTRAINTS DE sites_gerados (slug reservado, formato, template, duplicado)
  -- ---------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  v_blocked := false;
  begin
    insert into public.sites_gerados (cliente_id, slug, template_id, config)
    values (v_cli_a_id, 'admin', 'barbearia', '{}'::jsonb);
  exception when check_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (j): aceitou slug reservado admin';
  end if;

  v_blocked := false;
  begin
    insert into public.sites_gerados (cliente_id, slug, template_id, config)
    values (v_cli_a_id, 'slug-ok', 'template-fake', '{}'::jsonb);
  exception when check_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (j): aceitou template_id inválido';
  end if;

  v_blocked := false;
  begin
    insert into public.sites_gerados (cliente_id, slug, template_id, config)
    values (v_cli_b_id, 'alfa-barbearia', 'barbearia', '{}'::jsonb);
  exception when unique_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (j): aceitou slug duplicado';
  end if;

  -- (k) Edição isolada no site A não altera site B
  update public.sites_gerados
  set config = '{"nomeNegocio":"Barbearia Alfa Atualizada"}'::jsonb
  where id = v_site_a_id;

  select config into v_cfg from public.sites_gerados where id = v_site_b_id;
  if v_cfg->>'nomeNegocio' is distinct from 'Studio Beta' then
    raise exception 'FALHA (k): atualização no site A afetou site B';
  end if;
  raise notice 'PASSOU (j)+(k): constraints de sites_gerados e isolamento entre registros validados.';

  -- ---------------------------------------------------------------------------
  -- (l) TESTE TRIGGER servicos_site + TRAVA GIST DE INTERVALOS [inicio, fim)
  -- ---------------------------------------------------------------------------
  v_cfg := jsonb_build_object(
    'nomeNegocio', 'Barbearia Agenda Teste',
    'servicos', jsonb_build_array(
      jsonb_build_object('id', 'corte', 'nome', 'Corte', 'duracao_min', 40, 'intervalo_min', 0, 'preco', 55),
      jsonb_build_object('id', 'barba', 'nome', 'Barba', 'duracao_min', 20, 'intervalo_min', 0, 'preco', 35),
      jsonb_build_object('id', 'rapido', 'nome', 'Sobrancelha', 'duracao_min', 30, 'intervalo_min', 0, 'preco', 25)
    ),
    'horarios', jsonb_build_array(
      jsonb_build_object('dia', 'Segunda', 'aberto', true, 'abre', '08:00', 'fecha', '18:00'),
      jsonb_build_object('dia', 'Terça', 'aberto', true, 'abre', '08:00', 'fecha', '18:00'),
      jsonb_build_object('dia', 'Quarta', 'aberto', true, 'abre', '08:00', 'fecha', '18:00'),
      jsonb_build_object('dia', 'Quinta', 'aberto', true, 'abre', '08:00', 'fecha', '18:00'),
      jsonb_build_object('dia', 'Sexta', 'aberto', true, 'abre', '08:00', 'fecha', '18:00'),
      jsonb_build_object('dia', 'Sábado', 'aberto', true, 'abre', '08:00', 'fecha', '18:00'),
      jsonb_build_object('dia', 'Domingo', 'aberto', false, 'abre', '', 'fecha', '')
    ),
    'agenda', jsonb_build_object(
      'ativa', true,
      'passo_min', 10,
      'intervalo_entre_min', 0,
      'antecedencia_min', 0,
      'limite_dias', 30,
      'pausas', jsonb_build_array(jsonb_build_object('inicio', '12:00', 'fim', '13:00')),
      'dias_bloqueados', '[]'::jsonb,
      'profissionais', jsonb_build_array(jsonb_build_object('id', 'prof-1', 'nome', 'Carlos'))
    )
  );

  insert into public.sites_gerados (cliente_id, user_id, slug, template_id, template_version, config, publicado)
  values (v_cli_a_id, v_admin_id, 'barbearia-agenda-teste', 'barbearia', 1, v_cfg, true)
  returning id into v_site_ag_id;

  select count(*) into v_count from public.servicos_site where site_id = v_site_ag_id;
  if v_count <> 3 then
    raise exception 'FALHA (l): servicos_site deveria ter 3 serviços sincronizados, encontrou %', v_count;
  end if;

  -- Próxima segunda-feira (sempre dia útil aberto) em America/Sao_Paulo
  v_data_util := ((now() at time zone 'America/Sao_Paulo')::date) + 1;
  while extract(dow from v_data_util) = 0 loop
    v_data_util := v_data_util + 1;
  end loop;

  v_ini_0800 := ((v_data_util::text || ' 08:00:00')::timestamp at time zone 'America/Sao_Paulo');
  v_ini_0820 := ((v_data_util::text || ' 08:20:00')::timestamp at time zone 'America/Sao_Paulo');
  v_ini_0830 := ((v_data_util::text || ' 08:30:00')::timestamp at time zone 'America/Sao_Paulo');
  v_ini_1000 := ((v_data_util::text || ' 10:00:00')::timestamp at time zone 'America/Sao_Paulo');
  v_ini_1040 := ((v_data_util::text || ' 10:40:00')::timestamp at time zone 'America/Sao_Paulo');
  v_ini_1120 := ((v_data_util::text || ' 11:20:00')::timestamp at time zone 'America/Sao_Paulo');
  v_ini_1400 := ((v_data_util::text || ' 14:00:00')::timestamp at time zone 'America/Sao_Paulo');

  select id into v_prof1_id
    from public.profissionais
    where site_id = v_site_ag_id and codigo_publico = 'prof-1'
    limit 1;

  if v_prof1_id is null then
    raise exception 'FALHA (l): trigger não migrou prof-1 para public.profissionais';
  end if;

  -- Inserção direta ocupando [08:00, 08:30)
  insert into public.agendamentos (
    site_id, cliente_id, profissional_id, profissional_nome, nome_cliente, nome_contato, telefone,
    duracao_total_min, preco_total, inicio, fim, data_hora, status
  )
  values (
    v_site_ag_id, v_cli_a_id, v_prof1_id, 'Carlos', 'Cliente 1', 'Cliente 1', '11999990001',
    30, 25, v_ini_0800, v_ini_0830, v_ini_0800, 'confirmado'
  );

  -- Sobreposição às 08:20..08:50 deve falhar pela trava GIST
  v_blocked := false;
  begin
    insert into public.agendamentos (
      site_id, cliente_id, profissional_id, profissional_nome, nome_cliente, nome_contato, telefone,
      duracao_total_min, preco_total, inicio, fim, data_hora, status
    )
    values (
      v_site_ag_id, v_cli_a_id, v_prof1_id, 'Carlos', 'Invasor', 'Invasor', '11999990002',
      30, 25, v_ini_0820, v_ini_0820 + interval '30 minutes', v_ini_0820, 'confirmado'
    );
  exception when exclusion_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (l): GIST permitiu sobreposição [08:00,08:30) com [08:20,08:50)';
  end if;

  -- Fronteira exata às 08:30 deve ser ACEITA ([08:00, 08:30) não colide com [08:30, 09:10))
  insert into public.agendamentos (
    site_id, cliente_id, profissional_id, profissional_nome, nome_cliente, nome_contato, telefone,
    duracao_total_min, preco_total, inicio, fim, data_hora, status
  )
  values (
    v_site_ag_id, v_cli_a_id, v_prof1_id, 'Carlos', 'Cliente 2', 'Cliente 2', '11999990003',
    40, 55, v_ini_0830, v_ini_0830 + interval '40 minutes', v_ini_0830, 'confirmado'
  );
  raise notice 'PASSOU (l): servicos_site sincronizado e trava GIST bloqueia sobreposição mas libera 08:30 exato.';

  -- ---------------------------------------------------------------------------
  -- (m) TESTE get_horarios_livres (anon, bloqueado se suspenso, ignora ocupados)
  -- ---------------------------------------------------------------------------
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);

  select count(*) into v_count
    from public.get_horarios_livres('barbearia-agenda-teste', v_data_util, array['corte'], 'prof-1')
    where hora in ('08:00', '08:10', '08:20', '08:30', '09:00', '11:40');
  if v_count <> 0 then
    raise exception 'FALHA (m): get_horarios_livres ofereceu horário ocupado ou invadindo pausa de almoço';
  end if;

  select count(*) into v_count
    from public.get_horarios_livres('barbearia-agenda-teste', v_data_util, array['corte'], 'prof-1')
    where hora = '09:10';
  if v_count <> 1 then
    raise exception 'FALHA (m): get_horarios_livres deveria liberar 09:10 após corte [08:30, 09:10)';
  end if;

  select count(*) into v_count
    from public.get_horarios_livres('beta-studio', v_data_util, array['corte'], null);
  if v_count <> 0 then
    raise exception 'FALHA (m): site de cliente suspenso retornou horários livres';
  end if;
  raise notice 'PASSOU (m): get_horarios_livres calcula intervalos livres, respeita pausa e protege suspensos.';

  -- ---------------------------------------------------------------------------
  -- (n) TESTE criar_agendamento_publico (combo 60 min no banco + limite 3 ativos)
  -- ---------------------------------------------------------------------------
  select agendamento, codigo_cancelamento
    into v_ag_res, v_codigo_ag
    from public.criar_agendamento_publico(
      'barbearia-agenda-teste',
      array['corte', 'barba'],
      v_ini_1000,
      'Cliente Combo',
      '11988881111',
      'prof-1',
      'Sem navalha'
    );

  if (v_ag_res->>'duracao_total_min')::integer <> 60 or (v_ag_res->>'preco_total')::numeric <> 90 then
    raise exception 'FALHA (n): combo corte+barba deveria calcular 60 min e R$ 90 no banco, veio %', v_ag_res;
  end if;

  -- Conflito dentro de [10:00, 11:00) às 10:40 deve falhar com 23P01
  v_blocked := false;
  begin
    perform * from public.criar_agendamento_publico(
      'barbearia-agenda-teste',
      array['rapido'],
      v_ini_1040,
      'Conflito',
      '11988882222',
      'prof-1',
      ''
    );
  exception when sqlstate '23P01' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (n): criar_agendamento_publico não bloqueou colisão às 10:40 com código 23P01';
  end if;

  -- Mais 2 agendamentos para o mesmo telefone (total 3 ativos)
  perform * from public.criar_agendamento_publico(
    'barbearia-agenda-teste', array['rapido'], v_ini_1120, 'Cliente Combo', '11988881111', 'prof-1', ''
  );
  perform * from public.criar_agendamento_publico(
    'barbearia-agenda-teste', array['rapido'], v_ini_1400, 'Cliente Combo', '11988881111', 'prof-1', ''
  );

  -- 4º agendamento futuro ativo para o mesmo telefone deve ser barrado
  v_blocked := false;
  begin
    perform * from public.criar_agendamento_publico(
      'barbearia-agenda-teste',
      array['rapido'],
      v_ini_1400 + interval '1 hour',
      'Cliente Combo',
      '11988881111',
      'prof-1',
      ''
    );
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (n): permitiu 4º agendamento futuro ativo para o mesmo telefone';
  end if;
  raise notice 'PASSOU (n): duração autoritativa, erro 23P01 e limite anti-abuso de 3 agendamentos validados.';

  -- ---------------------------------------------------------------------------
  -- (o) TESTE cancelar_agendamento_publico LIBERA O INTERVALO IMMEDIATAMENTE
  -- ---------------------------------------------------------------------------
  v_ag_res := public.cancelar_agendamento_publico('barbearia-agenda-teste', v_codigo_ag);
  if (v_ag_res->>'status') is distinct from 'cancelado' then
    raise exception 'FALHA (o): cancelar_agendamento_publico não alterou status para cancelado';
  end if;

  select count(*) into v_count
    from public.get_horarios_livres('barbearia-agenda-teste', v_data_util, array['corte'], 'prof-1')
    where hora = '10:00';
  if v_count <> 1 then
    raise exception 'FALHA (o): horário 10:00 não foi liberado após cancelamento';
  end if;
  raise notice 'PASSOU (o): cancelamento por código libera imediatamente o intervalo [10:00, 11:00).';

  -- ---------------------------------------------------------------------------
  -- (p) TESTE TEMPLATE CLINICA E POLÍTICAS RLS DO BUCKET site-imagens
  -- ---------------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  insert into public.sites_gerados (cliente_id, user_id, slug, template_id, template_version, config, publicado)
  values (
    v_cli_a_id,
    v_admin_id,
    'odontoprime-teste',
    'clinica',
    1,
    jsonb_build_object('nomeNegocio', 'OdontoPrime Teste', 'servicos', '[]'::jsonb, 'horarios', '[]'::jsonb),
    true
  )
  returning id into v_site_clinica_id;

  -- Anon não pode enviar arquivo para o Storage
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  v_blocked := false;
  begin
    insert into storage.objects (bucket_id, name)
    values ('site-imagens', v_site_clinica_id::text || '/anon_invalido.webp');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (p): anon conseguiu inserir em storage.objects';
  end if;

  -- Cliente comum não pode enviar arquivo para o Storage
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_client_a_id, 'role', 'authenticated')::text, true);
  v_blocked := false;
  begin
    insert into storage.objects (bucket_id, name)
    values ('site-imagens', v_site_clinica_id::text || '/cliente_invalido.webp');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (p): cliente conseguiu inserir em storage.objects';
  end if;

  -- Admin não pode inserir fora da pasta UUID de um site existente
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_blocked := false;
  begin
    insert into storage.objects (bucket_id, name)
    values ('site-imagens', 'pasta-inexistente/foto_invalida.webp');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (p): admin conseguiu inserir em pasta inexistente no Storage';
  end if;

  -- Admin consegue inserir na pasta UUID de um site existente com extensão permitida
  insert into storage.objects (bucket_id, name)
  values ('site-imagens', v_site_clinica_id::text || '/foto_teste_01.webp');

  raise notice 'PASSOU (p): template clinica e isolamento RLS do bucket site-imagens validados.';

  -- ---------------------------------------------------------------------------
  -- (q) TESTE COORDENADAS DO MAPA (nulos por padrão, faixa Brasil e isolamento)
  -- ---------------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  -- Valores nulos por padrão funcionam sem erro
  update public.clientes
    set cidade = null, uf = null, latitude = null, longitude = null
    where id = v_cli_a_id;

  -- Coordenada válida (Jequeri - MG) funciona
  update public.clientes
    set cidade = 'Jequeri', uf = 'MG', latitude = -20.4558, longitude = -42.6658
    where id = v_cli_a_id;

  -- Latitude fora da faixa do Brasil (-35..6) deve falhar
  v_blocked := false;
  begin
    insert into public.clientes (nome, site_url, whatsapp, valor_mensal, cidade, uf, latitude, longitude)
    values ('Fora Lat', 'https://foralat.com', '31999991111', 100, 'Jequeri', 'MG', 25.0, -42.48);
  exception when check_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (q): aceitou latitude fora da faixa do Brasil (-35 a 6)';
  end if;

  -- Longitude fora da faixa do Brasil (-75..-33) deve falhar
  v_blocked := false;
  begin
    insert into public.clientes (nome, site_url, whatsapp, valor_mensal, cidade, uf, latitude, longitude)
    values ('Fora Lng', 'https://foralng.com', '31999991111', 100, 'Jequeri', 'MG', -20.42, -10.0);
  exception when check_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (q): aceitou longitude fora da faixa do Brasil (-75 a -33)';
  end if;

  -- Cliente comum não consegue alterar sua própria localização/coordenadas
  perform set_config('request.jwt.claims', json_build_object('sub', v_client_a_id, 'role', 'authenticated')::text, true);
  v_blocked := false;
  begin
    update public.clientes set latitude = -23.5505, longitude = -46.6333 where id = v_cli_a_id;
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (q): cliente não-admin conseguiu alterar latitude/longitude';
  end if;

  raise notice 'PASSOU (q): checks de faixa geográfica, nulos padrão e RLS de coordenadas validados.';

  -- ---------------------------------------------------------------------------
  -- (r) TESTE MODELO SALÃO + ALOCAÇÃO "QUALQUER PROFISSIONAL" NO BANCO
  -- ---------------------------------------------------------------------------
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.11"}', true);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  v_cfg := jsonb_build_object(
    'nomeNegocio', 'Studio Flor Teste',
    'servicos', jsonb_build_array(
      jsonb_build_object('id', 'salao-1', 'nome', 'Alongamento de Unhas', 'duracao_min', 90, 'intervalo_min', 0, 'preco', 140),
      jsonb_build_object('id', 'salao-2', 'nome', 'Manicure e Pedicure', 'duracao_min', 45, 'intervalo_min', 0, 'preco', 49.90),
      jsonb_build_object('id', 'salao-3', 'nome', 'Design de Sobrancelhas', 'duracao_min', 40, 'intervalo_min', 0, 'preco', 39.90),
      jsonb_build_object('id', 'salao-4', 'nome', 'Maquiagem Profissional', 'duracao_min', 60, 'intervalo_min', 0, 'preco', 99.90)
    ),
    'horarios', jsonb_build_array(
      jsonb_build_object('dia', 'Segunda', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
      jsonb_build_object('dia', 'Terça', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
      jsonb_build_object('dia', 'Quarta', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
      jsonb_build_object('dia', 'Quinta', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
      jsonb_build_object('dia', 'Sexta', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
      jsonb_build_object('dia', 'Sábado', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
      jsonb_build_object('dia', 'Domingo', 'aberto', false, 'abre', '', 'fecha', '')
    ),
    'agenda', jsonb_build_object(
      'ativa', true,
      'passo_min', 15,
      'intervalo_entre_min', 0,
      'antecedencia_min', 0,
      'limite_dias', 30,
      'pausas', '[]'::jsonb,
      'dias_bloqueados', '[]'::jsonb,
      'profissionais', jsonb_build_array(
        jsonb_build_object('id', 'salao-p1', 'nome', 'Profissional 1'),
        jsonb_build_object('id', 'salao-p2', 'nome', 'Profissional 2')
      )
    )
  );

  insert into public.sites_gerados (cliente_id, user_id, slug, template_id, template_version, config, publicado)
  values (v_cli_a_id, v_admin_id, 'studio-flor-teste', 'salao', 1, v_cfg, true)
  returning id into v_site_salao_id;

  select count(*) into v_count from public.servicos_site where site_id = v_site_salao_id;
  if v_count <> 4 then
    raise exception 'FALHA (r): salao deveria sincronizar 4 serviços, encontrou %', v_count;
  end if;

  select count(*) into v_count from public.profissionais where site_id = v_site_salao_id and excluido_em is null;
  if v_count <> 2 then
    raise exception 'FALHA (r): salao deveria sincronizar 2 profissionais em public.profissionais, encontrou %', v_count;
  end if;

  -- Como anônimo, agenda 2 atendimentos no mesmo horário 08:00 usando 'qualquer'
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);

  select agendamento into v_ag_res
    from public.criar_agendamento_publico('studio-flor-teste', array['salao-2'], v_ini_0800, 'Cliente A', '31999990001', 'qualquer', '');
  if v_ag_res->>'profissional_id' is distinct from 'salao-p1' then
    raise exception 'FALHA (r): esperado salao-p1 na 1a reserva qualquer, veio %', v_ag_res->>'profissional_id';
  end if;

  -- Com 1 profissional ocupada, 08:00 continua livre para 'qualquer'
  select count(*) into v_count
    from public.get_horarios_livres('studio-flor-teste', v_data_util, array['salao-2'], 'qualquer')
    where hora = '08:00';
  if v_count <> 1 then
    raise exception 'FALHA (r): 08:00 deveria seguir livre com 1 das 2 profissionais disponível';
  end if;

  select agendamento into v_ag_res
    from public.criar_agendamento_publico('studio-flor-teste', array['salao-2'], v_ini_0800, 'Cliente B', '31999990002', null, '');
  if v_ag_res->>'profissional_id' is distinct from 'salao-p2' then
    raise exception 'FALHA (r): esperado salao-p2 na 2a reserva qualquer, veio %', v_ag_res->>'profissional_id';
  end if;

  -- Agora ambas ocupadas em [08:00, 08:45): 08:00 some e 3a reserva falha com 23P01
  select count(*) into v_count
    from public.get_horarios_livres('studio-flor-teste', v_data_util, array['salao-2'], null)
    where hora = '08:00';
  if v_count <> 0 then
    raise exception 'FALHA (r): 08:00 deveria estar esgotado após ocupar ambas as profissionais';
  end if;

  v_blocked := false;
  begin
    perform * from public.criar_agendamento_publico(
      'studio-flor-teste', array['salao-2'], v_ini_0800, 'Cliente C', '31999990003', 'qualquer', ''
    );
  exception when sqlstate '23P01' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (r): permitiu 3a reserva em 08:00 mesmo com todas as profissionais ocupadas';
  end if;

  raise notice 'PASSOU (r): modelo salao, sincronização e alocação automática de Qualquer profissional validados.';

  -- ---------------------------------------------------------------------------
  -- (s) TESTE ISOLAMENTO MULTI-TENANT E IDOR EM PROFISSIONAIS
  -- ---------------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  insert into public.sites_gerados (cliente_id, user_id, slug, template_id, template_version, config, publicado)
  values (
    v_cli_a_id,
    v_admin_id,
    'salao-equipe-sec',
    'salao',
    1,
    jsonb_build_object(
      'nomeNegocio', 'Salão Equipe Segurança',
      'servicos', jsonb_build_array(
        jsonb_build_object('id', 'srv-unha', 'nome', 'Unha em Gel', 'duracao_min', 60, 'intervalo_min', 0, 'preco', 33.33),
        jsonb_build_object('id', 'srv-sobr', 'nome', 'Sobrancelha', 'duracao_min', 30, 'intervalo_min', 0, 'preco', 40.00)
      ),
      'horarios', jsonb_build_array(
        jsonb_build_object('dia', 'Segunda', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
        jsonb_build_object('dia', 'Terça', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
        jsonb_build_object('dia', 'Quarta', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
        jsonb_build_object('dia', 'Quinta', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
        jsonb_build_object('dia', 'Sexta', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
        jsonb_build_object('dia', 'Sábado', 'aberto', true, 'abre', '08:00', 'fecha', '20:00'),
        jsonb_build_object('dia', 'Domingo', 'aberto', false, 'abre', '', 'fecha', '')
      ),
      'agenda', jsonb_build_object(
        'ativa', true,
        'passo_min', 30,
        'intervalo_entre_min', 0,
        'antecedencia_min', 0,
        'limite_dias', 30,
        'pausas', '[]'::jsonb,
        'dias_bloqueados', '[]'::jsonb,
        'profissionais', '[]'::jsonb
      )
    ),
    true
  )
  returning id into v_site_eq_id;

  -- Salva Profissional Ana com escala própria de 2 turnos (09:00-12:00 e 14:00-18:00) e comissão 15% (25% em Sobrancelha)
  v_res_json := public.admin_salvar_profissional(
    null,
    v_site_eq_id,
    'Ana Clara',
    'Manicure',
    '',
    '',
    true,
    0,
    jsonb_build_object(
      'usar_horario_salao', false,
      'dias', jsonb_build_array(
        jsonb_build_object('dia', 'Segunda', 'aberto', true, 'turnos', jsonb_build_array(jsonb_build_object('inicio', '09:00', 'fim', '12:00'), jsonb_build_object('inicio', '14:00', 'fim', '18:00'))),
        jsonb_build_object('dia', 'Terça', 'aberto', true, 'turnos', jsonb_build_array(jsonb_build_object('inicio', '09:00', 'fim', '12:00'), jsonb_build_object('inicio', '14:00', 'fim', '18:00'))),
        jsonb_build_object('dia', 'Quarta', 'aberto', true, 'turnos', jsonb_build_array(jsonb_build_object('inicio', '09:00', 'fim', '12:00'), jsonb_build_object('inicio', '14:00', 'fim', '18:00'))),
        jsonb_build_object('dia', 'Quinta', 'aberto', true, 'turnos', jsonb_build_array(jsonb_build_object('inicio', '09:00', 'fim', '12:00'), jsonb_build_object('inicio', '14:00', 'fim', '18:00'))),
        jsonb_build_object('dia', 'Sexta', 'aberto', true, 'turnos', jsonb_build_array(jsonb_build_object('inicio', '09:00', 'fim', '12:00'), jsonb_build_object('inicio', '14:00', 'fim', '18:00'))),
        jsonb_build_object('dia', 'Sábado', 'aberto', true, 'turnos', jsonb_build_array(jsonb_build_object('inicio', '09:00', 'fim', '12:00'), jsonb_build_object('inicio', '14:00', 'fim', '18:00'))),
        jsonb_build_object('dia', 'Domingo', 'aberto', false, 'turnos', '[]'::jsonb)
      ),
      'pausas', '[]'::jsonb,
      'dias_bloqueados', jsonb_build_array(to_char(v_data_util + 2, 'YYYY-MM-DD'))
    ),
    15.00,
    jsonb_build_array(
      jsonb_build_object('servico_id', 'srv-unha', 'duracao_min', null, 'preco', null, 'comissao_percent', null),
      jsonb_build_object('servico_id', 'srv-sobr', 'duracao_min', 45, 'preco', 50.00, 'comissao_percent', 25.00)
    )
  );
  v_prof1_id := (v_res_json->>'id')::uuid;
  v_prof_pub_cod := v_res_json->>'codigo_publico';

  -- Salva Profissional Bia que faz apenas srv-unha (override de 30 min)
  v_res_json := public.admin_salvar_profissional(
    null,
    v_site_eq_id,
    'Bia Souza',
    'Designer',
    '',
    '',
    true,
    1,
    public._agenda_default_horarios_profissional(
      (select config->'horarios' from public.sites_gerados where id = v_site_eq_id)
    ),
    20.00,
    jsonb_build_array(
      jsonb_build_object('servico_id', 'srv-unha', 'duracao_min', 30, 'preco', null, 'comissao_percent', null)
    )
  );
  v_prof2_id := (v_res_json->>'id')::uuid;

  -- IDOR: vincular serviço do site_ag_id em profissional do site_eq_id deve falhar
  v_blocked := false;
  begin
    perform public.admin_salvar_profissional(
      v_prof1_id,
      v_site_eq_id,
      'Ana Clara',
      'Manicure',
      '',
      '',
      true,
      0,
      v_res_json->'horarios',
      15.00,
      jsonb_build_array(jsonb_build_object('servico_id', 'corte'))
    );
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (s): permitiu vincular serviço de outro site na profissional';
  end if;

  -- Cliente comum não pode invocar RPC admin_*
  perform set_config('request.jwt.claims', json_build_object('sub', v_client_a_id, 'role', 'authenticated')::text, true);
  v_blocked := false;
  begin
    perform * from public.admin_listar_profissionais(v_site_eq_id, false);
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (s): não-admin conseguiu executar admin_listar_profissionais';
  end if;

  raise notice 'PASSOU (s): isolamento cruzado entre sites e bloqueio de RPC admin para não-admin validados.';

  -- ---------------------------------------------------------------------------
  -- (t) TESTE INTERSEÇÃO 2 TURNOS + BLOQUEIO + CONCORRÊNCIA ENTRE PROFISSIONAIS
  -- ---------------------------------------------------------------------------
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.12"}', true);
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);

  -- Para Ana: 08:00 (antes do turno 09:00) e 12:30 (entre os 2 turnos) NÃO podem aparecer
  select count(*) into v_count
    from public.get_horarios_livres('salao-equipe-sec', v_data_util, array['srv-unha'], v_prof_pub_cod)
    where hora in ('08:00', '12:00', '12:30', '13:00', '13:30');
  if v_count <> 0 then
    raise exception 'FALHA (t): get_horarios_livres ofereceu horário fora dos 2 turnos de Ana';
  end if;

  -- No dia bloqueado de Ana (v_data_util + 2), Ana não tem horários
  select count(*) into v_count
    from public.get_horarios_livres('salao-equipe-sec', v_data_util + 2, array['srv-unha'], v_prof_pub_cod);
  if v_count <> 0 then
    raise exception 'FALHA (t): get_horarios_livres retornou horário em dia bloqueado da profissional';
  end if;

  -- Reserva simultânea às 10:00 com Ana e depois com Bia (ambas às 10:00 -> GIST permite profissionais distintas!)
  select agendamento into v_ag_res
    from public.criar_agendamento_publico(
      'salao-equipe-sec',
      array['srv-unha'],
      ((v_data_util::text || ' 10:00:00')::timestamp at time zone 'America/Sao_Paulo'),
      'Cliente Ana 10h',
      '31988880001',
      v_prof_pub_cod,
      ''
    );
  v_ag_id := (v_ag_res->>'id')::uuid;

  -- Reserva às 10:00 com 'qualquer' deve cair em Bia (Ana ocupada, Bia livre às 10:00 e duração override 30 min!)
  select agendamento into v_ag_res
    from public.criar_agendamento_publico(
      'salao-equipe-sec',
      array['srv-unha'],
      ((v_data_util::text || ' 10:00:00')::timestamp at time zone 'America/Sao_Paulo'),
      'Cliente Bia 10h',
      '31988880002',
      'qualquer',
      ''
    );
  if (v_ag_res->>'duracao_total_min')::integer <> 30 then
    raise exception 'FALHA (t): override de duração (30 min) da Bia não foi aplicado';
  end if;

  -- Privacidade pública: payload público não pode expor UUID interno nem comissões nem token_hash
  if v_ag_res ? 'comissao_valor' or v_ag_res ? 'comissao_percent' or v_ag_res ? 'token_hash'
     or (v_ag_res->>'profissional_id') = v_prof2_id::text then
    raise exception 'FALHA (w): resposta pública vazou UUID interno ou campos financeiros: %', v_ag_res;
  end if;

  -- get_equipe_publica nunca expõe UUID nem comissão
  select to_jsonb(eq) into v_res_json
    from public.get_equipe_publica('salao-equipe-sec') as eq
    limit 1;
  if v_res_json ? 'id' or v_res_json ? 'comissao_percent' then
    raise exception 'FALHA (w): get_equipe_publica vazou UUID ou comissão: %', v_res_json;
  end if;

  raise notice 'PASSOU (t)+(w): interseção de 2 turnos, concorrência entre profissionais, overrides e privacidade pública validados.';

  -- ---------------------------------------------------------------------------
  -- (u) TESTE EXCLUSÃO PROTEGIDA (COM FUTUROS x SEM FUTUROS)
  -- ---------------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  -- Exclusão com agendamento futuro confirmado deve falhar com mensagem exata
  v_blocked := false;
  begin
    perform public.admin_excluir_profissional(v_prof1_id, v_site_eq_id);
  exception when raise_exception then
    if sqlerrm like '%Há agendamentos futuros; desative ou remarque antes%' then
      v_blocked := true;
    end if;
  end;
  if not v_blocked then
    raise exception 'FALHA (u): permitiu excluir profissional com agendamento futuro ativo';
  end if;

  -- Exclusão física direta também deve falhar
  v_blocked := false;
  begin
    delete from public.profissionais where id = v_prof1_id;
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (u): permitiu DELETE físico em public.profissionais';
  end if;

  -- ---------------------------------------------------------------------------
  -- (v) TESTE COMISSÕES: CONGELAMENTO NO CONCLUÍDO, ARREDONDAMENTO, PAGAMENTO E REVOKE
  -- ---------------------------------------------------------------------------
  -- Seleção direta da coluna comissao_valor por authenticated deve falhar com insufficient_privilege
  v_blocked := false;
  begin
    execute 'select comissao_valor from public.agendamentos limit 1';
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (v): tabela agendamentos permitiu SELECT direto em comissao_valor';
  end if;

  v_blocked := false;
  begin
    execute 'select comissao_percent from public.profissionais limit 1';
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (v): tabela profissionais permitiu SELECT direto em comissao_percent';
  end if;

  -- Concluir agendamento de R$ 33,33 com comissão 15% -> R$ 5,00 exato
  v_res_json := public.admin_alterar_status_agendamento(v_ag_id, 'concluido');
  if (v_res_json->>'valor_servico')::numeric <> 33.33
     or (v_res_json->>'comissao_percent')::numeric <> 15.00
     or (v_res_json->>'comissao_valor')::numeric <> 5.00
     or (v_res_json->>'comissao_paga')::boolean <> false then
    raise exception 'FALHA (v): snapshot de comissão esperado 33.33 / 15%% / 5.00, veio %', v_res_json;
  end if;

  -- Alterar comissão da Ana para 40% depois não pode alterar snapshot histórico!
  perform public.admin_salvar_profissional(
    v_prof1_id,
    v_site_eq_id,
    'Ana Clara',
    'Manicure',
    '',
    '',
    true,
    0,
    (select public._agenda_serializar_profissional(p)->'horarios' from public.profissionais p where id = v_prof1_id),
    40.00,
    jsonb_build_array(jsonb_build_object('servico_id', 'srv-unha'))
  );

  v_res_json := public.admin_alterar_status_agendamento(v_ag_id, 'concluido');
  if (v_res_json->>'comissao_valor')::numeric <> 5.00 then
    raise exception 'FALHA (v): snapshot histórico foi recalculado indevidamente: %', v_res_json;
  end if;

  -- Marcar comissão como paga
  select to_jsonb(r) into v_res_json
    from public.admin_marcar_comissao_paga(v_site_eq_id, array[v_ag_id], true) as r
    limit 1;
  if (v_res_json->>'comissao_paga')::boolean <> true then
    raise exception 'FALHA (v): admin_marcar_comissao_paga não marcou como paga';
  end if;

  -- Ao cancelar após concluir, zera comissão e agora a exclusão lógica de Ana deve funcionar preservando histórico!
  v_res_json := public.admin_alterar_status_agendamento(v_ag_id, 'cancelado');
  if (v_res_json->>'comissao_valor') is not null or (v_res_json->>'comissao_paga')::boolean <> false then
    raise exception 'FALHA (v): cancelar agendamento concluído não limpou comissão';
  end if;

  v_res_json := public.admin_excluir_profissional(v_prof1_id, v_site_eq_id);
  if (v_res_json->>'excluido_em') is null or (v_res_json->>'ativo')::boolean <> false then
    raise exception 'FALHA (u): exclusão lógica após cancelar futuro não gravou excluido_em';
  end if;

  raise notice 'PASSOU (u)+(v): proteção de exclusão, REVOKE de colunas financeiras, snapshot congelado e pagamento validados.';

  -- ---------------------------------------------------------------------------
  -- (x) SEGURANÇA V2: HONEYPOT + TEMPO MÍNIMO + RATE LIMIT (criar/get_site)
  -- Requer supabase-seguranca.sql executado. IPs de teste 203.0.113.50+.
  -- ---------------------------------------------------------------------------
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.50"}', true);

  -- Honeypot preenchido: rejeita com erro genérico, sem revelar o motivo
  v_blocked := false;
  begin
    perform * from public.criar_agendamento_publico(
      'barbearia-agenda-teste', array['rapido'], v_ini_1400 + interval '1 hour',
      'Robô Spam', '31977770001', 'prof-1', '', 'https://spam.exemplo', now() - interval '1 minute'
    );
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg like '%honeypot%' or v_seg_msg like '%robô%' then
    raise exception 'FALHA (x): honeypot preenchido não foi rejeitado genericamente (msg: %)', v_seg_msg;
  end if;

  -- Formulário rápido demais (< 3s): mesmo erro genérico.
  -- now() é o início da transação do teste; _form_aberto_em = now() simula
  -- envio instantâneo (diferença 0).
  v_blocked := false;
  begin
    perform * from public.criar_agendamento_publico(
      'barbearia-agenda-teste', array['rapido'], v_ini_1400 + interval '1 hour',
      'Robô Rápido', '31977770002', 'prof-1', '', '', now()
    );
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg <> 'Confira os dados do agendamento e tente novamente.' then
    raise exception 'FALHA (x): formulário rápido demais não foi rejeitado genericamente (msg: %)', v_seg_msg;
  end if;

  -- 5 criações válidas do mesmo IP (15:00..17:00, serviço de 30 min) passam;
  -- a 1ª com _form_aberto_em antigo, a 2ª SEM os parâmetros novos (front
  -- antigo, defaults) e as demais completas.
  perform * from public.criar_agendamento_publico(
    'barbearia-agenda-teste', array['rapido'], v_ini_1400 + interval '1 hour',
    'Seg Cliente 1', '31977770011', 'prof-1', '', '', now() - interval '1 minute'
  );
  perform * from public.criar_agendamento_publico(
    'barbearia-agenda-teste', array['rapido'], v_ini_1400 + interval '90 minutes',
    'Seg Cliente 2', '31977770012', 'prof-1', ''
  );
  for v_seg_i in 3..5 loop
    perform * from public.criar_agendamento_publico(
      'barbearia-agenda-teste', array['rapido'],
      v_ini_1400 + make_interval(mins => 60 + (v_seg_i - 1) * 30),
      'Seg Cliente ' || v_seg_i, '3197777001' || v_seg_i, 'prof-1', '', '',
      now() - interval '1 minute'
    );
  end loop;

  -- 6ª criação na mesma hora/IP: rate limit com a mensagem exata
  v_blocked := false;
  begin
    perform * from public.criar_agendamento_publico(
      'barbearia-agenda-teste', array['rapido'], v_ini_1400 + interval '210 minutes',
      'Seg Cliente 6', '31977770016', 'prof-1', '', '', now() - interval '1 minute'
    );
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg <> 'Muitas tentativas, tente em alguns minutos.' then
    raise exception 'FALHA (x): 6ª criação/hora do mesmo IP não bateu no rate limit (msg: %)', v_seg_msg;
  end if;

  -- Outro IP continua conseguindo agendar no mesmo site (limite é por IP)
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.51"}', true);
  perform * from public.criar_agendamento_publico(
    'barbearia-agenda-teste', array['rapido'], v_ini_1400 + interval '210 minutes',
    'Seg Outro IP', '31977770017', 'prof-1', '', '', now() - interval '1 minute'
  );

  -- _rate_limit e limpar_rate_limits_antigos não são chamáveis pela API
  v_blocked := false;
  begin
    perform public._rate_limit('teste', 1, 60, '');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (x): anon conseguiu chamar public._rate_limit direto';
  end if;

  v_blocked := false;
  begin
    perform public.limpar_rate_limits_antigos();
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (x): anon conseguiu chamar limpar_rate_limits_antigos';
  end if;

  -- get_site_publico: contador semeado no teto (120/min) como owner, depois
  -- a chamada anon do mesmo IP deve ser barrada. Semear evita 121 chamadas
  -- e a flakiness da virada de minuto. Chave = sha256('ip:acao:escopo').
  execute 'set local role none';
  insert into public.rate_limits (chave, janela_inicio, contador)
  values (
    encode(sha256(convert_to('203.0.113.60:get_site_publico:', 'UTF8')), 'hex'),
    to_timestamp((floor(extract(epoch from now()) / 60) * 60)::double precision),
    120
  ),
  (
    encode(sha256(convert_to('203.0.113.60:get_site_publico:', 'UTF8')), 'hex'),
    to_timestamp((floor(extract(epoch from now()) / 60) * 60)::double precision) + interval '1 minute',
    120
  )
  on conflict (chave, janela_inicio) do update set contador = 120;

  -- Limpeza apaga janela com mais de 2 dias
  insert into public.rate_limits (chave, janela_inicio, contador)
  values ('teste-limpeza-seguranca', now() - interval '3 days', 1)
  on conflict (chave, janela_inicio) do nothing;
  perform public.limpar_rate_limits_antigos();
  select count(*) into v_count from public.rate_limits where chave = 'teste-limpeza-seguranca';
  if v_count <> 0 then
    raise exception 'FALHA (x): limpar_rate_limits_antigos não apagou janela antiga';
  end if;

  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.60"}', true);
  v_blocked := false;
  begin
    perform * from public.get_site_publico('alfa-barbearia');
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg <> 'Muitas tentativas, tente em alguns minutos.' then
    raise exception 'FALHA (x): get_site_publico acima de 120/min não foi barrado (msg: %)', v_seg_msg;
  end if;
  raise notice 'PASSOU (x): honeypot, tempo mínimo, rate limit criar 5/h/IP e get_site_publico 120/min validados.';

  -- ---------------------------------------------------------------------------
  -- (y) SEGURANÇA V2: DONO (senha 10+, login por IP, IDOR, revogar sessões)
  -- ---------------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.70"}', true);

  -- Segundo site ativo (site B do IDOR); site A = alfa-barbearia (v_site_a_id)
  insert into public.clientes (user_id, owner_id, nome, site_url, whatsapp, endereco, valor_mensal, status)
  values (v_admin_id, v_client_a_id, 'Segurança Dono B', 'https://seg-dono-b.com.br', '(31) 97777-0001', 'Rua S, 1', 80.00, 'ativo')
  returning id into v_seg_cli_c_id;

  insert into public.sites_gerados (cliente_id, user_id, slug, template_id, template_version, config, publicado)
  values (v_seg_cli_c_id, v_admin_id, 'seg-dono-b', 'barbearia', 1, '{"nomeNegocio":"Segurança Dono B"}'::jsonb, true)
  returning id into v_seg_site_b_id;

  -- Senha do dono com menos de 10 caracteres é recusada pelo admin
  v_blocked := false;
  begin
    perform public.admin_definir_senha_dono(v_site_a_id, 'curta123');
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg not like '%pelo menos 10 caracteres%' then
    raise exception 'FALHA (y): admin_definir_senha_dono aceitou senha curta (msg: %)', v_seg_msg;
  end if;

  perform public.admin_definir_senha_dono(v_site_a_id, 'senha-dono-a-123');
  perform public.admin_definir_senha_dono(v_seg_site_b_id, 'senha-dono-b-123');

  -- Login do dono A (anon, como no /dono/:slug)
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  v_res_json := public.dono_login('alfa-barbearia', 'senha-dono-a-123');
  v_seg_token_a := v_res_json ->> 'token';
  if v_seg_token_a is null or char_length(v_seg_token_a) <> 64 then
    raise exception 'FALHA (y): dono_login não retornou token de sessão válido';
  end if;

  -- IDOR: token do site A não abre o painel do site B
  v_blocked := false;
  begin
    perform public.dono_obter_painel('seg-dono-b', v_seg_token_a);
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg not like 'Sessão expirada%' then
    raise exception 'FALHA (y): IDOR — token do site A abriu painel do site B (msg: %)', v_seg_msg;
  end if;

  -- IDOR: token do site A não altera agendamento pelo slug do site B
  v_blocked := false;
  begin
    perform public.dono_alterar_status('seg-dono-b', v_seg_token_a, v_ag_id, 'cancelado');
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg not like 'Sessão expirada%' then
    raise exception 'FALHA (y): IDOR — token do site A alterou status no site B (msg: %)', v_seg_msg;
  end if;

  -- Trocar senha: nova curta recusada; nova válida funciona e a antiga morre
  v_blocked := false;
  begin
    perform public.dono_trocar_senha('alfa-barbearia', v_seg_token_a, 'senha-dono-a-123', 'curta123');
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg not like '%pelo menos 10 caracteres%' then
    raise exception 'FALHA (y): dono_trocar_senha aceitou senha curta (msg: %)', v_seg_msg;
  end if;

  perform public.dono_trocar_senha('alfa-barbearia', v_seg_token_a, 'senha-dono-a-123', 'nova-senha-a-123');

  -- Segurança v2: falha de login RETORNA {erro} (sem exceção) para o
  -- contador/bloqueio persistirem; senha antiga não pode retornar token.
  v_res_json := public.dono_login('alfa-barbearia', 'senha-dono-a-123');
  if coalesce(v_res_json ->> 'erro', '') = '' or v_res_json ? 'token' then
    raise exception 'FALHA (y): senha antiga continuou entrando após a troca';
  end if;

  v_res_json := public.dono_login('alfa-barbearia', 'nova-senha-a-123');
  v_seg_token_a := v_res_json ->> 'token';

  -- Rate limit do dono_login por IP: contador semeado no teto (10/hora).
  -- Falhas retornam {erro} e contam (teste de bloqueio abaixo); aqui o teto
  -- é semeado como owner e a chamada barrada usa a senha CERTA, para isolar
  -- a mensagem exata do rate limit.
  execute 'set local role none';
  insert into public.rate_limits (chave, janela_inicio, contador)
  values (
    encode(sha256(convert_to('203.0.113.71:dono_login:', 'UTF8')), 'hex'),
    to_timestamp((floor(extract(epoch from now()) / 3600) * 3600)::double precision),
    10
  ),
  (
    encode(sha256(convert_to('203.0.113.71:dono_login:', 'UTF8')), 'hex'),
    to_timestamp((floor(extract(epoch from now()) / 3600) * 3600)::double precision) + interval '1 hour',
    10
  )
  on conflict (chave, janela_inicio) do update set contador = 10;

  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.71"}', true);
  v_blocked := false;
  begin
    perform public.dono_login('alfa-barbearia', 'nova-senha-a-123');
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg <> 'Muitas tentativas, tente em alguns minutos.' then
    raise exception 'FALHA (y): dono_login acima de 10/hora/IP não foi barrado (msg: %)', v_seg_msg;
  end if;

  -- admin_revogar_sessoes_dono: não-admin não pode; admin revoga e o token morre
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_client_a_id, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.70"}', true);
  v_blocked := false;
  begin
    perform public.admin_revogar_sessoes_dono(v_site_a_id);
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (y): não-admin revogou sessões do dono';
  end if;

  v_blocked := false;
  begin
    perform public.admin_listar_auditoria(10);
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (y): não-admin listou a auditoria';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  if public.admin_revogar_sessoes_dono(v_site_a_id) is not true then
    raise exception 'FALHA (y): admin_revogar_sessoes_dono não retornou true';
  end if;

  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  v_blocked := false;
  begin
    perform public.dono_obter_painel('alfa-barbearia', v_seg_token_a);
  exception when raise_exception then
    v_seg_msg := sqlerrm;
    v_blocked := true;
  end;
  if not v_blocked or v_seg_msg not like 'Sessão expirada%' then
    raise exception 'FALHA (y): token continuou válido após revogação (msg: %)', v_seg_msg;
  end if;

  -- admin_listar_auditoria: formato do contrato, limite saneado, evento presente
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_res_json := public.admin_listar_auditoria(0);
  if jsonb_typeof(v_res_json) <> 'array' or jsonb_array_length(v_res_json) <> 1 then
    raise exception 'FALHA (y): admin_listar_auditoria(0) deveria sanear para 1 item, veio %', v_res_json;
  end if;
  if not ((v_res_json -> 0) ?& array['id', 'criado_em', 'ator', 'acao', 'tabela', 'registro_id', 'resumo']) then
    raise exception 'FALHA (y): item da auditoria fora do contrato: %', v_res_json -> 0;
  end if;

  v_res_json := public.admin_listar_auditoria(99999);
  if jsonb_array_length(v_res_json) > 500 then
    raise exception 'FALHA (y): admin_listar_auditoria não saneou o limite para 500';
  end if;
  select count(*) into v_count
    from jsonb_array_elements(v_res_json) as item
   where item ->> 'acao' = 'admin_revogar_sessoes_dono'
     and item ->> 'registro_id' = v_site_a_id::text;
  if v_count < 1 then
    raise exception 'FALHA (y): evento admin_revogar_sessoes_dono não apareceu na auditoria';
  end if;
  -- Bloqueio do dono por falhas PERSISTE (retorno {erro}, sem exceção):
  -- 5 senhas erradas bloqueiam o site por 15 min e geram evento de auditoria.
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.72"}', true);
  for v_seg_i in 1..5 loop
    v_res_json := public.dono_login('alfa-barbearia', 'senha-errada-' || v_seg_i);
    if coalesce(v_res_json ->> 'erro', '') = '' then
      raise exception 'FALHA (y): dono_login com senha errada não retornou erro (tentativa %)', v_seg_i;
    end if;
  end loop;
  execute 'set local role none';
  select count(*) into v_count
    from public.dono_login_bloqueios b
   where b.site_id = v_site_a_id and b.bloqueado_ate > now();
  if v_count <> 1 then
    raise exception 'FALHA (y): bloqueio de 15 min do dono não persistiu após 5 falhas';
  end if;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_res_json := public.admin_listar_auditoria(500);
  select count(*) into v_count
    from jsonb_array_elements(v_res_json) as item
   where item ->> 'acao' = 'dono_login_falhas'
     and item ->> 'registro_id' = v_site_a_id::text;
  if v_count < 1 then
    raise exception 'FALHA (y): evento dono_login_falhas não apareceu na auditoria';
  end if;
  -- Desbloqueia para não afetar as seções seguintes (como owner: a tabela
  -- não tem grant para authenticated, de propósito).
  execute 'set local role none';
  delete from public.dono_login_bloqueios where site_id = v_site_a_id;
  update public.dono_acessos
     set tentativas_falhas = 0, bloqueado_ate = null
   where site_id = v_site_a_id;

  raise notice 'PASSOU (y): senha 10+, IDOR entre sites, rate limit dono_login, bloqueio por falhas persistido, revogar sessões e listar auditoria validados.';

  -- ---------------------------------------------------------------------------
  -- (z) SEGURANÇA V2: AUDITORIA (triggers) + RLS DAS TABELAS NOVAS E PÚBLICAS
  -- ---------------------------------------------------------------------------
  execute 'set local role none';
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.80"}', true);

  -- Insert/update/delete em clientes geram 3 eventos com resumo seguro
  insert into public.clientes (nome, site_url, whatsapp, valor_mensal, status)
  values ('Auditoria Teste', 'https://auditoria-teste.com.br', '(31) 97777-0002', 10.00, 'ativo')
  returning id into v_seg_cli_c_id;

  update public.clientes set valor_mensal = 123.00 where id = v_seg_cli_c_id;
  delete from public.clientes where id = v_seg_cli_c_id;

  select count(*) into v_count
    from public.auditoria
   where tabela = 'clientes'
     and registro_id = v_seg_cli_c_id::text
     and acao in ('insert', 'update', 'delete');
  if v_count <> 3 then
    raise exception 'FALHA (z): auditoria de clientes deveria ter insert+update+delete, achou %', v_count;
  end if;

  select count(*) into v_count
    from public.auditoria
   where tabela = 'clientes'
     and registro_id = v_seg_cli_c_id::text
     and acao = 'update'
     and (resumo -> 'campos_alterados') ? 'valor_mensal'
     and (resumo -> 'depois' ->> 'valor_mensal')::numeric = 123.00;
  if v_count <> 1 then
    raise exception 'FALHA (z): resumo do update de clientes sem antes/depois de valor_mensal';
  end if;

  -- Agendamento público (seção x) foi auditado como ator 'publico'
  select count(*) into v_count
    from public.auditoria
   where tabela = 'agendamentos' and acao = 'insert' and ator = 'publico';
  if v_count < 1 then
    raise exception 'FALHA (z): insert público em agendamentos não foi auditado como publico';
  end if;

  -- Resumo nunca carrega hash de senha/token
  select count(*) into v_count
    from public.auditoria
   where resumo::text like '%$2a$%'
      or resumo::text like '%senha_hash":"%'
      or resumo::text like '%token_hash":"%';
  if v_count <> 0 then
    raise exception 'FALHA (z): auditoria vazou hash no resumo (% linhas)', v_count;
  end if;

  -- Anon: select direto negado em TODAS as tabelas públicas (sem grant)
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  foreach v_seg_tabela in array array[
    'user_roles', 'clientes', 'assinaturas', 'agendamentos', 'sites_gerados',
    'servicos_site', 'profissionais_site', 'profissionais', 'profissional_servicos',
    'dono_acessos', 'dono_sessoes', 'rate_limits', 'auditoria', 'dono_login_bloqueios'
  ] loop
    v_blocked := false;
    begin
      execute format('select count(*) from public.%I', v_seg_tabela);
    exception when insufficient_privilege then
      v_blocked := true;
    end;
    if not v_blocked then
      raise exception 'FALHA (z): anon conseguiu SELECT direto em public.%', v_seg_tabela;
    end if;
  end loop;

  -- Authenticated não-admin: auditoria invisível (policy) e sem escrita;
  -- rate_limits sem grant nenhum
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_client_a_id, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.auditoria;
  if v_count <> 0 then
    raise exception 'FALHA (z): não-admin leu % linhas da auditoria', v_count;
  end if;

  v_blocked := false;
  begin
    insert into public.auditoria (ator, acao, tabela) values ('invasor', 'insert', 'clientes');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (z): authenticated inseriu na auditoria';
  end if;

  v_blocked := false;
  begin
    update public.auditoria set ator = 'invasor' where true;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (z): authenticated atualizou a auditoria';
  end if;

  v_blocked := false;
  begin
    delete from public.auditoria where true;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (z): authenticated apagou da auditoria';
  end if;

  v_blocked := false;
  begin
    perform count(*) from public.rate_limits;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (z): authenticated leu rate_limits';
  end if;

  -- Admin lê a auditoria, mas nem admin edita/apaga pela API
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into v_count from public.auditoria;
  if v_count < 1 then
    raise exception 'FALHA (z): admin não conseguiu ler a auditoria';
  end if;

  v_blocked := false;
  begin
    update public.auditoria set ator = 'admin' where true;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (z): admin conseguiu UPDATE na auditoria pela API';
  end if;

  v_blocked := false;
  begin
    delete from public.auditoria where true;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (z): admin conseguiu DELETE na auditoria pela API';
  end if;
  raise notice 'PASSOU (z): auditoria insert/update/delete, resumo sem segredos e RLS das tabelas novas/públicas validados.';

  -- ---------------------------------------------------------------------------
  -- (w) SEGURANÇA V3: MFA aal2 NO BANCO + IP CONFIÁVEL + BLOQUEIO DONO POR IP
  -- ---------------------------------------------------------------------------
  -- Admin em aal1 (só senha): não lê tabela admin nem chama RPC admin.
  set local role authenticated;
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into v_count from public.clientes;
  if v_count <> 0 then
    raise exception 'FALHA (w): admin aal1 leu % clientes (MFA contornável pela API)', v_count;
  end if;
  -- Mas lê o próprio papel (interface precisa saber que é admin p/ tela MFA)
  select count(*) into v_count from public.user_roles where user_id = v_admin_id;
  if v_count < 1 then
    raise exception 'FALHA (w): admin aal1 não leu o próprio papel';
  end if;
  v_blocked := false;
  begin
    perform public.admin_listar_auditoria(10);
  exception when others then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FALHA (w): admin aal1 chamou RPC admin sem MFA';
  end if;

  -- Admin em aal2: acesso normal.
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into v_count from public.clientes;
  if v_count < 1 then
    raise exception 'FALHA (w): admin aal2 não leu clientes';
  end if;

  -- Público intacto: anon lê site público via RPC.
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.90"}', true);
  v_res_json := public.get_site_publico('alfa-barbearia');
  if v_res_json is null then
    raise exception 'FALHA (w): site público quebrou com a v3';
  end if;

  -- IP confiável: cf-connecting-ip vence; sem ele, último do XFF.
  perform set_config('request.headers',
    '{"cf-connecting-ip":"198.51.100.7","x-forwarded-for":"1.2.3.4, 203.0.113.99"}', true);
  if public._seguranca_ip_atual() <> '198.51.100.7' then
    raise exception 'FALHA (w): cf-connecting-ip não teve prioridade';
  end if;
  perform set_config('request.headers',
    '{"x-forwarded-for":"1.2.3.4, 203.0.113.99"}', true);
  if public._seguranca_ip_atual() <> '203.0.113.99' then
    raise exception 'FALHA (w): XFF não usou o último IP da cadeia';
  end if;

  -- Bloqueio do dono por IP: 5 falhas do IP A não travam o IP B.
  execute 'set local role none';
  delete from public.dono_login_bloqueios where site_id = v_site_a_id;
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.101"}', true);
  for v_seg_i in 1..5 loop
    v_res_json := public.dono_login('alfa-barbearia', 'senha-errada-w-' || v_seg_i);
  end loop;
  if coalesce(v_res_json ->> 'erro', '') not like 'Muitas tentativas%' then
    raise exception 'FALHA (w): IP A não foi bloqueado após 5 falhas: %', v_res_json;
  end if;
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.102"}', true);
  v_res_json := public.dono_login('alfa-barbearia', 'nova-senha-a-123');
  if coalesce(v_res_json ->> 'token', '') = '' then
    raise exception 'FALHA (w): dono legítimo em outro IP foi travado (lockout DoS): %', v_res_json;
  end if;
  raise notice 'PASSOU (w): aal2 no banco (aal1 negado, aal2 ok, público intacto), IP confiável e bloqueio do dono por IP validados.';

end
$$;

rollback;
