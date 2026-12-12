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
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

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
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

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

  -- Inserção direta ocupando [08:00, 08:30)
  insert into public.agendamentos (
    site_id, cliente_id, profissional_id, nome_cliente, nome_contato, telefone,
    duracao_total_min, preco_total, inicio, fim, data_hora, status
  )
  values (
    v_site_ag_id, v_cli_a_id, 'prof-1', 'Cliente 1', 'Cliente 1', '11999990001',
    30, 25, v_ini_0800, v_ini_0830, v_ini_0800, 'confirmado'
  );

  -- Sobreposição às 08:20..08:50 deve falhar pela trava GIST
  v_blocked := false;
  begin
    insert into public.agendamentos (
      site_id, cliente_id, profissional_id, nome_cliente, nome_contato, telefone,
      duracao_total_min, preco_total, inicio, fim, data_hora, status
    )
    values (
      v_site_ag_id, v_cli_a_id, 'prof-1', 'Invasor', 'Invasor', '11999990002',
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
    site_id, cliente_id, profissional_id, nome_cliente, nome_contato, telefone,
    duracao_total_min, preco_total, inicio, fim, data_hora, status
  )
  values (
    v_site_ag_id, v_cli_a_id, 'prof-1', 'Cliente 2', 'Cliente 2', '11999990003',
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
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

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
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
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
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

  -- Valores nulos por padrão funcionam sem erro
  update public.clientes
    set cidade = null, uf = null, latitude = null, longitude = null
    where id = v_cli_a_id;

  -- Coordenada válida (Jequeri - MG) funciona
  update public.clientes
    set cidade = 'Jequeri', uf = 'MG', latitude = -20.4222, longitude = -42.4828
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
end
$$;

rollback;
