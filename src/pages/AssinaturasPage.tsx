import { useState } from 'react';
import { CheckCircle2, Clock, CreditCard } from 'lucide-react';
import { useClientes } from '../contexts/ClientesContext';
import { formatarReais } from '../lib/metricas';

export function AssinaturasPage() {
  const { clientes, assinaturasMes, mesAtual, marcarPagamentoMes } = useClientes();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pagamentoPorCliente = new Map(
    assinaturasMes.map((a) => [a.cliente_id, a.pago]),
  );

  const mesFormatado = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${mesAtual}T12:00:00`));

  const totalRecebido = clientes.reduce((acc, c) => {
    const pago = pagamentoPorCliente.get(c.id) === true;
    return acc + (pago ? Number(c.valor_mensal) || 0 : 0);
  }, 0);

  const totalPendente = clientes.reduce((acc, c) => {
    const pago = pagamentoPorCliente.get(c.id) === true;
    return acc + (!pago ? Number(c.valor_mensal) || 0 : 0);
  }, 0);

  const handleTogglePago = async (clienteId: string, valor: number, pagoAtual: boolean) => {
    setError(null);
    setUpdatingId(clienteId);
    try {
      await marcarPagamentoMes(clienteId, valor, !pagoAtual);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar pagamento.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Assinaturas — {mesFormatado}</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Marque o recebimento do mês atual para cada cliente. Os totais atualizam na hora.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="vw-glass-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-400">Total recebido no mês</p>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-emerald-400 sm:text-3xl">
            {formatarReais(totalRecebido)}
          </p>
        </div>

        <div className="vw-glass-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-400">Total pendente no mês</p>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-amber-300 sm:text-3xl">
            {formatarReais(totalPendente)}
          </p>
        </div>
      </section>

      <section className="vw-glass-card rounded-2xl p-5 sm:p-6">
        {clientes.length === 0 ? (
          <div className="py-10 text-center">
            <CreditCard className="mx-auto h-8 w-8 text-sky-400/70" />
            <p className="mt-3 text-sm font-medium text-slate-200">
              Nenhum cliente cadastrado ainda.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Cadastre clientes para controlar os pagamentos mensais aqui.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 font-medium">Cliente</th>
                  <th className="pb-3 font-medium">Status do site</th>
                  <th className="pb-3 text-right font-medium">Valor mensal</th>
                  <th className="pb-3 font-medium">Situação do mês</th>
                  <th className="pb-3 text-right font-medium">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {clientes.map((c) => {
                  const pago = pagamentoPorCliente.get(c.id) === true;
                  return (
                    <tr key={c.id}>
                      <td className="py-3.5 pr-3 font-semibold text-white">{c.nome}</td>
                      <td className="py-3.5 pr-3 text-xs">
                        <span className={c.status === 'ativo' ? 'text-emerald-400' : 'text-rose-400'}>
                          {c.status === 'ativo' ? 'Ativo' : 'Suspenso'}
                        </span>
                      </td>
                      <td className="font-mono-tabular py-3.5 pr-3 text-right font-semibold text-white">
                        {formatarReais(c.valor_mensal)}
                      </td>
                      <td className="py-3.5 pr-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            pago
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {pago ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                          {pago ? 'Pago' : 'Pendente'}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          disabled={updatingId === c.id}
                          onClick={() => void handleTogglePago(c.id, c.valor_mensal, pago)}
                          className={`min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                            pago
                              ? 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                              : 'bg-emerald-600 text-white hover:bg-emerald-500'
                          }`}
                        >
                          {updatingId === c.id
                            ? 'Salvando...'
                            : pago
                              ? 'Marcar Pendente'
                              : 'Marcar Pago'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
