import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Globe,
  PauseCircle,
  Plus,
  Receipt,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useClientes } from '../contexts/ClientesContext';
import {
  formatarDataHoraBR,
  formatarReais,
  normalizarDominio,
} from '../lib/metricas';
import type { Cliente } from '../types/cliente';

interface DashboardPageProps {
  onAddCliente: () => void;
  onEditCliente: (cliente: Cliente) => void;
}

export function DashboardPage({ onAddCliente, onEditCliente }: DashboardPageProps) {
  const { clientes, metricas, loading, alterarStatus } = useClientes();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const series = metricas.crescimento12Meses;
  const maxRevenue = Math.max(...series.map((p) => p.receita), 100);

  const svgWidth = 680;
  const svgHeight = 210;
  const padX = 24;
  const padY = 22;
  const innerW = svgWidth - padX * 2;
  const innerH = svgHeight - padY * 2;

  const points = series.map((item, idx) => {
    const x = series.length > 1 ? padX + (idx / (series.length - 1)) * innerW : padX;
    const ratio = metricas.receitaAtiva === 0 && item.receita === 0 ? 0 : item.receita / maxRevenue;
    const y = padY + innerH - ratio * innerH;
    return { x, y, ...item };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
      : '';

  const recentClientes = clientes.slice(0, 5);
  const recentActivities = [...clientes]
    .sort(
      (a, b) =>
        new Date(b.updated_at || b.created_at).getTime() -
        new Date(a.updated_at || a.created_at).getTime(),
    )
    .slice(0, 5);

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

  if (loading && clientes.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="vw-glass-card h-28 animate-pulse rounded-2xl p-5" />
          ))}
        </div>
        <div className="vw-glass-card h-64 animate-pulse rounded-2xl p-6" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {actionError}
        </div>
      )}

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="vw-glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Receita mensal</p>
              <p className="font-mono-tabular mt-2 text-2xl font-bold text-white sm:text-3xl">
                {formatarReais(metricas.receitaAtiva)}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-400">
            Soma apenas dos sites ativos
          </p>
        </div>

        <div className="vw-glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Total de clientes</p>
              <p className="font-mono-tabular mt-2 text-2xl font-bold text-white sm:text-3xl">
                {metricas.totalClientes}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-400">Clientes cadastrados</p>
        </div>

        <div className="vw-glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Sites ativos</p>
              <p className="font-mono-tabular mt-2 text-2xl font-bold text-emerald-400 sm:text-3xl">
                {metricas.clientesAtivos}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Globe className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-400">Sites no ar e cobrando</p>
        </div>

        <div className="vw-glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Sites suspensos</p>
              <p className="font-mono-tabular mt-2 text-2xl font-bold text-rose-400 sm:text-3xl">
                {metricas.clientesSuspensos}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <PauseCircle className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-400">
            Receita suspensa:{' '}
            <span className="font-mono-tabular text-slate-200">
              {formatarReais(metricas.receitaSuspensa)}
            </span>
          </p>
        </div>

        <div className="vw-glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Ticket médio</p>
              <p className="font-mono-tabular mt-2 text-2xl font-bold text-sky-300 sm:text-3xl">
                {formatarReais(metricas.ticketMedio)}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-400">Média por site ativo</p>
        </div>

        <div className="vw-glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Novos no mês</p>
              <p className="font-mono-tabular mt-2 text-2xl font-bold text-white sm:text-3xl">
                {metricas.novosNoMes}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <UserPlus className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-400">Cadastros no mês atual</p>
        </div>
      </section>

      {/* Gráfico + Atividade Recente */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="vw-glass-card rounded-2xl p-5 sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-sky-400" />
                <h2 className="text-base font-bold text-white">Evolução do Faturamento</h2>
              </div>
              <p className="font-mono-tabular mt-1.5 text-2xl font-bold text-white">
                {formatarReais(metricas.receitaAtiva)}
              </p>
              <p className="text-xs text-slate-400">
                Receita ativa acumulada nos últimos 12 meses
              </p>
            </div>
            <Link
              to="/relatorios"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-400/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-white/10"
            >
              <span>Ver relatórios</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-5 overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-52 min-w-[520px] w-full overflow-visible"
              role="img"
              aria-label="Gráfico de evolução do faturamento mensal"
            >
              <defs>
                <linearGradient id="vwChartFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                const y = padY + innerH - step * innerH;
                return (
                  <line
                    key={step}
                    x1={padX}
                    y1={y}
                    x2={svgWidth - padX}
                    y2={y}
                    stroke="rgba(148, 163, 184, 0.12)"
                    strokeDasharray="4 4"
                  />
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#vwChartFill)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {points.map((pt, idx) => (
                <g
                  key={pt.chave}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIdx === idx ? 6 : 4}
                    fill="#0ea5e9"
                    stroke="#e0f2fe"
                    strokeWidth="2"
                  />
                  <text
                    x={pt.x}
                    y={svgHeight - 2}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px]"
                  >
                    {pt.mesLabel}
                  </text>
                </g>
              ))}
            </svg>

            {hoveredIdx !== null && points[hoveredIdx] && (
              <div className="mt-2 flex items-center justify-between rounded-xl border border-sky-400/20 bg-slate-950/80 px-3.5 py-2 text-xs">
                <span className="text-slate-300">
                  Mês: <strong className="text-white">{points[hoveredIdx].mesCompleto}</strong>
                </span>
                <span className="font-mono-tabular text-sky-300">
                  {formatarReais(points[hoveredIdx].receita)} · {points[hoveredIdx].novos} novo(s)
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Atividade Recente */}
        <div className="vw-glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-400" />
              <h2 className="text-base font-bold text-white">Atividade Recente</h2>
            </div>
            <Link
              to="/clientes"
              className="text-xs font-semibold text-sky-400 hover:text-sky-300"
            >
              Ver todos
            </Link>
          </div>

          {recentActivities.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-slate-300">
                Nenhuma atividade registrada ainda.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Seus cadastros e alterações aparecerão aqui.
              </p>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {recentActivities.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 border-b border-white/5 pb-3 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{item.nome}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {item.status === 'suspenso' ? 'Site suspenso' : 'Site ativo'} ·{' '}
                      <span className="font-mono-tabular text-slate-300">
                        {formatarReais(item.valor_mensal)}
                      </span>
                    </p>
                  </div>
                  <span className="font-mono-tabular shrink-0 text-[11px] text-slate-500">
                    {formatarDataHoraBR(item.updated_at || item.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Clientes Recentes */}
      <section className="vw-glass-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-white">Clientes Recentes</h2>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onAddCliente}
              className="vw-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar cliente</span>
            </button>
            <Link
              to="/clientes"
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              Ver todos →
            </Link>
          </div>
        </div>

        {recentClientes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-400/20 bg-slate-950/40 p-8 text-center">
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
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 font-medium">Cliente</th>
                  <th className="pb-3 font-medium">Site</th>
                  <th className="pb-3 text-right font-medium">Valor Mensal</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {recentClientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3 font-medium text-white">{cliente.nome}</td>
                    <td className="py-3 pr-3 text-xs text-sky-300">
                      {normalizarDominio(cliente.site_url)}
                    </td>
                    <td className="font-mono-tabular py-3 pr-3 text-right font-medium text-white">
                      {formatarReais(cliente.valor_mensal)}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs font-semibold ${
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
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={togglingId === cliente.id}
                          onClick={() => void handleToggle(cliente)}
                          className="min-h-[34px] rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-50"
                        >
                          {cliente.status === 'ativo' ? 'Suspender' : 'Reativar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditCliente(cliente)}
                          className="min-h-[34px] rounded-lg border border-sky-400/20 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
                        >
                          Editar
                        </button>
                      </div>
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
