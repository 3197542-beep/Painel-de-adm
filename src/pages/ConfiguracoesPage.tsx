import { useMemo, useState } from 'react';
import { Building2, CheckCircle2, Copy, Database, HardDrive, Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { SeletorCidadePrefixo } from '../components/SeletorCidadePrefixo';
import { useAuth } from '../contexts/AuthContext';
import { useClientes } from '../contexts/ClientesContext';
import { UFS_BRASIL, carregarMunicipiosBrasil } from '../data/municipiosBr';
import {
  SEDE_PADRAO,
  carregarSedeEmpresaLocal,
  salvarSedeEmpresaLocal,
} from '../lib/mapaClientes';

export function ConfiguracoesPage() {
  const { mode, user, role, refreshAuth, signOut } = useAuth();
  const { clientes, limparDadosLocais } = useClientes();
  const [copiedUuid, setCopiedUuid] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const sedeAtual = useMemo(() => carregarSedeEmpresaLocal(), []);
  const [empresaNome, setEmpresaNome] = useState(sedeAtual.nomeEmpresa);
  const [empresaUf, setEmpresaUf] = useState(sedeAtual.uf);
  const [empresaCidade, setEmpresaCidade] = useState(sedeAtual.cidade);
  const [empresaSalvaMsg, setEmpresaSalvaMsg] = useState<string | null>(null);

  const uuidDisplay = user?.id ?? 'COLE-MEU-UUID';
  const sqlAdmin = `insert into public.user_roles (user_id, role) values ('${uuidDisplay}', 'admin');`;

  const handleCopyUuid = async () => {
    if (!user?.id) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedUuid(true);
      setTimeout(() => setCopiedUuid(false), 2000);
    } catch {
      // Clipboard indisponível
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(sqlAdmin);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Clipboard indisponível
    }
  };

  const handleConfirmClear = async () => {
    await limparDadosLocais();
    setConfirmClearOpen(false);
  };

  const handleSalvarMinhaEmpresa = async (e: React.FormEvent) => {
    e.preventDefault();
    await carregarMunicipiosBrasil();
    const salva = salvarSedeEmpresaLocal(empresaCidade, empresaUf, empresaNome);
    setEmpresaNome(salva.nomeEmpresa);
    setEmpresaUf(salva.uf);
    setEmpresaCidade(salva.cidade);
    setEmpresaSalvaMsg(`Sede atualizada para ${salva.cidade} - ${salva.uf}.`);
    setTimeout(() => setEmpresaSalvaMsg(null), 3500);
  };

  const handleRestaurarJequeri = () => {
    const salva = salvarSedeEmpresaLocal(
      SEDE_PADRAO.cidade,
      SEDE_PADRAO.uf,
      empresaNome || SEDE_PADRAO.nomeEmpresa,
    );
    setEmpresaUf(salva.uf);
    setEmpresaCidade(salva.cidade);
    setEmpresaSalvaMsg(`Sede restaurada para o padrão (${salva.cidade} - ${salva.uf}).`);
    setTimeout(() => setEmpresaSalvaMsg(null), 3500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Configurações</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Modo atual de persistência, sessão e instruções para conectar o Supabase.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Modo atual */}
        <div className="vw-glass-card space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {mode === 'supabase' ? (
                <Database className="h-4 w-4 text-emerald-400" />
              ) : (
                <HardDrive className="h-4 w-4 text-sky-400" />
              )}
              <h3 className="text-base font-bold text-white">Modo de Dados</h3>
            </div>
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                mode === 'supabase'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-sky-500/15 text-sky-300'
              }`}
            >
              {mode === 'supabase' ? 'Supabase' : mode === 'local' ? 'Local' : 'Não configurado'}
            </span>
          </div>

          {mode === 'nao-configurado' ? (
            <div className="space-y-3 text-xs leading-relaxed text-slate-300">
              <p>
                Configuração ausente: defina <code className="text-sky-300">VITE_SUPABASE_URL</code> e{' '}
                <code className="text-sky-300">VITE_SUPABASE_ANON_KEY</code> no ambiente e faça um novo
                deploy. Sem isso o acesso fica bloqueado por segurança (o modo local só existe em
                desenvolvimento, com <code className="text-sky-300">VITE_MODO_LOCAL=true</code>).
              </p>
            </div>
          ) : mode === 'local' ? (
            <div className="space-y-4 text-xs leading-relaxed text-slate-300">
              <p>
                Os dados estão sendo salvos localmente neste navegador (<code className="text-sky-300">visaoweb:clientes</code>). Atualmente você tem{' '}
                <strong className="font-mono-tabular text-white">{clientes.length}</strong> cliente(s) salvo(s).
              </p>

              <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-3">
                <p className="font-semibold text-rose-200">Limpar dados locais</p>
                <p className="text-slate-400">
                  Remove todos os clientes e assinaturas salvos neste navegador, voltando o painel para 0.
                </p>
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  disabled={clientes.length === 0}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Limpar dados locais</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-slate-400">E-mail</span>
                <span className="font-medium text-white">{user?.email ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2">
                <span className="text-slate-400">UUID do usuário</span>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-tabular truncate text-sky-300">{user?.id ?? '—'}</span>
                  {user?.id && (
                    <button
                      type="button"
                      onClick={() => void handleCopyUuid()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{copiedUuid ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Papel (user_roles)</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {role ?? 'Sem papel'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void refreshAuth()}
                  className="min-h-[38px] rounded-xl border border-sky-400/25 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                >
                  Atualizar papel
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="min-h-[38px] rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  Sair
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Instruções de conexão Supabase */}
        <div className="vw-glass-card space-y-4 rounded-2xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-white">Como conectar o Supabase</h3>
          <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-300">
            <li>
              No SQL Editor do seu projeto Supabase, execute o arquivo <code className="text-sky-300">supabase.sql</code>.
            </li>
            <li>
              Crie seu usuário em <strong>Authentication &gt; Users</strong> (ou pela tela de Criar conta), copie o UUID e execute:
            </li>
          </ol>

          <div className="space-y-2">
            <pre className="font-mono-tabular overflow-x-auto rounded-xl border border-sky-400/15 bg-slate-950/90 p-3 text-[11px] text-sky-200">
              {sqlAdmin}
            </pre>
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copiedSql ? 'SQL copiado!' : 'Copiar comando SQL'}</span>
            </button>
          </div>

          <p className="text-xs leading-relaxed text-slate-400">
            3. Adicione <code className="text-sky-300">VITE_SUPABASE_URL</code> e{' '}
            <code className="text-sky-300">VITE_SUPABASE_ANON_KEY</code> (somente chave pública <code className="text-sky-300">anon</code>) no{' '}
            <code className="text-sky-300">.env</code> local ou na Vercel. A troca de modo acontece automaticamente.
          </p>
        </div>
        {/* Minha empresa (Sede no Mapa de Clientes) */}
        <div className="vw-glass-card space-y-4 rounded-2xl p-5 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-amber-400" />
              <h3 className="text-base font-bold text-white">Minha empresa</h3>
            </div>
            <span className="text-xs text-slate-400">
              Ponto central de origem das conexões no Mapa de Clientes
            </span>
          </div>

          <form
            onSubmit={handleSalvarMinhaEmpresa}
            className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end"
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Nome da empresa
              </label>
              <input
                type="text"
                maxLength={80}
                value={empresaNome}
                onChange={(e) => setEmpresaNome(e.target.value)}
                placeholder="Minha Empresa"
                className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Estado (UF)
              </label>
              <select
                value={empresaUf}
                onChange={(e) => {
                  setEmpresaUf(e.target.value);
                  setEmpresaCidade('');
                }}
                aria-label="Estado da empresa"
                className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              >
                {UFS_BRASIL.map((u) => (
                  <option key={u.uf} value={u.uf}>
                    {u.uf} — {u.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Cidade da empresa
              </label>
              <SeletorCidadePrefixo
                value={empresaCidade}
                uf={empresaUf}
                ariaLabel="Cidade da empresa"
                placeholder="Digite o início da cidade..."
                onChangeTexto={setEmpresaCidade}
                onSelectMunicipio={(m) => {
                  setEmpresaUf(m.uf);
                  setEmpresaCidade(m.cidade);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
              <button
                type="submit"
                className="vw-btn-primary min-h-[38px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                Salvar minha empresa
              </button>
              <button
                type="button"
                onClick={handleRestaurarJequeri}
                className="min-h-[38px] rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
              >
                Restaurar padrão (Jequeri - MG)
              </button>
              {empresaSalvaMsg && (
                <span className="text-xs font-medium text-emerald-300">
                  {empresaSalvaMsg}
                </span>
              )}
            </div>
          </form>
        </div>
      </div>

      <ConfirmDeleteModal
        open={confirmClearOpen}
        title="Limpar dados locais"
        description="Tem certeza? Todos os clientes e assinaturas salvos neste navegador serão apagados."
        confirmLabel="Sim, limpar tudo"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => void handleConfirmClear()}
      />
    </div>
  );
}
