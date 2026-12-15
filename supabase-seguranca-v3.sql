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
