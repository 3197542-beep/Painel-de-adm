import React, { useState } from 'react';
import { Headphones, Search, ShieldCheck } from 'lucide-react';
import { verificarStatusSite } from '../data/clientesRepo';
import type { SiteStatusLookup } from '../types/cliente';

export function SuportePage() {
  const [domain, setDomain] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<{ status: SiteStatusLookup; erro?: string } | null>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domain.trim()) return;
    setChecking(true);
    const res = await verificarStatusSite(domain);
    setResult(res);
    setChecking(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Suporte &amp; Diagnóstico</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Consulte rapidamente a situação de um domínio e confira as regras do painel.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="vw-glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-sky-400" />
            <h3 className="text-base font-bold text-white">Verificação Rápida de Domínio</h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Normaliza maiúsculas, <code className="text-sky-300">https://</code>,{' '}
            <code className="text-sky-300">www.</code> e barra final automaticamente.
          </p>

          <form onSubmit={handleCheck} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              maxLength={255}
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="Ex: www.barbearia.com.br"
              className="min-w-0 flex-1 rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={checking}
              className="vw-btn-primary min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {checking ? 'Consultando...' : 'Consultar'}
            </button>
          </form>

          {result && (
            <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/70 p-4 text-xs">
              <p className="text-slate-300">
                Status:{' '}
                <strong
                  className={
                    result.status === 'ativo'
                      ? 'text-emerald-400'
                      : result.status === 'suspenso'
                        ? 'text-rose-400'
                        : 'text-amber-300'
                  }
                >
                  {result.status === 'ativo'
                    ? 'Ativo'
                    : result.status === 'suspenso'
                      ? 'Suspenso'
                      : 'Não encontrado'}
                </strong>
              </p>
              {result.erro && <p className="mt-1 text-rose-300">{result.erro}</p>}
            </div>
          )}
        </div>

        <div className="vw-glass-card space-y-3 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Headphones className="h-4 w-4 text-sky-400" />
            <h3 className="text-base font-bold text-white">Como funciona a suspensão</h3>
          </div>
          <ul className="space-y-2.5 text-xs leading-relaxed text-slate-300">
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Sites suspensos deixam de somar na <strong>Receita mensal ativa</strong> e passam a aparecer separados em <strong>Receita suspensa</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                No Gate do Site, qualquer domínio suspenso exibe a tela padrão:{' '}
                <em>"Site temporariamente suspenso. Entre em contato com o suporte."</em>
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Para ativar o banco na nuvem, basta configurar <code className="text-sky-300">VITE_SUPABASE_URL</code> e{' '}
                <code className="text-sky-300">VITE_SUPABASE_ANON_KEY</code> no ambiente.
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
