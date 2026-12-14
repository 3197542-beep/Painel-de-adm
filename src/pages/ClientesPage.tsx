import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  PauseCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { useReauth } from '../components/ReauthModal';
import { useClientes } from '../contexts/ClientesContext';
import {
  MAX_BUSCA_LEN,
  formatarReais,
  linkWhatsApp,
  normalizarDominio,
  urlSeguraParaLink,
} from '../lib/metricas';
import type { Cliente } from '../types/cliente';

interface ClientesPageProps {
  onAddCliente: () => void;
  onEditCliente: (cliente: Cliente) => void;
}

export function ClientesPage({ onAddCliente, onEditCliente }: ClientesPageProps) {
  const { clientes, metricas, loading, alterarStatus, excluirCliente } = useClientes();
  const { exigirReautenticacao } = useReauth();
  const [searchParams] = useSearchParams();
  const buscaUrl = searchParams.get('busca') ?? '';
  const [search, setSearch] = useState(buscaUrl);
  const [statusFilter, setStatusFilter] = useState<'todos' | 'ativo' | 'suspenso'>('todos');
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Cliente | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (buscaUrl) {
      setSearch(buscaUrl);
    }
  }, [buscaUrl]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().slice(0, MAX_BUSCA_LEN);
    return clientes.filter((c) => {
      if (statusFilter !== 'todos' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.nome.toLowerCase().includes(q) ||
        c.site_url.toLowerCase().includes(q) ||
        c.whatsapp.toLowerCase().includes(q) ||
        (c.cidade ?? '').toLowerCase().includes(q) ||
        (c.uf ?? '').toLowerCase().includes(q)
      );
    });
  }, [clientes, search, statusFilter]);

  const handleToggle = async (cliente: Cliente) => {
    setActionError(null);
    setTogglingId(cliente.id);
    try {
      await alterarStatus(cliente.id, cliente.status === 'ativo' ? 'suspenso' : 'ativo');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao alterar status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (!(await exigirReautenticacao('excluir este cliente'))) {
      setActionError('Confirmação de senha cancelada. O cliente não foi excluído.');
      return;
    }
    setActionError(null);
    setDeleting(true);
    try {
      await excluirCliente(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao excluir cliente.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Clientes</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Receita mensal ativa:{' '}
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
              {formatarReais(metricas.receitaAtiva)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onAddCliente}
          className="vw-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Adicionar cliente</span>
        </button>
      </div>

      {actionError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {actionError}
        </div>
      )}

      {/* Busca e Filtro */}
      <div className="vw-glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            maxLength={MAX_BUSCA_LEN}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, site ou WhatsApp..."
            className="w-full rounded-xl border border-sky-400/15 bg-slate-950/60 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-xl border border-sky-400/15 bg-slate-950/60 p-1 sm:flex">
          {(['todos', 'ativo', 'suspenso'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === tab
                  ? 'bg-sky-500 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab === 'todos' ? 'Todos' : tab === 'ativo' ? 'Ativos' : 'Suspensos'}
            </button>
          ))}
        </div>
      </div>

      {/* Lista */}
      {loading && clientes.length === 0 ? (
        <div className="vw-glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
          Carregando clientes...
        </div>
      ) : clientes.length === 0 ? (
        <div className="vw-glass-card rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-slate-200">
            Nenhum cliente cadastrado ainda. Clique em Adicionar cliente para começar.
          </p>
          <button
            type="button"
            onClick={onAddCliente}
            className="vw-btn-primary mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Adicionar cliente</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="vw-glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
          Nenhum cliente encontrado para o filtro aplicado.
        </div>
      ) : (
        <>
          {/* Cards Mobile (360px) */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {filtered.map((cliente) => {
              const siteSeguro = urlSeguraParaLink(cliente.site_url);
              const waSeguro = linkWhatsApp(cliente.whatsapp);

              return (
                <div key={cliente.id} className="vw-glass-card space-y-3 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-white">{cliente.nome}</h3>
                      {siteSeguro ? (
                        <a
                          href={siteSeguro}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200"
                        >
                          <span className="truncate">{normalizarDominio(siteSeguro)}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="mt-0.5 block text-xs text-slate-400">URL inválida</span>
                      )}
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${
                        cliente.status === 'ativo'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {cliente.status === 'ativo' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <PauseCircle className="h-3.5 w-3.5" />
                      )}
                      {cliente.status === 'ativo' ? 'Ativo' : 'Suspenso'}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">WhatsApp:</span>
                      {waSeguro ? (
                        <a
                          href={waSeguro}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono-tabular inline-flex items-center gap-1 font-medium text-emerald-300 hover:text-emerald-200"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>{cliente.whatsapp}</span>
                        </a>
                      ) : (
                        <span className="font-mono-tabular text-slate-300">{cliente.whatsapp}</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Endereço:</span>
                      <span className="truncate text-slate-200">{cliente.endereco || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Valor mensal:</span>
                      <span className="font-mono-tabular text-sm font-bold text-white">
                        {formatarReais(cliente.valor_mensal)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-2">
                    <button
                      type="button"
                      disabled={togglingId === cliente.id}
                      onClick={() => void handleToggle(cliente)}
                      className="min-h-[40px] rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50"
                    >
                      {cliente.status === 'ativo' ? 'Suspender' : 'Reativar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditCliente(cliente)}
                      className="min-h-[40px] rounded-xl border border-sky-400/25 bg-sky-500/10 px-2 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cliente)}
                      className="min-h-[40px] rounded-xl border border-rose-500/25 bg-rose-500/10 px-2 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tabela Desktop */}
          <div className="vw-glass-card hidden rounded-2xl p-6 md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="pb-3 font-medium">Nome</th>
                    <th className="pb-3 font-medium">Site</th>
                    <th className="pb-3 font-medium">WhatsApp</th>
                    <th className="pb-3 font-medium">Endereço</th>
                    <th className="pb-3 text-right font-medium">Valor mensal</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filtered.map((cliente) => {
                    const siteSeguro = urlSeguraParaLink(cliente.site_url);
                    const waSeguro = linkWhatsApp(cliente.whatsapp);

                    return (
                      <tr key={cliente.id} className="hover:bg-white/[0.02]">
                        <td className="py-3.5 pr-4 font-semibold text-white">{cliente.nome}</td>
                        <td className="py-3.5 pr-4 text-xs">
                          {siteSeguro ? (
                            <a
                              href={siteSeguro}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200"
                            >
                              <span>{normalizarDominio(siteSeguro)}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-slate-400">URL inválida</span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 text-xs">
                          {waSeguro ? (
                            <a
                              href={waSeguro}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono-tabular inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>{cliente.whatsapp}</span>
                            </a>
                          ) : (
                            <span className="font-mono-tabular text-slate-300">
                              {cliente.whatsapp}
                            </span>
                          )}
                        </td>
                        <td className="max-w-[200px] truncate py-3.5 pr-4 text-xs text-slate-300">
                          {cliente.endereco || '—'}
                        </td>
                        <td className="font-mono-tabular py-3.5 pr-4 text-right font-semibold text-white">
                          {formatarReais(cliente.valor_mensal)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              cliente.status === 'ativo'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            {cliente.status === 'ativo' ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <PauseCircle className="h-3.5 w-3.5" />
                            )}
                            {cliente.status === 'ativo' ? 'Ativo' : 'Suspenso'}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              to={`/site?domain=${encodeURIComponent(normalizarDominio(cliente.site_url))}`}
                              className="rounded-lg border border-sky-400/20 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
                            >
                              Gate
                            </Link>
                            <button
                              type="button"
                              disabled={togglingId === cliente.id}
                              onClick={() => void handleToggle(cliente)}
                              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-50"
                            >
                              {cliente.status === 'ativo' ? 'Suspender' : 'Reativar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditCliente(cliente)}
                              aria-label={`Editar ${cliente.nome}`}
                              className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 hover:bg-white/10 hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(cliente)}
                              aria-label={`Excluir ${cliente.nome}`}
                              className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={`Excluir "${deleteTarget?.nome ?? ''}"`}
        description="Tem certeza? Essa ação não pode ser desfeita."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
