import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Globe, PauseCircle } from 'lucide-react';
import { useClientes } from '../contexts/ClientesContext';
import { formatarReais, normalizarDominio, urlSeguraParaLink } from '../lib/metricas';
import type { Cliente } from '../types/cliente';

export function SitesPage() {
  const { clientes, alterarStatus } = useClientes();
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleToggle = async (cliente: Cliente) => {
    setError(null);
    setTogglingId(cliente.id);
    try {
      await alterarStatus(cliente.id, cliente.status === 'ativo' ? 'suspenso' : 'ativo');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar status.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Sites dos Clientes</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Alterne entre Ativo e Suspenso com efeito imediato no Gate do Site e nos cálculos financeiros.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {clientes.length === 0 ? (
        <div className="vw-glass-card rounded-2xl p-10 text-center">
          <Globe className="mx-auto h-8 w-8 text-sky-400/70" />
          <p className="mt-3 text-sm font-medium text-slate-200">
            Nenhum site cadastrado ainda.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Cadastre um cliente para gerenciar a ativação e suspensão do site aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {clientes.map((cliente) => {
            const siteSeguro = urlSeguraParaLink(cliente.site_url);
            return (
              <div
                key={cliente.id}
                className="vw-glass-card flex flex-col justify-between gap-4 rounded-2xl p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-white">{cliente.nome}</h3>
                    {siteSeguro ? (
                      <a
                        href={siteSeguro}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono-tabular mt-0.5 inline-flex items-center gap-1 truncate text-xs text-sky-300 hover:text-sky-200"
                      >
                        <span className="truncate">{normalizarDominio(siteSeguro)}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="mt-0.5 block text-xs text-slate-400">URL inválida</span>
                    )}
                    <p className="font-mono-tabular mt-1 text-xs text-slate-400">
                      Mensalidade:{' '}
                      <strong className="text-slate-200">{formatarReais(cliente.valor_mensal)}</strong>
                    </p>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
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

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3">
                  <Link
                    to={`/site?domain=${encodeURIComponent(normalizarDominio(cliente.site_url))}`}
                    className="inline-flex min-h-[38px] items-center rounded-xl border border-sky-400/25 bg-sky-500/10 px-3.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                  >
                    Testar Gate do Site
                  </Link>

                  <button
                    type="button"
                    disabled={togglingId === cliente.id}
                    onClick={() => void handleToggle(cliente)}
                    className={`min-h-[38px] rounded-xl px-4 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
                      cliente.status === 'ativo'
                        ? 'bg-rose-600 hover:bg-rose-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    {togglingId === cliente.id
                      ? 'Atualizando...'
                      : cliente.status === 'ativo'
                        ? 'Suspender'
                        : 'Reativar'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
