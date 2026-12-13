import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  RefreshCw,
  Settings,
  User,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import { useSites } from '../../contexts/SitesContext';
import {
  alterarStatusAgendamento,
  criarAgendamentoAdmin,
  listarAgendamentosPorSite,
  remarcarAgendamentoAdmin,
} from '../../data/agendamentosRepo';
import { listarProfissionaisPorSite } from '../../data/profissionaisRepo';
import {
  AGENDA_CONFIG_PADRAO,
  clampDuracaoMin,
  formatarDataSP,
  formatarHoraSP,
  formatarIntervaloSP,
  gerarHorariosLivresEquipe,
  obterPartesSaoPaulo,
  parseHoraParaMinutos,
  profissionalRealizaTodosServicos,
  resolverServicosComOverrides,
  spParaUtcDate,
} from '../../lib/agenda';
import { aplicarMascaraWhatsApp, extrairDigitos, formatarReais } from '../../lib/metricas';
import { formatarPrecoSite } from '../../sites/templates/shared';
import type {
  Agendamento,
  AgendamentoStatus,
  PassoGradeMin,
  Profissional,
} from '../../sites/types';

const STATUS_BADGE: Record<AgendamentoStatus, { label: string; cls: string }> = {
  confirmado: {
    label: 'Confirmado',
    cls: 'border-sky-500/30 bg-sky-500/15 text-sky-700 dark:text-sky-200',
  },
  concluido: {
    label: 'Concluído',
    cls: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200',
  },
  faltou: {
    label: 'Faltou',
    cls: 'border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-200',
  },
  cancelado: {
    label: 'Cancelado',
    cls: 'border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-200',
  },
};

function somarDiasIso(dataIso: string, delta: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataIso);
  if (!m) return dataIso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

function obterSemanaDeData(dataIso: string): string[] {
  const sp = obterPartesSaoPaulo(spParaUtcDate(dataIso, '12:00'));
  const offsetSegunda = sp.diaSemanaIndex === 0 ? -6 : 1 - sp.diaSemanaIndex;
  const segunda = somarDiasIso(dataIso, offsetSegunda);
  return Array.from({ length: 7 }, (_, i) => somarDiasIso(segunda, i));
}

function formatarDiaCurto(dataIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataIso);
  if (!m) return dataIso;
  return `${m[3]}/${m[2]}`;
}

export function GeradorAgendaPage() {
  const { siteId: paramSiteId } = useParams<{ siteId?: string }>();
  const { sites, loading: loadingSites, editarSite } = useSites();

  const hojeSP = obterPartesSaoPaulo(new Date()).dataIso;

  const [siteSelecionadoId, setSiteSelecionadoId] = useState<string>(paramSiteId ?? '');
  const [dataRef, setDataRef] = useState<string>(hojeSP);
  const [modoVisao, setModoVisao] = useState<'dia' | 'semana'>('dia');
  const [profFiltro, setProfFiltro] = useState<string>('todos');
  const [mostrarCancelados, setMostrarCancelados] = useState<boolean>(false);

  const [agendamentos, setAgendamentos] = useState<Agendamento[]>([]);
  const [equipeSite, setEquipeSite] = useState<Profissional[]>([]);
  const [loadingAgenda, setLoadingAgenda] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  // Modal Novo Agendamento Manual
  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [novoTel, setNovoTel] = useState('');
  const [novoObs, setNovoObs] = useState('');
  const [novoServicosIds, setNovoServicosIds] = useState<string[]>([]);
  const [novoProfId, setNovoProfId] = useState<string>('');
  const [novoData, setNovoData] = useState<string>(hojeSP);
  const [novoInicioIso, setNovoInicioIso] = useState<string>('');
  const [novoSalvando, setNovoSalvando] = useState(false);
  const [novoErro, setNovoErro] = useState<string | null>(null);

  // Modal Remarcar
  const [remarcarAlvo, setRemarcarAlvo] = useState<Agendamento | null>(null);
  const [remarcarData, setRemarcarData] = useState<string>(hojeSP);
  const [remarcarHora, setRemarcarHora] = useState<string>('09:00');
  const [remarcarProfId, setRemarcarProfId] = useState<string>('');
  const [remarcarErro, setRemarcarErro] = useState<string | null>(null);

  // Painel rápido de configuração
  const [configAberto, setConfigAberto] = useState(false);

  useEffect(() => {
    if (paramSiteId) {
      setSiteSelecionadoId(paramSiteId);
      return;
    }
    if (!siteSelecionadoId && sites.length > 0) {
      const comAgenda = sites.find((s) => s.config.agenda?.ativa) ?? sites[0];
      setSiteSelecionadoId(comAgenda.id);
    }
  }, [paramSiteId, siteSelecionadoId, sites]);

  const siteAtual = useMemo(
    () => sites.find((s) => s.id === siteSelecionadoId) ?? null,
    [siteSelecionadoId, sites],
  );

  const agendaCfg = useMemo(
    () => ({ ...AGENDA_CONFIG_PADRAO, ...(siteAtual?.config.agenda ?? {}) }),
    [siteAtual],
  );

  const equipeAtiva = useMemo(
    () =>
      equipeSite
        .filter((p) => p.ativo && !p.excluido_em)
        .sort((a, b) => a.ordem - b.ordem),
    [equipeSite],
  );

  const carregarAgendamentos = useCallback(async () => {
    if (!siteAtual) {
      setAgendamentos([]);
      setEquipeSite([]);
      return;
    }
    setLoadingAgenda(true);
    setErro(null);
    try {
      const [lista, profs] = await Promise.all([
        listarAgendamentosPorSite(siteAtual.id),
        listarProfissionaisPorSite(siteAtual.id, { incluirExcluidos: true }),
      ]);
      setAgendamentos(lista);
      setEquipeSite(profs);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao carregar agenda.');
    } finally {
      setLoadingAgenda(false);
    }
  }, [siteAtual]);

  useEffect(() => {
    void carregarAgendamentos();
  }, [carregarAgendamentos]);

  useEffect(() => {
    if (!siteAtual) return;
    setProfFiltro('todos');
    if (siteAtual.config.servicos[0]) {
      setNovoServicosIds([siteAtual.config.servicos[0].id]);
    } else {
      setNovoServicosIds([]);
    }
    setNovoProfId('');
  }, [siteAtual]);

  const diasVisiveis = useMemo(
    () => (modoVisao === 'dia' ? [dataRef] : obterSemanaDeData(dataRef)),
    [dataRef, modoVisao],
  );

  const agendamentosFiltrados = useMemo(() => {
    const profSelecionadaObj =
      profFiltro !== 'todos' ? equipeSite.find((p) => p.id === profFiltro) : null;
    return agendamentos.filter((ag) => {
      if (!mostrarCancelados && ag.status === 'cancelado') return false;
      if (profFiltro !== 'todos') {
        const match =
          (ag.profissional_id ?? '') === profFiltro ||
          (profSelecionadaObj && ag.profissional_id === profSelecionadaObj.codigo_publico);
        if (!match) return false;
      }
      const diaSp = obterPartesSaoPaulo(new Date(ag.inicio)).dataIso;
      return diasVisiveis.includes(diaSp);
    });
  }, [agendamentos, diasVisiveis, equipeSite, mostrarCancelados, profFiltro]);

  // Slots livres no modal de novo agendamento manual
  const novoProfObj = useMemo(
    () => (novoProfId ? equipeAtiva.find((p) => p.id === novoProfId) ?? null : null),
    [equipeAtiva, novoProfId],
  );

  const novoServicosObjs = useMemo(
    () => (siteAtual ? siteAtual.config.servicos.filter((s) => novoServicosIds.includes(s.id)) : []),
    [novoServicosIds, siteAtual],
  );

  const novoResumoServicos = useMemo(() => {
    if (!siteAtual || novoServicosObjs.length === 0) {
      return { snapshots: [], duracaoTotalMin: 0, precoTotal: 0 };
    }
    return resolverServicosComOverrides({
      servicosSite: siteAtual.config.servicos,
      servicoIds: novoServicosIds,
      intervaloEntreMin: agendaCfg.intervalo_entre_min,
      profissional: novoProfObj,
    });
  }, [agendaCfg.intervalo_entre_min, novoProfObj, novoServicosIds, novoServicosObjs.length, siteAtual]);

  const novoDuracaoMin = novoResumoServicos.duracaoTotalMin;

  const resultadoSlotsNovoManual = useMemo(() => {
    if (!siteAtual || novoServicosObjs.length === 0) {
      return { slots: [], semProfissionalCompativel: false };
    }
    return gerarHorariosLivresEquipe({
      data: novoData,
      horariosSalao: siteAtual.config.horarios,
      agendaCfg: {
        ...agendaCfg,
        antecedencia_min: 0,
        limite_dias: 365,
      },
      servicosSite: siteAtual.config.servicos,
      servicoIds: novoServicosIds,
      agendamentos,
      equipe: equipeSite,
      profissionalIdSelecionado: novoProfId || null,
      agora: spParaUtcDate(novoData, '00:00'),
    });
  }, [
    agendaCfg,
    agendamentos,
    equipeSite,
    novoData,
    novoProfId,
    novoServicosIds,
    novoServicosObjs.length,
    siteAtual,
  ]);
  const slotsNovoManual = resultadoSlotsNovoManual.slots;

  const handleAlterarStatus = async (ag: Agendamento, novoStatus: AgendamentoStatus) => {
    setErro(null);
    setSucesso(null);
    try {
      await alterarStatusAgendamento(ag.id, novoStatus);
      setSucesso(
        novoStatus === 'cancelado'
          ? `Agendamento de ${ag.nome_cliente} cancelado. O intervalo ${formatarIntervaloSP(ag.inicio, ag.fim)} já foi liberado.`
          : `Status atualizado para "${STATUS_BADGE[novoStatus].label}".`,
      );
      await carregarAgendamentos();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao atualizar status.');
    }
  };

  const handleCriarManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteAtual) return;
    setNovoErro(null);

    if (novoServicosIds.length === 0) {
      setNovoErro('Selecione ao menos um serviço.');
      return;
    }
    if (!novoInicioIso) {
      setNovoErro('Selecione um horário livre.');
      return;
    }

    setNovoSalvando(true);
    try {
      const criado = await criarAgendamentoAdmin({
        siteId: siteAtual.id,
        servicoIds: novoServicosIds,
        inicioIso: novoInicioIso,
        nomeCliente: novoNome,
        telefone: novoTel,
        profissionalId: equipeAtiva.length > 0 ? novoProfId || null : null,
        observacao: novoObs,
      });
      setModalNovoAberto(false);
      setNovoNome('');
      setNovoTel('');
      setNovoObs('');
      setNovoInicioIso('');
      setSucesso(
        `Agendamento criado para ${criado.nome_cliente} (${formatarIntervaloSP(criado.inicio, criado.fim)}, ${criado.duracao_total_min} min).`,
      );
      await carregarAgendamentos();
    } catch (err) {
      setNovoErro(err instanceof Error ? err.message : 'Erro ao agendar.');
    } finally {
      setNovoSalvando(false);
    }
  };

  const handleConfirmarRemarcar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remarcarAlvo) return;
    setRemarcarErro(null);
    try {
      const novoIni = spParaUtcDate(remarcarData, remarcarHora);
      const atualizado = await remarcarAgendamentoAdmin(
        remarcarAlvo.id,
        novoIni.toISOString(),
        equipeAtiva.length > 0 ? remarcarProfId || null : remarcarAlvo.profissional_id,
      );
      setRemarcarAlvo(null);
      setSucesso(
        `Remarcado para ${formatarDataSP(atualizado.inicio)} (${formatarIntervaloSP(atualizado.inicio, atualizado.fim)}).`,
      );
      await carregarAgendamentos();
    } catch (err) {
      setRemarcarErro(err instanceof Error ? err.message : 'Não foi possível remarcar.');
    }
  };

  const handleSalvarConfigRapida = async (patch: Partial<typeof agendaCfg>) => {
    if (!siteAtual) return;
    setErro(null);
    setSucesso(null);
    try {
      await editarSite(siteAtual.id, {
        config: {
          ...siteAtual.config,
          agenda: {
            ...agendaCfg,
            ...patch,
          },
        },
      });
      setSucesso('Configurações da agenda atualizadas para este site.');
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao atualizar agenda.');
    }
  };

  // Parâmetros da timeline vertical proporcional (07:00 - 22:00)
  const INICIO_TIMELINE_MIN = 7 * 60;
  const FIM_TIMELINE_MIN = 22 * 60;
  const PX_POR_MIN = 1.6;
  const ALTURA_TIMELINE = (FIM_TIMELINE_MIN - INICIO_TIMELINE_MIN) * PX_POR_MIN;
  const HORAS_MARCADORES = Array.from({ length: 16 }, (_, i) => 7 + i);

  if (loadingSites && sites.length === 0) {
    return (
      <div className="vw-gen-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Carregando sites e agendas...
      </div>
    );
  }

  if (sites.length === 0) {
    return (
      <div className="vw-gen-card rounded-2xl p-10 text-center">
        <Calendar className="mx-auto h-9 w-9 text-violet-400" />
        <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
          Nenhum site criado ainda
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Crie primeiro um site (ex.: Barbearia) para gerenciar a agenda com bloqueio por intervalos.
        </p>
        <Link
          to="/gerador/criar"
          className="vw-gen-cta mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Criar Meu Site</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Agenda por Intervalos
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cada agendamento ocupa o bloco proporcional exato <code className="text-violet-400">[início, fim)</code> no fuso de Brasília.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {siteAtual && (
            <Link
              to={`/gerador/profissionais/${encodeURIComponent(siteAtual.id)}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-500/20 dark:text-violet-200"
            >
              <User className="h-4 w-4" />
              <span>Equipe e Comissões</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setConfigAberto((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
          >
            <Settings className="h-4 w-4" />
            <span>Configurar grade</span>
          </button>

          <button
            type="button"
            disabled={!siteAtual || siteAtual.config.servicos.length === 0}
            onClick={() => {
              setNovoErro(null);
              setNovoData(dataRef);
              setNovoInicioIso('');
              setModalNovoAberto(true);
            }}
            className="vw-gen-cta inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Agendamento</span>
          </button>
        </div>
      </div>

      {erro && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-200">
          {erro}
        </div>
      )}
      {sucesso && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-200">
          {sucesso}
        </div>
      )}

      {/* Filtros principais */}
      <div className="vw-gen-card grid grid-cols-1 gap-3 rounded-2xl p-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Site isolado
          </label>
          <select
            value={siteSelecionadoId}
            onChange={(e) => setSiteSelecionadoId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
          >
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.config.nomeNegocio} (/s/{s.slug}) {s.config.agenda?.ativa ? '' : '· agenda inativa'}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Data de referência
          </label>
          <input
            type="date"
            value={dataRef}
            onChange={(e) => setDataRef(e.target.value)}
            className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
          />
        </div>

        {equipeSite.length > 0 && (
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Profissional
            </label>
            <select
              value={profFiltro}
              onChange={(e) => setProfFiltro(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
            >
              <option value="todos">Todos</option>
              {equipeSite.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  {pr.nome}
                  {pr.excluido_em ? ' (excluída)' : !pr.ativo ? ' (inativa)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div
          className={`flex flex-wrap items-center justify-between gap-2 ${
            equipeSite.length > 0 ? 'md:col-span-3' : 'md:col-span-5'
          }`}
        >
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-slate-950/70">
            {(['dia', 'semana'] as const).map((modo) => (
              <button
                key={modo}
                type="button"
                onClick={() => setModoVisao(modo)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  modoVisao === modo
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {modo === 'dia' ? 'Dia' : 'Semana'}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={mostrarCancelados}
              onChange={(e) => setMostrarCancelados(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Ver cancelados</span>
          </label>
        </div>
      </div>

      {/* Painel rápido de configuração */}
      {configAberto && siteAtual && (
        <div className="vw-gen-card grid grid-cols-1 gap-4 rounded-2xl p-5 sm:grid-cols-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-white/10">
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">Agenda pública</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Exibir seção em /s/{siteAtual.slug}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSalvarConfigRapida({ ativa: !agendaCfg.ativa })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                agendaCfg.ativa ? 'bg-emerald-600' : 'bg-slate-600'
              }`}
            >
              {agendaCfg.ativa ? 'Ativa' : 'Inativa'}
            </button>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Passo da grade
            </label>
            <select
              value={agendaCfg.passo_min}
              onChange={(e) =>
                void handleSalvarConfigRapida({
                  passo_min: Number(e.target.value) as PassoGradeMin,
                })
              }
              className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
            >
              <option value={5}>5 minutos</option>
              <option value={10}>10 minutos</option>
              <option value={15}>15 minutos</option>
              <option value={30}>30 minutos</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Limpeza entre serviços (min)
            </label>
            <input
              type="number"
              min={0}
              max={30}
              value={agendaCfg.intervalo_entre_min}
              onChange={(e) =>
                void handleSalvarConfigRapida({
                  intervalo_entre_min: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                })
              }
              className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Antecedência mínima (min)
            </label>
            <input
              type="number"
              min={0}
              max={1440}
              value={agendaCfg.antecedencia_min}
              onChange={(e) =>
                void handleSalvarConfigRapida({
                  antecedencia_min: Math.max(0, Math.min(1440, Number(e.target.value) || 0)),
                })
              }
              className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
            />
          </div>
        </div>
      )}

      {/* Timeline Proporcional + Lista Operacional */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Linha do tempo proporcional */}
        <section className="vw-gen-card overflow-hidden rounded-2xl p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Linha do Tempo ({modoVisao === 'dia' ? formatarDiaCurto(dataRef) : 'Semana'})
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Altura de cada bloco proporcional à duração total em minutos.
              </p>
            </div>
            <span className="font-mono-tabular rounded-lg border border-violet-500/25 bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
              Grade {agendaCfg.passo_min} min
            </span>
          </div>

          <div className="overflow-x-auto">
            <div
              className={`grid gap-2 ${
                modoVisao === 'dia' ? 'min-w-[300px] grid-cols-[54px_1fr]' : 'min-w-[720px] grid-cols-[54px_repeat(7,minmax(90px,1fr))]'
              }`}
            >
              {/* Coluna de horas */}
              <div className="relative" style={{ height: `${ALTURA_TIMELINE}px` }}>
                {HORAS_MARCADORES.map((h) => {
                  const top = (h * 60 - INICIO_TIMELINE_MIN) * PX_POR_MIN;
                  return (
                    <span
                      key={h}
                      style={{ top: `${top}px` }}
                      className="font-mono-tabular absolute left-0 -translate-y-2 text-[11px] text-slate-400"
                    >
                      {String(h).padStart(2, '0')}:00
                    </span>
                  );
                })}
              </div>

              {/* Colunas de dia(s) */}
              {diasVisiveis.map((diaIso) => {
                const agsDoDia = agendamentosFiltrados.filter(
                  (ag) => obterPartesSaoPaulo(new Date(ag.inicio)).dataIso === diaIso,
                );
                return (
                  <div key={diaIso} className="space-y-1">
                    {modoVisao === 'semana' && (
                      <p className="font-mono-tabular text-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                        {formatarDiaCurto(diaIso)}
                      </p>
                    )}
                    <div
                      className="relative rounded-xl border border-slate-200 bg-slate-50/70 dark:border-white/10 dark:bg-slate-950/60"
                      style={{ height: `${ALTURA_TIMELINE}px` }}
                    >
                      {HORAS_MARCADORES.map((h) => {
                        const top = (h * 60 - INICIO_TIMELINE_MIN) * PX_POR_MIN;
                        return (
                          <div
                            key={h}
                            style={{ top: `${top}px` }}
                            className="absolute inset-x-0 border-t border-dashed border-slate-200/80 dark:border-white/5"
                          />
                        );
                      })}

                      {/* Pausas configuradas */}
                      {agendaCfg.pausas.map((p, idx) => {
                        const iniM = parseHoraParaMinutos(p.inicio);
                        const fimM = parseHoraParaMinutos(p.fim);
                        if (iniM === null || fimM === null || fimM <= iniM) return null;
                        const clampedIni = Math.max(INICIO_TIMELINE_MIN, iniM);
                        const clampedFim = Math.min(FIM_TIMELINE_MIN, fimM);
                        if (clampedFim <= clampedIni) return null;
                        return (
                          <div
                            key={idx}
                            style={{
                              top: `${(clampedIni - INICIO_TIMELINE_MIN) * PX_POR_MIN}px`,
                              height: `${(clampedFim - clampedIni) * PX_POR_MIN}px`,
                            }}
                            className="absolute inset-x-1 flex items-center justify-center rounded-md border border-amber-500/20 bg-amber-500/10 text-[10px] font-semibold text-amber-700 dark:text-amber-200"
                          >
                            Pausa ({p.inicio}–{p.fim})
                          </div>
                        );
                      })}

                      {/* Blocos de agendamento proporcionais à duração */}
                      {agsDoDia.map((ag) => {
                        const spIni = obterPartesSaoPaulo(new Date(ag.inicio));
                        const minIni = spIni.hora * 60 + spIni.minuto;
                        const minFim = minIni + ag.duracao_total_min;
                        const clampedIni = Math.max(INICIO_TIMELINE_MIN, minIni);
                        const clampedFim = Math.min(FIM_TIMELINE_MIN, minFim);
                        if (clampedFim <= clampedIni) return null;
                        const top = (clampedIni - INICIO_TIMELINE_MIN) * PX_POR_MIN;
                        const height = Math.max(28, (clampedFim - clampedIni) * PX_POR_MIN);
                        const cancelado = ag.status === 'cancelado';

                        return (
                          <div
                            key={ag.id}
                            style={{ top: `${top}px`, height: `${height}px` }}
                            title={`${ag.nome_cliente} · ${formatarIntervaloSP(ag.inicio, ag.fim)} (${ag.duracao_total_min} min)`}
                            className={`absolute inset-x-1.5 overflow-hidden rounded-lg border px-2.5 py-1 text-left shadow-sm ${
                              cancelado
                                ? 'border-rose-500/30 bg-rose-500/10 opacity-60'
                                : ag.status === 'concluido'
                                  ? 'border-emerald-500/40 bg-emerald-500/20'
                                  : 'border-violet-500/50 bg-violet-600/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-900 dark:text-white">
                              <span className="truncate">{ag.nome_cliente}</span>
                              <span className="font-mono-tabular shrink-0 text-[10px] opacity-85">
                                {ag.duracao_total_min}m
                              </span>
                            </div>
                            <p className="font-mono-tabular truncate text-[10px] text-slate-700 dark:text-slate-200">
                              {formatarIntervaloSP(ag.inicio, ag.fim)} ·{' '}
                              {ag.servicos.map((s) => s.nome).join(' + ')}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Lista de ações rápidas */}
        <section className="vw-gen-card space-y-4 rounded-2xl p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Agendamentos ({agendamentosFiltrados.length})
            </h3>
            {loadingAgenda && (
              <span className="text-[11px] text-slate-400">Atualizando...</span>
            )}
          </div>

          {agendamentosFiltrados.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
              Nenhum agendamento neste período. Os horários livres estão disponíveis em{' '}
              {siteAtual && (
                <Link
                  to={`/s/${encodeURIComponent(siteAtual.slug)}`}
                  className="font-semibold text-violet-500 hover:underline"
                >
                  /s/{siteAtual.slug}
                </Link>
              )}
              .
            </div>
          ) : (
            <div className="space-y-3">
              {agendamentosFiltrados.map((ag) => {
                const badge = STATUS_BADGE[ag.status];
                return (
                  <article
                    key={ag.id}
                    className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-slate-950/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {ag.nome_cliente}
                        </p>
                        <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                          {aplicarMascaraWhatsApp(ag.telefone)}
                          {ag.profissional_nome ? ` · ${ag.profissional_nome}` : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700 dark:text-slate-200">
                      <span className="font-mono-tabular inline-flex items-center gap-1 font-semibold">
                        <Clock className="h-3.5 w-3.5 text-violet-400" />
                        {formatarDataSP(ag.inicio)} · {formatarIntervaloSP(ag.inicio, ag.fim)}
                      </span>
                      <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                        {ag.duracao_total_min} min · {formatarPrecoSite(ag.preco_total)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <Layers className="mr-1 inline h-3 w-3 text-violet-400" />
                      {ag.servicos.map((s) => `${s.nome} (${s.duracao_min}m)`).join(' + ')}
                    </p>

                    {ag.status === 'concluido' && ag.comissao_valor !== null && ag.comissao_valor !== undefined && (
                      <p className="font-mono-tabular text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Comissão ({Number(ag.comissao_percent ?? 0).toFixed(2)}%):{' '}
                        {formatarReais(ag.comissao_valor)} ·{' '}
                        {ag.comissao_paga ? 'Paga' : 'A pagar'}
                      </p>
                    )}

                    {ag.observacao && (
                      <p className="text-[11px] italic text-slate-500 dark:text-slate-400">
                        Obs.: {ag.observacao}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5 border-t border-slate-200 pt-2.5 dark:border-white/10">
                      {ag.status !== 'confirmado' && (
                        <button
                          type="button"
                          onClick={() => void handleAlterarStatus(ag, 'confirmado')}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-200"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Confirmar</span>
                        </button>
                      )}
                      {ag.status !== 'concluido' && ag.status !== 'cancelado' && (
                        <button
                          type="button"
                          onClick={() => void handleAlterarStatus(ag, 'concluido')}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-200"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Concluído</span>
                        </button>
                      )}
                      {ag.status !== 'faltou' && ag.status !== 'cancelado' && (
                        <button
                          type="button"
                          onClick={() => void handleAlterarStatus(ag, 'faltou')}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-200"
                        >
                          <UserX className="h-3 w-3" />
                          <span>Faltou</span>
                        </button>
                      )}
                      {ag.status !== 'cancelado' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRemarcarAlvo(ag);
                              setRemarcarData(obterPartesSaoPaulo(new Date(ag.inicio)).dataIso);
                              setRemarcarHora(formatarHoraSP(ag.inicio));
                              const profMatch = equipeAtiva.find(
                                (p) =>
                                  p.id === ag.profissional_id ||
                                  p.codigo_publico === ag.profissional_id,
                              );
                              setRemarcarProfId(profMatch?.id ?? '');
                              setRemarcarErro(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold text-violet-700 dark:text-violet-200"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Remarcar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAlterarStatus(ag, 'cancelado')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-200"
                          >
                            <XCircle className="h-3 w-3" />
                            <span>Cancelar</span>
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal: Novo Agendamento Manual */}
      {modalNovoAberto && siteAtual && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="vw-gen-card max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Novo Agendamento Manual
              </h3>
              <button
                type="button"
                onClick={() => setModalNovoAberto(false)}
                aria-label="Fechar"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCriarManual(e)} className="space-y-4">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Serviços ({novoDuracaoMin} min)
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {siteAtual.config.servicos.map((srv) => {
                    const marcado = novoServicosIds.includes(srv.id);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() =>
                          setNovoServicosIds((prev) =>
                            prev.includes(srv.id)
                              ? prev.filter((id) => id !== srv.id)
                              : [...prev, srv.id],
                          )
                        }
                        className={`rounded-xl border px-3 py-2 text-left text-xs ${
                          marcado
                            ? 'border-violet-500 bg-violet-500/15 font-semibold text-slate-900 dark:text-white'
                            : 'border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300'
                        }`}
                      >
                        <div className="truncate">{srv.nome}</div>
                        <div className="font-mono-tabular text-[11px] opacity-75">
                          {clampDuracaoMin(srv.duracao_min, 30)} min · {formatarPrecoSite(srv.preco)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {equipeAtiva.length > 0 && (
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <User className="h-3.5 w-3.5" />
                    <span>Profissional</span>
                  </label>
                  <select
                    value={novoProfId}
                    onChange={(e) => {
                      setNovoProfId(e.target.value);
                      setNovoInicioIso('');
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  >
                    <option value="">Qualquer profissional disponível</option>
                    {equipeAtiva
                      .filter(
                        (pr) =>
                          novoServicosIds.length === 0 ||
                          profissionalRealizaTodosServicos(
                            pr.servicos.map((v) => v.servico_id),
                            novoServicosIds,
                          ),
                      )
                      .map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {pr.nome}
                        </option>
                      ))}
                  </select>
                  {resultadoSlotsNovoManual.semProfissionalCompativel &&
                    resultadoSlotsNovoManual.motivoIndisponivel && (
                      <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-300">
                        {resultadoSlotsNovoManual.motivoIndisponivel}
                      </p>
                    )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Data
                  </label>
                  <input
                    type="date"
                    value={novoData}
                    onChange={(e) => {
                      setNovoData(e.target.value);
                      setNovoInicioIso('');
                    }}
                    className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Horário livre
                  </label>
                  <select
                    value={novoInicioIso}
                    onChange={(e) => setNovoInicioIso(e.target.value)}
                    className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  >
                    <option value="">Selecione...</option>
                    {slotsNovoManual.map((s) => (
                      <option key={s.inicioIso} value={s.inicioIso}>
                        {s.hora} – {formatarHoraSP(s.fimIso)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nome do cliente *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={novoNome}
                    onChange={(e) => setNovoNome(e.target.value)}
                    placeholder="Nome completo"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    value={aplicarMascaraWhatsApp(novoTel)}
                    onChange={(e) => setNovoTel(extrairDigitos(e.target.value))}
                    placeholder="(31) 99999-9999"
                    className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Observação
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={novoObs}
                  onChange={(e) => setNovoObs(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                />
              </div>

              {novoErro && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                  {novoErro}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalNovoAberto(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-white/15 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={novoSalvando}
                  className="vw-gen-cta rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {novoSalvando ? 'Salvando...' : 'Salvar Agendamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Remarcar Agendamento */}
      {remarcarAlvo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="vw-gen-card w-full max-w-md rounded-2xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Remarcar — {remarcarAlvo.nome_cliente}
              </h3>
              <button
                type="button"
                onClick={() => setRemarcarAlvo(null)}
                aria-label="Fechar"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleConfirmarRemarcar(e)} className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Duração mantida: <strong>{remarcarAlvo.duracao_total_min} min</strong>. O horário antigo é liberado automaticamente ao salvar.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nova data
                  </label>
                  <input
                    type="date"
                    required
                    value={remarcarData}
                    onChange={(e) => setRemarcarData(e.target.value)}
                    className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Novo início (HH:MM)
                  </label>
                  <input
                    type="time"
                    required
                    value={remarcarHora}
                    onChange={(e) => setRemarcarHora(e.target.value)}
                    className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
              </div>

              {equipeAtiva.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Profissional
                  </label>
                  <select
                    value={remarcarProfId}
                    onChange={(e) => setRemarcarProfId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  >
                    <option value="">Sem preferência / automática</option>
                    {equipeAtiva
                      .filter((pr) =>
                        profissionalRealizaTodosServicos(
                          pr.servicos.map((v) => v.servico_id),
                          remarcarAlvo.servicos.map((s) => s.id),
                        ),
                      )
                      .map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {pr.nome}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {remarcarErro && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                  {remarcarErro}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRemarcarAlvo(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-white/15 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="vw-gen-cta rounded-xl px-4 py-2 text-xs font-semibold text-white"
                >
                  Confirmar Remarcação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
