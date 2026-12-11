import { BarChart3, Download } from 'lucide-react';
import { useClientes } from '../contexts/ClientesContext';
import { formatarReais, gerarCsvClientes } from '../lib/metricas';

export function RelatoriosPage() {
  const { clientes, metricas } = useClientes();
  const serie = metricas.crescimento12Meses;
  const maxReceita = Math.max(...serie.map((m) => m.receita), 1);

  const handleExportCsv = () => {
    const csv = gerarCsvClientes(clientes);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `visaoweb-clientes-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Relatórios</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Crescimento dos últimos 12 meses calculado a partir de <code className="text-sky-600 dark:text-sky-300">created_at</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={clientes.length === 0}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-sky-400/25 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          <span>Exportar CSV</span>
        </button>
      </div>

      {/* Resumo sincronizado */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="vw-glass-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Receita mensal ativa</p>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-white">
            {formatarReais(metricas.receitaAtiva)}
          </p>
        </div>
        <div className="vw-glass-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Clientes ativos / total</p>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-white">
            {metricas.clientesAtivos} / {metricas.totalClientes}
          </p>
        </div>
        <div className="vw-glass-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Receita suspensa</p>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-rose-400">
            {formatarReais(metricas.receitaSuspensa)}
          </p>
        </div>
      </section>

      {/* Gráfico de Crescimento Mensal (12 meses) */}
      <section className="vw-glass-card rounded-2xl p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-sky-400" />
          <h3 className="text-base font-bold text-white">Crescimento Mensal (Últimos 12 Meses)</h3>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="flex h-48 min-w-[540px] items-end gap-2 border-b border-white/10 pb-2">
            {serie.map((m) => {
              const alturaPct = m.receita === 0 ? 0 : Math.max(Math.round((m.receita / maxReceita) * 100), 6);
              return (
                <div key={m.chave} className="flex flex-1 flex-col items-center gap-2">
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {m.novos > 0 ? `+${m.novos}` : '0'}
                  </span>
                  <div className="flex h-32 w-full items-end justify-center rounded-lg bg-white/[0.03] px-1">
                    <div
                      title={`${m.mesCompleto}: ${formatarReais(m.receita)} (${m.totalAcumulado} clientes)`}
                      className="w-full rounded-t-md bg-gradient-to-t from-blue-600 to-sky-400 transition-all"
                      style={{ height: `${alturaPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-300">{m.mesLabel}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tabela Mensal */}
      <section className="vw-glass-card rounded-2xl p-5 sm:p-6">
        <h3 className="mb-4 text-base font-bold text-white">Tabela Mensal</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-400">
                <th className="pb-3 font-medium">Mês</th>
                <th className="pb-3 text-right font-medium">Novos</th>
                <th className="pb-3 text-right font-medium">Total</th>
                <th className="pb-3 text-right font-medium">Receita</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {serie.map((m) => (
                <tr key={m.chave}>
                  <td className="py-2.5 pr-3 font-medium text-white">{m.mesCompleto}</td>
                  <td className="font-mono-tabular py-2.5 pr-3 text-right text-sky-300">
                    {m.novos}
                  </td>
                  <td className="font-mono-tabular py-2.5 pr-3 text-right text-slate-300">
                    {m.totalAcumulado}
                  </td>
                  <td className="font-mono-tabular py-2.5 text-right font-semibold text-white">
                    {formatarReais(m.receita)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
