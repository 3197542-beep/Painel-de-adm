# Visão Web

Painel administrativo e Gate de clientes para gerenciamento de sites locais e mensalidades, com suporte automático a **Modo Local (`localStorage`, apenas para testes)** e **Modo Supabase (produção)**.

## Como rodar localmente (Modo Local — somente testes)

```bash
npm install
npm run dev
```

Sem `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`, o sistema inicia automaticamente no **Modo Local** (`visaoweb:clientes`), 100% zerado.
> **Atenção:** no Modo Local não existe controle de acesso real nem autenticação. Use apenas para testes locais sem dados sensíveis.

## Como conectar o Supabase (Produção)

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No **SQL Editor**, execute `supabase.sql` completo (idempotente — pode ser executado mais de uma vez sem erro).
3. Para validar o isolamento RLS no banco real, execute `supabase_tests.sql` no **SQL Editor** (roda em `BEGIN ... ROLLBACK` sem alterar seus dados).
4. Em **Authentication > Users**, crie seu usuário administrador, copie o **UUID** e execute uma única vez no SQL Editor:

```sql
insert into public.user_roles (user_id, role)
values ('COLE-O-UUID-DO-MEU-USUARIO', 'admin');
```

5. Crie um arquivo `.env` na raiz (baseado em `.env.example`) com **somente** as chaves públicas:

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon-publica
```

> **Regra de ouro:** NUNCA coloque a `service_role` key no front-end, em arquivos versionados ou em variáveis `VITE_*`. Caso precise de operações privilegiadas no servidor no futuro, use **Supabase Edge Functions** lendo segredos via `Deno.env.get(...)` configurados em **Edge Functions > Secrets**.

## Deploy na Vercel (Camada 4)

1. Suba o repositório no GitHub e importe na **Vercel**.
2. Em **Project Settings > Environment Variables**, configure apenas:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. O arquivo `vercel.json` já aplica cabeçalhos de segurança (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`) e rewrite SPA.
4. Caso a Vercel execute instalação estrita de peer dependencies, mantenha `package-lock.json` commitado e use o Install Command `npm install --legacy-peer-deps` (conflito conhecido esbuild x vite). Lockfile único: só `package-lock.json`.

## Checklist obrigatório pós-deploy (Supabase + Vercel + GitHub)

### Supabase
- [ ] **Disable public signups**: em **Authentication > Providers > Email / Signups**, desative o cadastro público após criar seu admin.
- [ ] **Confirm email**: mantenha confirmação de e-mail ativada.
- [ ] **Leaked password protection**: ative proteção contra senhas vazadas em **Authentication > Policies / Password Protection**.
- [ ] **Rate limiting e CAPTCHA**: ative proteção contra brute-force e Turnstile/hCaptcha em **Authentication > Rate Limits / Bot Protection**.
- [ ] **Site URL e Redirect URLs**: configure exatamente a URL de produção da Vercel (`https://seu-painel.vercel.app`), sem curingas (`*`).
- [ ] **Security Advisor**: abra **Database > Security Advisor** no Supabase e confirme zero alertas críticos/altos.
- [ ] **MFA e Backups**: ative MFA na sua conta Supabase e verifique a política de backups automáticos.
- [ ] **Monitoramento**: acompanhe periodicamente **Logs > Auth** (falhas de login) e **Logs > Postgres** (erros de RLS/triggers).

### GitHub e Vercel
- [ ] **Branch protection** na `main` (exigir revisão/checks antes do merge).
- [ ] **Dependabot** e **Secret Scanning / Push Protection** ativados nas configurações de segurança do repositório GitHub.
- [ ] **MFA** habilitado nas contas GitHub e Vercel.
