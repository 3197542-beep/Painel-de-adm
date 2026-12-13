import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  DollarSign,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from '../../components/ConfirmDeleteModal';
import { ImagemSiteField } from '../../components/ImagemSiteField';
import { useSites } from '../../contexts/SitesContext';
import {
  listarAgendamentosPorSite,
  marcarComissaoPaga,
} from '../../data/agendamentosRepo';
import {
  alternarAtivoProfissional,
  atualizarProfissional,
  criarProfissional,
  excluirProfissional,
  listarProfissionaisPorSite,
  obterProximoAgendamentoPorProfissional,
  reordenarProfissionais,
} from '../../data/profissionaisRepo';
import {
  formatarDataSP,
  formatarIntervaloSP,
  obterPartesSaoPaulo,
} from '../../lib/agenda';
import {
  formatarMesIsoSP,
  gerarCsvComissoes,
  gerarRelatorioComissoesMensal,
} from '../../lib/comissao';
import { MAX_BUSCA_LEN, formatarReais } from '../../lib/metricas';
import { resolverSrcImagemSite } from '../../lib/midia';
import {
  DIAS_SEMANA_PROFISSIONAL,
  criarHorariosProfissionalPadrao,
} from '../../sites/schema';
import { formatarPrecoSite } from '../../sites/templates/shared';
import type {
  Agendamento,
  Profissional,
  ProfissionalHorarioDia,
  ProfissionalHorariosConfig,
  ProfissionalServicoVinculo,
  SiteConfig,
} from '../../sites/types';

type FiltroEquipe = 'todas' | 'ativas' | 'inativas';
type AbaProfissionais = 'equipe' | 'comissoes';

function obterIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'PR';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function clonarHorarios(h: ProfissionalHorariosConfig): ProfissionalHorariosConfig {
  return {
    usar_horario_salao: Boolean(h.usar_horario_salao),
    dias: h.dias.map((d) => ({
      dia: d.dia,
      aberto: Boolean(d.aberto),
      turnos: d.turnos.map((t) => ({ inicio: t.inicio, fim: t.fim })),
    })),
    pausas: h.pausas.map((p) => ({ inicio: p.inicio, fim: p.fim })),
    dias_bloqueados: [...h.dias_bloqueados],
  };
}

export function GeradorProfissionaisPage() {
  const { siteId: paramSiteId } = useParams<{ siteId?: string }>();
  const { sites, loading: loadingSites, recarregarSites } = useSites();

  const [siteSelecionadoId, setSiteSelecionadoId] = useState<string>(paramSiteId ?? '');
  const [aba, setAba] = useState<AbaProfissionais>('equipe');
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<FiltroEquipe>('todas');

  const [equipe, setEquipe] = useState<Profissional[]>([]);
  const [agendamentos, setAgendamentos] = useState<Agendamento[]>([]);
  const [loadingDados, setLoadingDados] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  // Modal Criar / Editar
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoProf, setEditandoProf] = useState<Profissional | null>(null);
  const [formNome, setFormNome] = useState('');
  const [formEspecialidade, setFormEspecialidade] = useState('');
  const [formFotoPath, setFormFotoPath] = useState('');
  const [formFotoAlt, setFormFotoAlt] = useState('');
  const [formAtivo, setFormAtivo] = useState(true);
  const [formComissao, setFormComissao] = useState<string>('0');
  const [formServicos, setFormServicos] = useState<ProfissionalServicoVinculo[]>([]);
  const [formHorarios, setFormHorarios] = useState<ProfissionalHorariosConfig>(() =>
    criarHorariosProfissionalPadrao(),
  );
  const [novaDataBloqueada, setNovaDataBloqueada] = useState('');
  const [formErro, setFormErro] = useState<string | null>(null);
  const [formSalvando, setFormSalvando] = useState(false);

  // Modal Excluir
  const [deleteTarget, setDeleteTarget] = useState<Profissional | null>(null);

  // Comissões do mês
  const [mesIso, setMesIso] = useState<string>(() => formatarMesIsoSP());
  const [pagandoChave, setPagandoChave] = useState<string | null>(null);

  useEffect(() => {
    if (paramSiteId) {
      setSiteSelecionadoId(paramSiteId);
      return;
    }
    if (!siteSelecionadoId && sites.length > 0) {
      const preferido = sites.find((s) => s.config.agenda?.ativa) ?? sites[0];
      setSiteSelecionadoId(preferido.id);
    }
  }, [paramSiteId, siteSelecionadoId, sites]);

  const siteAtual = useMemo(
    () => sites.find((s) => s.id === siteSelecionadoId) ?? null,
    [siteSelecionadoId, sites],
  );

  const carregarDadosSite = useCallback(async () => {
    if (!siteAtual) {
      setEquipe([]);
      setAgendamentos([]);
      return;
    }
    setLoadingDados(true);
    setErro(null);
    try {
      const [profs, ags] = await Promise.all([
        listarProfissionaisPorSite(siteAtual.id, { incluirExcluidos: true }),
        listarAgendamentosPorSite(siteAtual.id),
      ]);
      setEquipe(profs);
      setAgendamentos(ags);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao carregar profissionais.');
    } finally {
      setLoadingDados(false);
    }
  }, [siteAtual]);

  useEffect(() => {
    void carregarDadosSite();
  }, [carregarDadosSite]);

  const equipeVisivel = useMemo(
    () => equipe.filter((p) => !p.excluido_em).sort((a, b) => a.ordem - b.ordem),
    [equipe],
  );

  const equipeFiltrada = useMemo(() => {
    const q = busca.trim().toLowerCase().slice(0, MAX_BUSCA_LEN);
    return equipeVisivel.filter((p) => {
      if (filtro === 'ativas' && !p.ativo) return false;
      if (filtro === 'inativas' && p.ativo) return false;
      if (!q) return true;
      return (
        p.nome.toLowerCase().includes(q) ||
        p.especialidade.toLowerCase().includes(q)
      );
    });
  }, [busca, equipeVisivel, filtro]);

  // Config estendida apenas para cômputo conjunto do limite de 2 MB de imagens (site + equipe)
  const configComFotosEquipe: SiteConfig | null = useMemo(() => {
    if (!siteAtual) return null;
    const outrasFotos = equipeVisivel
      .filter((p) => p.id !== editandoProf?.id && Boolean(p.foto_path))
      .map((p) => ({
        id: p.codigo_publico,
        nome: p.nome,
        especialidade: p.especialidade,
        foto: p.foto_path,
        fotoAlt: p.foto_alt || p.nome,
      }));
    return {
      ...siteAtual.config,
      agenda: {
        ativa: siteAtual.config.agenda?.ativa ?? false,
        passo_min: siteAtual.config.agenda?.passo_min ?? 10,
        intervalo_entre_min: siteAtual.config.agenda?.intervalo_entre_min ?? 0,
        antecedencia_min: siteAtual.config.agenda?.antecedencia_min ?? 60,
        limite_dias: siteAtual.config.agenda?.limite_dias ?? 30,
        pausas: siteAtual.config.agenda?.pausas ?? [],
        dias_bloqueados: siteAtual.config.agenda?.dias_bloqueados ?? [],
        profissionais: outrasFotos,
      },
    };
  }, [editandoProf?.id, equipeVisivel, siteAtual]);

  const abrirModalNovo = () => {
    if (!siteAtual) return;
    setEditandoProf(null);
    setFormNome('');
    setFormEspecialidade('');
    setFormFotoPath('');
    setFormFotoAlt('');
    setFormAtivo(true);
    setFormComissao('0');
    setFormServicos([]);
    setFormHorarios(criarHorariosProfissionalPadrao(siteAtual.config.horarios));
    setNovaDataBloqueada('');
    setFormErro(null);
    setModalAberto(true);
  };

  const abrirModalEditar = (prof: Profissional) => {
    setEditandoProf(prof);
    setFormNome(prof.nome);
    setFormEspecialidade(prof.especialidade);
    setFormFotoPath(prof.foto_path);
    setFormFotoAlt(prof.foto_alt);
    setFormAtivo(prof.ativo);
    setFormComissao(String(prof.comissao_percent));
    setFormServicos(prof.servicos.map((v) => ({ ...v })));
    setFormHorarios(clonarHorarios(prof.horarios));
    setNovaDataBloqueada('');
    setFormErro(null);
    setModalAberto(true);
  };

  const toggleServicoVinculo = (servicoId: string) => {
    setFormServicos((prev) => {
      const existe = prev.some((v) => v.servico_id === servicoId);
      if (existe) {
        return prev.filter((v) => v.servico_id !== servicoId);
      }
      return [
        ...prev,
        { servico_id: servicoId, duracao_min: null, preco: null, comissao_percent: null },
      ];
    });
  };

  const updateServicoOverride = (
    servicoId: string,
    patch: Partial<ProfissionalServicoVinculo>,
  ) => {
    setFormServicos((prev) =>
      prev.map((v) => (v.servico_id === servicoId ? { ...v, ...patch } : v)),
    );
  };

  const updateDiaHorario = (idx: number, patch: Partial<ProfissionalHorarioDia>) => {
    setFormHorarios((prev) => {
      const dias = [...prev.dias];
      dias[idx] = { ...dias[idx], ...patch };
      return { ...prev, dias };
    });
  };

  const copiarHorarioParaOutrosDias = (idxOrigem: number) => {
    setFormHorarios((prev) => {
      const origem = prev.dias[idxOrigem];
      if (!origem) return prev;
      const dias = prev.dias.map((d, i) =>
        i === idxOrigem
          ? d
          : {
              ...d,
              aberto: origem.aberto,
              turnos: origem.turnos.map((t) => ({ inicio: t.inicio, fim: t.fim })),
            },
      );
      return { ...prev, usar_horario_salao: false, dias };
    });
  };

  const usarHorarioDoSalao = () => {
    if (!siteAtual) return;
    const base = criarHorariosProfissionalPadrao(siteAtual.config.horarios);
    setFormHorarios((prev) => ({
      ...base,
      usar_horario_salao: true,
      pausas: prev.pausas,
      dias_bloqueados: prev.dias_bloqueados,
    }));
  };

  const handleSalvarProfissional = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteAtual) return;
    setFormErro(null);

    const pct = Number(String(formComissao).replace(',', '.'));
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setFormErro('Informe um percentual de comissão válido entre 0 e 100%.');
      return;
    }

    setFormSalvando(true);
    try {
      const payload = {
        site_id: siteAtual.id,
        nome: formNome.trim(),
        especialidade: formEspecialidade.trim(),
        foto_path: formFotoPath,
        foto_alt: formFotoPath ? formFotoAlt.trim() || formNome.trim() : '',
        ativo: formAtivo,
        ordem: editandoProf ? editandoProf.ordem : equipeVisivel.length,
        horarios: formHorarios,
        comissao_percent: Math.round(pct * 100) / 100,
        servicos: formServicos,
      };

      if (editandoProf) {
        await atualizarProfissional(editandoProf.id, siteAtual.id, payload);
        setSucesso(`Profissional "${payload.nome}" atualizada.`);
      } else {
        await criarProfissional(payload);
        setSucesso(`Profissional "${payload.nome}" adicionada à equipe.`);
      }
      setModalAberto(false);
      await carregarDadosSite();
      await recarregarSites();
    } catch (err) {
      setFormErro(err instanceof Error ? err.message : 'Não foi possível salvar a profissional.');
    } finally {
      setFormSalvando(false);
    }
  };

  const handleToggleAtivo = async (prof: Profissional) => {
    if (!siteAtual) return;
    setErro(null);
    setSucesso(null);
    try {
      await alternarAtivoProfissional(prof.id, siteAtual.id, !prof.ativo);
      setSucesso(
        !prof.ativo
          ? `"${prof.nome}" ativada para novos agendamentos.`
          : `"${prof.nome}" desativada (ocultada de novos agendamentos).`,
      );
      await carregarDadosSite();
      await recarregarSites();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao atualizar status.');
    }
  };

  const handleMoverOrdem = async (prof: Profissional, delta: -1 | 1) => {
    if (!siteAtual) return;
    const idx = equipeVisivel.findIndex((p) => p.id === prof.id);
    const destino = idx + delta;
    if (idx === -1 || destino < 0 || destino >= equipeVisivel.length) return;
    const ids = equipeVisivel.map((p) => p.id);
    const [removido] = ids.splice(idx, 1);
    ids.splice(destino, 0, removido);
    setErro(null);
    try {
      await reordenarProfissionais(siteAtual.id, ids);
      await carregarDadosSite();
      await recarregarSites();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao reordenar equipe.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!siteAtual || !deleteTarget) return;
    setErro(null);
    setSucesso(null);
    try {
      await excluirProfissional(deleteTarget.id, siteAtual.id);
      setSucesso(
        `Profissional "${deleteTarget.nome}" excluída da lista ativa (histórico e comissões preservados).`,
      );
      setDeleteTarget(null);
      await carregarDadosSite();
      await recarregarSites();
    } catch (err) {
      setDeleteTarget(null);
      setErro(err instanceof Error ? err.message : 'Não foi possível excluir a profissional.');
    }
  };

  const relatorioMes = useMemo(
    () =>
      gerarRelatorioComissoesMensal({
        mesIso,
        agendamentos,
        profissionais: equipe,
      }),
    [agendamentos, equipe, mesIso],
  );

  const handleMarcarGrupoPago = async (
    profKey: string,
    agIdsPendentes: string[],
    paga: boolean,
  ) => {
    if (!siteAtual || agIdsPendentes.length === 0) return;
    setPagandoChave(profKey);
    setErro(null);
    setSucesso(null);
    try {
      await marcarComissaoPaga(agIdsPendentes, siteAtual.id, paga);
      setSucesso(
        paga
          ? `${agIdsPendentes.length} comissão(ões) marcada(s) como paga(s).`
          : 'Marcação de pagamento revertida.',
      );
      await carregarDadosSite();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao registrar pagamento.');
    } finally {
      setPagandoChave(null);
    }
  };

  const handleExportarCsvComissoes = () => {
    if (!siteAtual) return;
    const csv = gerarCsvComissoes(relatorioMes);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comissoes-${siteAtual.slug}-${mesIso}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loadingSites && sites.length === 0) {
    return (
      <div className="vw-gen-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Carregando sites e equipe...
      </div>
    );
  }

  if (sites.length === 0) {
    return (
      <div className="vw-gen-card rounded-2xl p-10 text-center">
        <Users className="mx-auto h-9 w-9 text-violet-400" />
        <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
          Nenhum site criado ainda
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Crie um site primeiro para cadastrar profissionais, turnos e comissões.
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
            Profissionais
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Equipe isolada por site, serviços realizados, turnos individuais e fechamento de comissões.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {siteAtual && (
            <Link
              to={`/gerador/agenda/${encodeURIComponent(siteAtual.id)}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
            >
              <Calendar className="h-4 w-4" />
              <span>Ver Agenda</span>
            </Link>
          )}
          <button
            type="button"
            disabled={!siteAtual}
            onClick={abrirModalNovo}
            className="vw-gen-cta inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            <span>Adicionar profissional</span>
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

      {/* Seletor de Site + Abas */}
      <div className="vw-gen-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-md">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Site isolado
          </label>
          <select
            value={siteSelecionadoId}
            onChange={(e) => {
              setSiteSelecionadoId(e.target.value);
              setErro(null);
              setSucesso(null);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
          >
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.config.nomeNegocio} (/s/{s.slug})
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-slate-950/70">
          <button
            type="button"
            onClick={() => setAba('equipe')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              aba === 'equipe'
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Equipe ({equipeVisivel.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAba('comissoes')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              aba === 'comissoes'
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <DollarSign className="h-3.5 w-3.5" />
            <span>Comissões</span>
          </button>
        </div>
      </div>

      {/* ABA EQUIPE */}
      {aba === 'equipe' && (
        <div className="space-y-4">
          {/* Busca + Filtro */}
          <div className="vw-gen-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                maxLength={MAX_BUSCA_LEN}
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar profissional por nome..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-slate-950/60">
              {(['todas', 'ativas', 'inativas'] as const).map((op) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => setFiltro(op)}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                    filtro === op
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {op === 'todas' ? 'Todas' : op === 'ativas' ? 'Ativas' : 'Inativas'}
                </button>
              ))}
            </div>
          </div>

          {loadingDados && equipe.length === 0 ? (
            <div className="vw-gen-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Carregando equipe...
            </div>
          ) : equipeVisivel.length === 0 ? (
            <div className="vw-gen-card rounded-2xl p-10 text-center">
              <Users className="mx-auto h-9 w-9 text-violet-400" />
              <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                Nenhuma profissional cadastrada ainda.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Cadastre sua equipe para liberar seleção de profissional, turnos individuais e comissões.
              </p>
              <button
                type="button"
                onClick={abrirModalNovo}
                className="vw-gen-cta mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>Adicionar profissional</span>
              </button>
            </div>
          ) : equipeFiltrada.length === 0 ? (
            <div className="vw-gen-card rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhuma profissional encontrada para os filtros aplicados.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {equipeFiltrada.map((prof, idx) => {
                const fotoSrc = resolverSrcImagemSite(prof.foto_path);
                const proxAg = obterProximoAgendamentoPorProfissional(agendamentos, prof);
                const qtdServicos = prof.servicos.length;
                const posReal = equipeVisivel.findIndex((p) => p.id === prof.id);

                return (
                  <article
                    key={prof.id}
                    className="vw-gen-card flex flex-col justify-between gap-4 rounded-2xl p-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {fotoSrc ? (
                            <img
                              src={fotoSrc}
                              alt={prof.foto_alt || prof.nome}
                              width={52}
                              height={52}
                              className="h-13 w-13 shrink-0 rounded-xl border border-slate-200 object-cover dark:border-white/15"
                            />
                          ) : (
                            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/25 to-sky-500/25 text-sm font-bold text-violet-700 dark:text-violet-200">
                              {obterIniciais(prof.nome)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {prof.nome}
                            </h3>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {prof.especialidade || 'Especialista'}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
                            prof.ativo
                              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                              : 'border-slate-400/30 bg-slate-500/15 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {prof.ativo ? 'Ativa' : 'Inativa'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs dark:border-white/10 dark:bg-slate-950/50">
                        <div>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Serviços realizados
                          </span>
                          <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                            {qtdServicos} {qtdServicos === 1 ? 'serviço' : 'serviços'}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Comissão padrão
                          </span>
                          <span className="font-mono-tabular font-bold text-violet-600 dark:text-violet-300">
                            {prof.comissao_percent}%
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5">
                        <span className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          <Clock className="h-3 w-3 text-violet-400" />
                          <span>Próximo agendamento</span>
                        </span>
                        {proxAg ? (
                          <p className="font-mono-tabular truncate font-semibold text-slate-800 dark:text-slate-100">
                            {formatarDataSP(proxAg.inicio)} · {formatarIntervaloSP(proxAg.inicio, proxAg.fim)} — {proxAg.nome_cliente}
                          </p>
                        ) : (
                          <p className="text-slate-500 dark:text-slate-400">
                            Sem agendamentos futuros
                          </p>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {prof.horarios.usar_horario_salao
                          ? 'Segue o horário do estabelecimento'
                          : 'Horário próprio configurado'}
                        {prof.horarios.dias_bloqueados.length > 0
                          ? ` · ${prof.horarios.dias_bloqueados.length} data(s) bloqueada(s)`
                          : ''}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => abrirModalEditar(prof)}
                          className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleAtivo(prof)}
                          className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                            prof.ativo
                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200'
                              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
                          }`}
                        >
                          {prof.ativo ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                          <span>{prof.ativo ? 'Desativar' : 'Ativar'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={posReal <= 0}
                          onClick={() => void handleMoverOrdem(prof, -1)}
                          aria-label={`Subir ${prof.nome}`}
                          className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 disabled:opacity-35 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                          <span>Subir</span>
                        </button>
                        <button
                          type="button"
                          disabled={posReal === -1 || posReal >= equipeVisivel.length - 1}
                          onClick={() => void handleMoverOrdem(prof, 1)}
                          aria-label={`Descer ${prof.nome}`}
                          className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 disabled:opacity-35 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                          <span>Descer</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(prof)}
                          className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl border border-rose-500/25 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA COMISSÕES DO MÊS */}
      {aba === 'comissoes' && (
        <div className="space-y-5">
          <div className="vw-gen-card flex flex-wrap items-end justify-between gap-3 rounded-2xl p-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Mês de referência
              </label>
              <input
                type="month"
                value={mesIso}
                onChange={(e) => setMesIso(e.target.value)}
                className="font-mono-tabular rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
              />
            </div>

            <button
              type="button"
              onClick={handleExportarCsvComissoes}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-500/20 dark:text-violet-200"
            >
              <Download className="h-4 w-4" />
              <span>Exportar CSV</span>
            </button>
          </div>

          {/* KPIs do mês */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="vw-gen-card rounded-2xl p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Atendimentos concluídos
              </p>
              <p className="font-mono-tabular mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {relatorioMes.total_concluidos}
              </p>
            </div>
            <div className="vw-gen-card rounded-2xl p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Faturamento concluído
              </p>
              <p className="font-mono-tabular mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {formatarReais(relatorioMes.faturamento_total)}
              </p>
            </div>
            <div className="vw-gen-card rounded-2xl p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Comissões totais
              </p>
              <p className="font-mono-tabular mt-1 text-xl font-bold text-violet-600 dark:text-violet-300">
                {formatarReais(relatorioMes.comissao_total)}
              </p>
            </div>
            <div className="vw-gen-card rounded-2xl p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                A pagar / Pagas
              </p>
              <p className="font-mono-tabular mt-1 text-sm font-bold text-amber-600 dark:text-amber-300">
                Pendente: {formatarReais(relatorioMes.comissao_pendente_valor)}
              </p>
              <p className="font-mono-tabular text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Pago: {formatarReais(relatorioMes.comissao_paga_valor)}
              </p>
            </div>
          </div>

          {relatorioMes.por_profissional.length === 0 ? (
            <div className="vw-gen-card rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhum atendimento concluído neste mês para calcular comissões.
            </div>
          ) : (
            <div className="space-y-4">
              {relatorioMes.por_profissional.map((grupo) => {
                const pendentesIds = grupo.agendamentos
                  .filter((ag) => !ag.comissao_paga)
                  .map((ag) => ag.id);
                const chaveGrupo = grupo.profissional_id ?? '__sem__';

                return (
                  <section
                    key={chaveGrupo}
                    className="vw-gen-card space-y-3 rounded-2xl p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {grupo.profissional_nome}
                          </h3>
                          {grupo.excluido ? (
                            <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-200">
                              Excluída (histórico)
                            </span>
                          ) : !grupo.profissional_ativo ? (
                            <span className="rounded-md bg-slate-500/15 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                              Inativa
                            </span>
                          ) : null}
                        </div>
                        <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                          {grupo.atendimentos_concluidos} concluído(s) · Faturamento:{' '}
                          <strong className="text-slate-800 dark:text-slate-100">
                            {formatarReais(grupo.faturamento_total)}
                          </strong>{' '}
                          · Comissão:{' '}
                          <strong className="text-violet-600 dark:text-violet-300">
                            {formatarReais(grupo.comissao_total)}
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {pendentesIds.length > 0 ? (
                          <button
                            type="button"
                            disabled={pagandoChave === chaveGrupo}
                            onClick={() =>
                              void handleMarcarGrupoPago(chaveGrupo, pendentesIds, true)
                            }
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            <BadgeCheck className="h-3.5 w-3.5" />
                            <span>
                              Marcar como paga ({formatarReais(grupo.comissao_pendente_valor)})
                            </span>
                          </button>
                        ) : grupo.atendimentos_concluidos > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Tudo pago</span>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {grupo.agendamentos.length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
                            <tr>
                              <th className="px-3 py-2 font-semibold">Data</th>
                              <th className="px-3 py-2 font-semibold">Cliente / Serviços</th>
                              <th className="px-3 py-2 text-right font-semibold">Valor</th>
                              <th className="px-3 py-2 text-right font-semibold">%</th>
                              <th className="px-3 py-2 text-right font-semibold">Comissão</th>
                              <th className="px-3 py-2 text-right font-semibold">Situação</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                            {grupo.agendamentos.map((ag) => (
                              <tr key={ag.id} className="bg-white/60 dark:bg-transparent">
                                <td className="font-mono-tabular whitespace-nowrap px-3 py-2 text-slate-700 dark:text-slate-200">
                                  {formatarDataSP(ag.inicio)} ({obterPartesSaoPaulo(ag.inicio).horaMinuto})
                                </td>
                                <td className="px-3 py-2">
                                  <p className="font-semibold text-slate-900 dark:text-white">
                                    {ag.nome_cliente}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {ag.servicos.map((s) => s.nome).join(' + ')}
                                  </p>
                                </td>
                                <td className="font-mono-tabular whitespace-nowrap px-3 py-2 text-right text-slate-700 dark:text-slate-200">
                                  {formatarReais(ag.valor_servico ?? ag.preco_total)}
                                </td>
                                <td className="font-mono-tabular whitespace-nowrap px-3 py-2 text-right text-slate-500 dark:text-slate-400">
                                  {Number(ag.comissao_percent ?? 0).toFixed(2)}%
                                </td>
                                <td className="font-mono-tabular whitespace-nowrap px-3 py-2 text-right font-bold text-violet-600 dark:text-violet-300">
                                  {formatarReais(ag.comissao_valor ?? 0)}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleMarcarGrupoPago(
                                        ag.id,
                                        [ag.id],
                                        !ag.comissao_paga,
                                      )
                                    }
                                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                                      ag.comissao_paga
                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-200'
                                    }`}
                                  >
                                    {ag.comissao_paga ? 'Paga' : 'A pagar'}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL CRIAR / EDITAR PROFISSIONAL */}
      {modalAberto && siteAtual && configComFotosEquipe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4">
          <div className="vw-gen-card max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editandoProf
                  ? `Editar profissional — ${editandoProf.nome}`
                  : 'Adicionar profissional'}
              </h3>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                aria-label="Fechar"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSalvarProfissional(e)} className="space-y-5">
              {/* Dados básicos */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nome completo *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formNome}
                    onChange={(e) => setFormNome(e.target.value)}
                    placeholder="Ex.: Juliana Souza"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Especialidade (até 60 caracteres)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={formEspecialidade}
                    onChange={(e) => setFormEspecialidade(e.target.value)}
                    placeholder="Ex.: Manicure & Nail Designer"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Comissão padrão (%) — 0 a 100
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={formComissao}
                    onChange={(e) => setFormComissao(e.target.value)}
                    className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formAtivo}
                    onClick={() => setFormAtivo((v) => !v)}
                    className={`flex min-h-[38px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold ${
                      formAtivo
                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                        : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300'
                    }`}
                  >
                    <span>Status para agendamentos</span>
                    <span>{formAtivo ? 'Ativa (Sim)' : 'Inativa (Não)'}</span>
                  </button>
                </div>
              </div>

              {/* Foto segura (mesma regra de EXIF + magic bytes + 2MB) */}
              <ImagemSiteField
                label="Foto da profissional (opcional)"
                compacto
                siteId={siteAtual.id}
                configAtual={configComFotosEquipe}
                url={formFotoPath}
                alt={formFotoAlt}
                sugestaoAlt={formNome || 'Foto da profissional'}
                onChange={(novoUrl, novoAlt) => {
                  setFormFotoPath(novoUrl);
                  setFormFotoAlt(novoUrl ? novoAlt : '');
                }}
              />

              {/* Serviços realizados + overrides opcionais */}
              <div className="space-y-2.5 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Serviços que realiza ({formServicos.length} selecionado(s))
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Só os serviços marcados poderão ser agendados com esta profissional. Deixe duração, preço ou comissão em branco para usar o padrão.
                  </p>
                </div>

                {siteAtual.config.servicos.length === 0 ? (
                  <p className="text-xs text-amber-600 dark:text-amber-300">
                    Este site ainda não possui serviços cadastrados.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {siteAtual.config.servicos.map((srv) => {
                      const vinc = formServicos.find((v) => v.servico_id === srv.id);
                      const marcado = Boolean(vinc);
                      return (
                        <div
                          key={srv.id}
                          className={`rounded-xl border p-3 transition-colors ${
                            marcado
                              ? 'border-violet-500/50 bg-violet-500/10'
                              : 'border-slate-200 bg-slate-50/60 dark:border-white/10 dark:bg-slate-950/40'
                          }`}
                        >
                          <label className="flex cursor-pointer items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                              <input
                                type="checkbox"
                                checked={marcado}
                                onChange={() => toggleServicoVinculo(srv.id)}
                                className="rounded border-slate-300"
                              />
                              <span>{srv.nome}</span>
                            </span>
                            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              Padrão: {srv.duracao_min ?? 30} min · {formatarPrecoSite(srv.preco)}
                            </span>
                          </label>

                          {marcado && vinc && (
                            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <div>
                                <label className="mb-0.5 block text-[10px] text-slate-500 dark:text-slate-400">
                                  Duração própria (min)
                                </label>
                                <input
                                  type="number"
                                  min={5}
                                  max={480}
                                  value={vinc.duracao_min ?? ''}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    updateServicoOverride(srv.id, {
                                      duracao_min: raw === '' ? null : Math.trunc(Number(raw)),
                                    });
                                  }}
                                  placeholder={`Padrão (${srv.duracao_min ?? 30})`}
                                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                                />
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[10px] text-slate-500 dark:text-slate-400">
                                  Preço próprio (R$)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  value={vinc.preco ?? ''}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    updateServicoOverride(srv.id, {
                                      preco: raw === '' ? null : Number(raw),
                                    });
                                  }}
                                  placeholder={srv.preco !== null ? `Padrão (${srv.preco})` : 'Sob consulta'}
                                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                                />
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[10px] text-slate-500 dark:text-slate-400">
                                  Comissão própria (%)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step="0.01"
                                  value={vinc.comissao_percent ?? ''}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    updateServicoOverride(srv.id, {
                                      comissao_percent: raw === '' ? null : Number(raw),
                                    });
                                  }}
                                  placeholder={`Padrão (${formComissao || 0}%)`}
                                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Horários individuais */}
              <div className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Horários individuais da profissional
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Os horários livres no site são sempre a interseção com o horário do estabelecimento.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={usarHorarioDoSalao}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-[11px] font-semibold ${
                        formHorarios.usar_horario_salao
                          ? 'border-violet-500 bg-violet-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Usar o horário do salão</span>
                    </button>
                    {formHorarios.usar_horario_salao && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormHorarios((prev) => ({
                            ...prev,
                            usar_horario_salao: false,
                          }))
                        }
                        className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                      >
                        Personalizar turnos
                      </button>
                    )}
                  </div>
                </div>

                {!formHorarios.usar_horario_salao && (
                  <div className="space-y-2">
                    {(formHorarios.dias ?? []).map((diaCfg, dIdx) => (
                      <div
                        key={diaCfg.dia || DIAS_SEMANA_PROFISSIONAL[dIdx]}
                        className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-slate-950/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-20 text-xs font-bold text-slate-800 dark:text-slate-100">
                              {diaCfg.dia}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateDiaHorario(dIdx, {
                                  aberto: !diaCfg.aberto,
                                  turnos:
                                    !diaCfg.aberto && diaCfg.turnos.length === 0
                                      ? [{ inicio: '09:00', fim: '18:00' }]
                                      : diaCfg.turnos,
                                })
                              }
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                                diaCfg.aberto
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                              }`}
                            >
                              {diaCfg.aberto ? 'Atende' : 'Folga'}
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {diaCfg.aberto && diaCfg.turnos.length < 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateDiaHorario(dIdx, {
                                    turnos: [
                                      ...diaCfg.turnos,
                                      { inicio: '14:00', fim: '18:00' },
                                    ],
                                  })
                                }
                                className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[10px] font-semibold text-violet-700 dark:text-violet-200"
                              >
                                + 2º turno
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => copiarHorarioParaOutrosDias(dIdx)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300"
                            >
                              <Copy className="h-3 w-3" />
                              <span>Copiar horário para outros dias</span>
                            </button>
                          </div>
                        </div>

                        {diaCfg.aberto && (
                          <div className="space-y-1.5">
                            {diaCfg.turnos.map((turno, tIdx) => (
                              <div key={tIdx} className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Turno {tIdx + 1}:
                                </span>
                                <input
                                  type="time"
                                  value={turno.inicio}
                                  onChange={(e) => {
                                    const next = [...diaCfg.turnos];
                                    next[tIdx] = { ...turno, inicio: e.target.value };
                                    updateDiaHorario(dIdx, { turnos: next });
                                  }}
                                  className="font-mono-tabular rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                                />
                                <span className="text-[11px] text-slate-400">até</span>
                                <input
                                  type="time"
                                  value={turno.fim}
                                  onChange={(e) => {
                                    const next = [...diaCfg.turnos];
                                    next[tIdx] = { ...turno, fim: e.target.value };
                                    updateDiaHorario(dIdx, { turnos: next });
                                  }}
                                  className="font-mono-tabular rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                                />
                                {diaCfg.turnos.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDiaHorario(dIdx, {
                                        turnos: diaCfg.turnos.filter((_, i) => i !== tIdx),
                                      })
                                    }
                                    aria-label="Remover turno"
                                    className="p-1 text-rose-500"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Pausas individuais & Bloqueios */}
                <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-3 dark:border-white/10 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Pausas individuais
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormHorarios((prev) => ({
                            ...prev,
                            pausas: [...prev.pausas, { inicio: '12:00', fim: '13:00' }],
                          }))
                        }
                        className="text-[11px] font-semibold text-violet-600 hover:underline dark:text-violet-300"
                      >
                        + Pausa
                      </button>
                    </div>
                    {formHorarios.pausas.map((pausa, pIdx) => (
                      <div key={pIdx} className="mb-1.5 flex items-center gap-1.5">
                        <input
                          type="time"
                          value={pausa.inicio}
                          onChange={(e) => {
                            const next = [...formHorarios.pausas];
                            next[pIdx] = { ...pausa, inicio: e.target.value };
                            setFormHorarios((prev) => ({ ...prev, pausas: next }));
                          }}
                          className="font-mono-tabular rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        />
                        <span className="text-[11px] text-slate-400">às</span>
                        <input
                          type="time"
                          value={pausa.fim}
                          onChange={(e) => {
                            const next = [...formHorarios.pausas];
                            next[pIdx] = { ...pausa, fim: e.target.value };
                            setFormHorarios((prev) => ({ ...prev, pausas: next }));
                          }}
                          className="font-mono-tabular rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFormHorarios((prev) => ({
                              ...prev,
                              pausas: prev.pausas.filter((_, i) => i !== pIdx),
                            }))
                          }
                          aria-label="Remover pausa"
                          className="p-1 text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Datas bloqueadas (férias, atestado)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="date"
                        value={novaDataBloqueada}
                        onChange={(e) => setNovaDataBloqueada(e.target.value)}
                        className="font-mono-tabular flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!novaDataBloqueada) return;
                          if (!formHorarios.dias_bloqueados.includes(novaDataBloqueada)) {
                            setFormHorarios((prev) => ({
                              ...prev,
                              dias_bloqueados: [...prev.dias_bloqueados, novaDataBloqueada],
                            }));
                          }
                          setNovaDataBloqueada('');
                        }}
                        className="rounded-lg bg-violet-600 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        Bloquear
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {formHorarios.dias_bloqueados.map((dt) => (
                        <button
                          key={dt}
                          type="button"
                          onClick={() =>
                            setFormHorarios((prev) => ({
                              ...prev,
                              dias_bloqueados: prev.dias_bloqueados.filter((d) => d !== dt),
                            }))
                          }
                          className="font-mono-tabular inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700 dark:text-rose-200"
                        >
                          <span>{dt}</span>
                          <span>×</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {formErro && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-200">
                  {formErro}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-white/15 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={formSalvando}
                  className="vw-gen-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{formSalvando ? 'Salvando...' : 'Salvar profissional'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Excluir profissional"
        description={
          deleteTarget
            ? `Confirma a exclusão de "${deleteTarget.nome}"? Agendamentos passados e relatórios de comissões serão preservados; se houver agendamentos futuros, desative ou remarque antes.`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
