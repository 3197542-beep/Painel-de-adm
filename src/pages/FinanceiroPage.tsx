import { CheckCircle2, PauseCircle, Wallet } from 'lucide-react';
import { useClientes } from '../contexts/ClientesContext';
import { formatarReais } from '../lib/metricas';

export function FinanceiroPage() {
  const { clientes, metricas } = useClientes();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Financeiro</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Valores calculados com a mesma fonte de métricas usada em Dashboard, Relatórios e Assinaturas.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="vw-glass-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-400">Receita ativa</p>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-white sm:text-3xl">
            {formatarReais(metricas.receitaAtiva)}
          </p>
          <p className="mt-2 text-xs text-emerald-400">
            {metricas.clientesAtivos} cliente(s) ativo(s)
          </p>
        </div>

        <div className="vw-glass-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-400">Receita suspensa</p>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-rose-400 sm:text-3xl">
            {formatarReais(metricas.receitaSuspensa)}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            {metricas.clientesSuspensos} cliente(s) suspenso(s) (fora da receita ativa)
          </p>
        </div>

        <div className="vw-glass-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-400">Ticket médio</p>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-sky-300 sm:text-3xl">
            {formatarReais(metricas.ticketMedio)}
          </p>
          <p className="mt-2 text-xs text-slate-400">Média por cliente ativo</p>
        </div>
      </section>

      <section className="vw-glass-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Wallet className="h-4 w-4 text-sky-400" />
          <h3 className="text-base font-bold text-white">Valores por Cliente</h3>
        </div>

        {clientes.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Nenhum cliente cadastrado ainda. Total atual:{' '}
            <strong className="font-mono-tabular text-white">R$ 0,00</strong>.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 font-medium">Cliente</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Valor mensal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {clientes.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-3 font-medium text-white">{c.nome}</td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs font-semibold ${
                          c.status === 'ativo'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {c.status === 'ativo' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <PauseCircle className="h-3.5 w-3.5" />
                        )}
                        {c.status === 'ativo' ? 'Ativo' : 'Suspenso'}
                      </span>
                    </td>
                    <td className="font-mono-tabular py-3 text-right font-semibold text-white">
                      {formatarReais(c.valor_mensal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
