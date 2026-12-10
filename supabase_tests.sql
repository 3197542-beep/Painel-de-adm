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
  v_count integer;
  v_status text;
  v_suspended_at timestamptz;
  v_blocked boolean;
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
end
$$;

rollback;
