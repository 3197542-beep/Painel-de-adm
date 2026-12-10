import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertOctagon, ArrowLeft, CheckCircle2, Globe, Search } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { verificarStatusSite } from '../data/clientesRepo';
import { normalizarDominio } from '../lib/metricas';
import type { SiteStatusLookup } from '../types/cliente';

export function ClientSiteGatePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { mode } = useAuth();
  const initialDomain = searchParams.get('domain') ?? '';

  const [domainInput, setDomainInput] = useState(initialDomain);
  const [checkedDomain, setCheckedDomain] = useState(initialDomain);
  const [status, setStatus] = useState<SiteStatusLookup | null>(null);
  const [checking, setChecking] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const runCheck = async (target: string) => {
    const normalizado = normalizarDominio(target);
    if (!normalizado) {
      setStatus(null);
      setCheckedDomain('');
      return;
    }

    setChecking(true);
    setErro(null);
    const res = await verificarStatusSite(normalizado);
    setCheckedDomain(normalizado);
    setStatus(res.status);
    if (res.erro) setErro(res.erro);
    setChecking(false);
  };

  useEffect(() => {
    if (initialDomain) {
      void runCheck(initialDomain);
    }
  }, [initialDomain]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    setSearchParams({ domain: domainInput.trim() });
    void runCheck(domainInput);
  };

  if (status === 'suspenso') {
    return (
      <div className="vw-bg-canvas flex min-h-screen items-center justify-center p-4 text-slate-100">
        <div className="vw-glass-card w-full max-w-md rounded-2xl border-rose-500/30 p-7 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <AlertOctagon className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-lg font-bold text-white sm:text-xl">
            Site temporariamente suspenso. Entre em contato com o suporte.
          </h1>
          <p className="mt-2 text-xs text-slate-400">
            Domínio verificado: <span className="font-mono-tabular text-slate-200">{checkedDomain}</span>
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setStatus(null);
                setSearchParams({});
              }}
              className="min-h-[40px] rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              Verificar outro domínio
            </button>
            <Link
              to="/"
              className="min-h-[40px] inline-flex items-center rounded-xl border border-sky-400/25 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
            >
              Voltar ao painel
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vw-bg-canvas min-h-screen p-4 text-slate-100 sm:p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar ao painel</span>
          </Link>
          <span className="rounded-lg border border-sky-400/20 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300">
            Modo {mode === 'supabase' ? 'Supabase (RPC)' : 'Local'}
          </span>
        </div>

        <div className="vw-glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 text-sky-400" />
            <div>
              <h1 className="text-lg font-bold text-white">Gate do Site</h1>
              <p className="text-xs text-slate-400">
                Digite um domínio (ex: <code className="text-sky-300">https://www.exemplo.com.br/</code>) para verificar o status.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              maxLength={255}
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="exemplo.com.br"
              className="min-w-0 flex-1 rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={checking}
              className="vw-btn-primary inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
              <span>{checking ? 'Verificando...' : 'Verificar status'}</span>
            </button>
          </form>

          {erro && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {erro}
            </div>
          )}

          {status === 'ativo' && (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="font-bold text-emerald-300">Ativo</p>
                <p className="mt-0.5 text-slate-300">
                  O domínio <span className="font-mono-tabular text-white">{checkedDomain}</span> está ativo e liberado para exibição.
                </p>
              </div>
            </div>
          )}

          {status === 'nao_encontrado' && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
              <p className="font-bold text-amber-300">Não encontrado</p>
              <p className="mt-0.5 text-slate-300">
                Nenhum cliente cadastrado com o domínio <span className="font-mono-tabular text-white">{checkedDomain}</span>.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
