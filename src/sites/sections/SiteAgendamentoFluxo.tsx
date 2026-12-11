import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  MessageCircle,
  RefreshCw,
  Scissors,
  Stethoscope,
  User,
  XCircle,
} from 'lucide-react';
import {
  AGENDA_CONFIG_PADRAO,
  calcularDuracaoTotalMin,
  clampDuracaoMin,
  formatarDataSP,
  formatarHoraSP,
  formatarIntervaloSP,
  gerarHorariosLivres,
  obterExpedienteParaData,
  obterPartesSaoPaulo,
} from '../../lib/agenda';
import {
  cancelarAgendamentoPorCodigo,
  criarAgendamentoPublico,
  listarHorariosLivresPublico,
  remarcarAgendamentoPorCodigo,
} from '../../data/agendamentosRepo';
import { resolverSrcImagemSite } from '../../lib/midia';
import { aplicarMascaraWhatsApp, extrairDigitos } from '../../lib/metricas';
import { linkWhatsappSite } from '../schema';
import type { Agendamento, HorarioLivreSlot, SiteConfig } from '../types';
import { formatarPrecoSite } from '../templates/shared';

const MESES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const DIAS_SEMANA_CURTOS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function somarDiasIsoSP(dataIso: string, dias: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataIso);
  if (!m) return dataIso;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + dias));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`;
}

function obterGradeMes(ano: number, mesZeroIdx: number): Array<{
  dataIso: string;
  dia: number;
  mesAtual: boolean;
}> {
  const primeiroDiaSemana = new Date(Date.UTC(ano, mesZeroIdx, 1)).getUTCDay();
  const diasNoMes = new Date(Date.UTC(ano, mesZeroIdx + 1, 0)).getUTCDate();
  const inicioGrade = new Date(Date.UTC(ano, mesZeroIdx, 1 - primeiroDiaSemana));

  const totalCelulas = Math.ceil((primeiroDiaSemana + diasNoMes) / 7) * 7;
  const celulas: Array<{ dataIso: string; dia: number; mesAtual: boolean }> = [];
  const p = (n: number) => String(n).padStart(2, '0');

  for (let i = 0; i < totalCelulas; i++) {
    const dt = new Date(inicioGrade.getTime() + i * 86_400_000);
    const dataIso = `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`;
    celulas.push({
      dataIso,
      dia: dt.getUTCDate(),
      mesAtual: dt.getUTCMonth() === mesZeroIdx,
    });
  }
  return celulas;
}

export function SiteAgendamentoFluxo({
  siteId,
  siteSlug,
  config,
  modelo = 'padrao',
  titulo = 'Agende seu horário',
  subtitulo = 'Escolha o serviço, data e horário que deseja.',
  modoPreview = false,
}: {
  siteId: string;
  siteSlug?: string;
  config: SiteConfig;
  modelo?: 'barbearia' | 'restaurante' | 'clinica' | 'padrao';
  titulo?: string;
  subtitulo?: string;
  modoPreview?: boolean;
}) {
  if (config.secoes?.agendamento === false || config.agenda?.ativa !== true || config.servicos.length === 0) {
    return null;
  }
  return (
    <SiteAgendamentoFluxoConteudo
      siteId={siteId}
      siteSlug={siteSlug}
      config={config}
      modelo={modelo}
      titulo={titulo}
      subtitulo={subtitulo}
      modoPreview={modoPreview}
    />
  );
}

function SiteAgendamentoFluxoConteudo({
  siteId,
  siteSlug,
  config,
  modelo,
  titulo,
  subtitulo,
  modoPreview = false,
}: {
  siteId: string;
  siteSlug?: string;
  config: SiteConfig;
  modelo: 'barbearia' | 'restaurante' | 'clinica' | 'padrao';
  titulo: string;
  subtitulo: string;
  modoPreview?: boolean;
}) {
  const agendaCfg = useMemo(
    () => ({ ...AGENDA_CONFIG_PADRAO, ...(config.agenda ?? {}) }),
    [config.agenda],
  );

  const hojePartes = obterPartesSaoPaulo(new Date());
  const hojeSP = hojePartes.dataIso;
  const maxDataSP = somarDiasIsoSP(hojeSP, agendaCfg.limite_dias);

  const [selecionadosIds, setSelecionadosIds] = useState<string[]>(() =>
    config.servicos[0] ? [config.servicos[0].id] : [],
  );
  const [profissionalId, setProfissionalId] = useState<string>(
    () => agendaCfg.profissionais[0]?.id ?? '',
  );
  const [dataEscolhida, setDataEscolhida] = useState<string>(hojeSP);
  const [mesVisivel, setMesVisivel] = useState<{ ano: number; mesZero: number }>({
    ano: hojePartes.ano,
    mesZero: hojePartes.mes - 1,
  });

  const [slots, setSlots] = useState<HorarioLivreSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [slotEscolhido, setSlotEscolhido] = useState<HorarioLivreSlot | null>(null);
  const [passoMobile, setPassoMobile] = useState<1 | 2 | 3 | 4>(1);

  const [nomeCliente, setNomeCliente] = useState('');
  const [telefone, setTelefone] = useState('');
  const [observacao, setObservacao] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [confirmado, setConfirmado] = useState<{
    agendamento: Agendamento;
    codigo: string;
  } | null>(null);

  const [abaGerenciar, setAbaGerenciar] = useState<'agendar' | 'codigo'>('agendar');
  const [codigoInput, setCodigoInput] = useState('');
  const [acaoCodigoMsg, setAcaoCodigoMsg] = useState<string | null>(null);
  const [acaoCodigoErro, setAcaoCodigoErro] = useState<string | null>(null);
  const [remarcarData, setRemarcarData] = useState(hojeSP);
  const [remarcarSlots, setRemarcarSlots] = useState<HorarioLivreSlot[]>([]);
  const [remarcarInicioIso, setRemarcarInicioIso] = useState('');

  const servicosSelecionados = useMemo(
    () => config.servicos.filter((s) => selecionadosIds.includes(s.id)),
    [config.servicos, selecionadosIds],
  );

  const duracaoTotalMin = useMemo(
    () => calcularDuracaoTotalMin(servicosSelecionados, agendaCfg.intervalo_entre_min),
    [agendaCfg.intervalo_entre_min, servicosSelecionados],
  );

  const precoTotal = useMemo(
    () =>
      Math.round(
        servicosSelecionados.reduce(
          (acc, s) => acc + (typeof s.preco === 'number' ? s.preco : 0),
          0,
        ) * 100,
      ) / 100,
    [servicosSelecionados],
  );

  const profParaConsulta =
    agendaCfg.profissionais.length > 0 ? profissionalId || agendaCfg.profissionais[0].id : null;

  const profissionalSelecionado = useMemo(
    () => agendaCfg.profissionais.find((p) => p.id === profParaConsulta) ?? null,
    [agendaCfg.profissionais, profParaConsulta],
  );

  const celulasMes = useMemo(
    () => obterGradeMes(mesVisivel.ano, mesVisivel.mesZero),
    [mesVisivel.ano, mesVisivel.mesZero],
  );

  useEffect(() => {
    setSlotEscolhido(null);
    if (servicosSelecionados.length === 0) {
      setSlots([]);
      return;
    }

    if (modoPreview) {
      const expediente = obterExpedienteParaData(config.horarios, dataEscolhida);
      setSlots(
        gerarHorariosLivres({
          data: dataEscolhida,
          duracaoTotal: duracaoTotalMin,
          expediente,
          pausas: agendaCfg.pausas,
          agendamentos: [],
          passo: agendaCfg.passo_min,
          antecedencia: agendaCfg.antecedencia_min,
          limiteDias: agendaCfg.limite_dias,
          bloqueios: agendaCfg.dias_bloqueados,
          profissionalId: profParaConsulta,
        }),
      );
      return;
    }

    let ativo = true;
    setLoadingSlots(true);
    setErro(null);

    void listarHorariosLivresPublico({
      slug: siteSlug,
      siteId,
      data: dataEscolhida,
      servicoIds: servicosSelecionados.map((s) => s.id),
      profissionalId: profParaConsulta,
    })
      .then((res) => {
        if (ativo) {
          setSlots(res);
          setLoadingSlots(false);
        }
      })
      .catch(() => {
        if (ativo) {
          setSlots([]);
          setLoadingSlots(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [
    agendaCfg.antecedencia_min,
    agendaCfg.dias_bloqueados,
    agendaCfg.limite_dias,
    agendaCfg.passo_min,
    agendaCfg.pausas,
    config.horarios,
    dataEscolhida,
    duracaoTotalMin,
    modoPreview,
    profParaConsulta,
    servicosSelecionados,
    siteId,
    siteSlug,
  ]);

  useEffect(() => {
    if (abaGerenciar !== 'codigo' || modoPreview) return;
    const idsConsulta =
      servicosSelecionados.length > 0
        ? servicosSelecionados.map((s) => s.id)
        : config.servicos[0]
          ? [config.servicos[0].id]
          : [];
    if (idsConsulta.length === 0) {
      setRemarcarSlots([]);
      return;
    }

    let ativo = true;
    void listarHorariosLivresPublico({
      slug: siteSlug,
      siteId,
      data: remarcarData,
      servicoIds: idsConsulta,
      profissionalId: profParaConsulta,
    })
      .then((res) => {
        if (ativo) {
          setRemarcarSlots(res);
          setRemarcarInicioIso('');
        }
      })
      .catch(() => {
        if (ativo) setRemarcarSlots([]);
      });

    return () => {
      ativo = false;
    };
  }, [
    abaGerenciar,
    config.servicos,
    modoPreview,
    profParaConsulta,
    remarcarData,
    servicosSelecionados,
    siteId,
    siteSlug,
  ]);

  const toggleServico = (id: string) => {
    setConfirmado(null);
    setErro(null);
    setSelecionadosIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const mudarMes = (delta: number) => {
    setMesVisivel((prev) => {
      const dt = new Date(Date.UTC(prev.ano, prev.mesZero + delta, 1));
      return { ano: dt.getUTCFullYear(), mesZero: dt.getUTCMonth() };
    });
  };

  const selecionarDiaCalendario = (dataIso: string) => {
    if (dataIso < hojeSP || dataIso > maxDataSP) return;
    setDataEscolhida(dataIso);
    const m = /^(\d{4})-(\d{2})/.exec(dataIso);
    if (m) {
      setMesVisivel({ ano: Number(m[1]), mesZero: Number(m[2]) - 1 });
    }
  };

  const handleConfirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (modoPreview) {
      setErro(
        'Modo pré-visualização: publique o site para habilitar agendamentos reais.',
      );
      return;
    }

    if (servicosSelecionados.length === 0) {
      setErro('Selecione pelo menos um serviço.');
      return;
    }
    if (!slotEscolhido) {
      setErro('Escolha um horário disponível.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await criarAgendamentoPublico({
        slug: siteSlug,
        siteId,
        servicoIds: servicosSelecionados.map((s) => s.id),
        inicioIso: slotEscolhido.inicioIso,
        nomeCliente,
        telefone,
        profissionalId: profParaConsulta,
        observacao,
      });

      setConfirmado({ agendamento: res.agendamento, codigo: res.codigo_cancelamento });
      setCodigoInput(res.codigo_cancelamento);

      const atualizados = await listarHorariosLivresPublico({
        slug: siteSlug,
        siteId,
        data: dataEscolhida,
        servicoIds: servicosSelecionados.map((s) => s.id),
        profissionalId: profParaConsulta,
      });
      setSlots(atualizados);
      setSlotEscolhido(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível agendar.');
      const atualizados = await listarHorariosLivresPublico({
        slug: siteSlug,
        siteId,
        data: dataEscolhida,
        servicoIds: servicosSelecionados.map((s) => s.id),
        profissionalId: profParaConsulta,
      });
      setSlots(atualizados);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelarPorCodigo = async () => {
    setAcaoCodigoErro(null);
    setAcaoCodigoMsg(null);
    if (modoPreview) {
      setAcaoCodigoErro('Disponível apenas no site publicado.');
      return;
    }
    try {
      const ag = await cancelarAgendamentoPorCodigo({
        slug: siteSlug,
        siteId,
        codigo: codigoInput,
      });
      setAcaoCodigoMsg(
        `Agendamento de ${formatarDataSP(ag.inicio)} (${formatarIntervaloSP(ag.inicio, ag.fim)}) cancelado. O horário foi liberado.`,
      );
      setConfirmado(null);
      if (servicosSelecionados.length > 0) {
        const atualizados = await listarHorariosLivresPublico({
          slug: siteSlug,
          siteId,
          data: dataEscolhida,
          servicoIds: servicosSelecionados.map((s) => s.id),
          profissionalId: profParaConsulta,
        });
        setSlots(atualizados);
      }
    } catch (err) {
      setAcaoCodigoErro(err instanceof Error ? err.message : 'Erro ao cancelar.');
    }
  };

  const handleRemarcarPorCodigo = async () => {
    setAcaoCodigoErro(null);
    setAcaoCodigoMsg(null);
    if (modoPreview) {
      setAcaoCodigoErro('Disponível apenas no site publicado.');
      return;
    }
    if (!remarcarInicioIso) {
      setAcaoCodigoErro('Selecione um novo horário livre para remarcar.');
      return;
    }
    try {
      const ag = await remarcarAgendamentoPorCodigo({
        slug: siteSlug,
        siteId,
        codigo: codigoInput,
        novoInicioIso: remarcarInicioIso,
        profissionalId: profParaConsulta,
      });
      setAcaoCodigoMsg(
        `Remarcado com sucesso para ${formatarDataSP(ag.inicio)}, ${formatarIntervaloSP(ag.inicio, ag.fim)}.`,
      );
    } catch (err) {
      setAcaoCodigoErro(err instanceof Error ? err.message : 'Erro ao remarcar.');
    }
  };

  const linkAvisarWhatsapp = confirmado
    ? linkWhatsappSite(
        config.whatsapp,
        `Olá! Acabei de agendar em ${config.nomeNegocio}:\n• Cliente: ${confirmado.agendamento.nome_cliente}\n• Serviços: ${confirmado.agendamento.servicos.map((s) => s.nome).join(', ')}${confirmado.agendamento.profissional_nome ? `\n• Profissional: ${confirmado.agendamento.profissional_nome}` : ''}\n• Data: ${formatarDataSP(confirmado.agendamento.inicio)} ${formatarIntervaloSP(confirmado.agendamento.inicio, confirmado.agendamento.fim)}\n• Total: ${formatarPrecoSite(confirmado.agendamento.preco_total)}`,
      )
    : null;

  const primeiroServico = servicosSelecionados[0];
  const primeiroServicoSrc = resolverSrcImagemSite(primeiroServico?.foto);

  return (
    <section id="agendamento" className="vw-site-section">
      <div className="vw-site-container">
        <div className="vw-site-sec-head-split">
          <div>
            <h2 className="vw-site-sec-title vw-site-sec-title-flex">
              <Calendar className="vw-site-icon-lg vw-site-accent-icon" aria-hidden="true" />
              <span>{titulo}</span>
            </h2>
            <p className="vw-site-sec-sub">{subtitulo}</p>
          </div>
        </div>

        <div className="vw-site-card vw-site-agenda-box">
          <div className="vw-site-agenda-tabs">
            <button
              type="button"
              onClick={() => setAbaGerenciar('agendar')}
              className={`vw-site-agenda-tab ${
                abaGerenciar === 'agendar' ? 'vw-site-agenda-tab-active' : ''
              }`}
            >
              <Calendar className="vw-site-icon" aria-hidden="true" />
              <span>Novo agendamento</span>
            </button>
            <button
              type="button"
              onClick={() => setAbaGerenciar('codigo')}
              className={`vw-site-agenda-tab ${
                abaGerenciar === 'codigo' ? 'vw-site-agenda-tab-active' : ''
              }`}
            >
              <RefreshCw className="vw-site-icon" aria-hidden="true" />
              <span>Cancelar ou remarcar</span>
            </button>
          </div>

          {abaGerenciar === 'agendar' ? (
            confirmado ? (
              <div className="vw-site-agenda-confirm">
                <div className="vw-site-agenda-confirm-head">
                  <CheckCircle2 className="vw-site-icon-lg vw-site-accent-icon" aria-hidden="true" />
                  <div>
                    <h3>Agendamento confirmado</h3>
                    <p>
                      {formatarDataSP(confirmado.agendamento.inicio)},{' '}
                      <strong>
                        {formatarIntervaloSP(
                          confirmado.agendamento.inicio,
                          confirmado.agendamento.fim,
                        )}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="vw-site-agenda-resumo-grid">
                  <div>
                    <span>Serviços</span>
                    <p>{confirmado.agendamento.servicos.map((s) => s.nome).join(' + ')}</p>
                  </div>
                  {confirmado.agendamento.profissional_nome && (
                    <div>
                      <span>Especialista</span>
                      <p>{confirmado.agendamento.profissional_nome}</p>
                    </div>
                  )}
                  <div>
                    <span>Duração total</span>
                    <p className="vw-site-tabular">{confirmado.agendamento.duracao_total_min} min</p>
                  </div>
                  <div>
                    <span>Preço total</span>
                    <p className="vw-site-tabular">
                      {formatarPrecoSite(confirmado.agendamento.preco_total)}
                    </p>
                  </div>
                  <div>
                    <span>Código de cancelamento/remarcação</span>
                    <p className="vw-site-tabular vw-site-agenda-code">{confirmado.codigo}</p>
                  </div>
                </div>

                <div className="vw-site-contact-actions">
                  {linkAvisarWhatsapp && (
                    <a
                      href={linkAvisarWhatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vw-site-btn vw-site-btn-accent"
                    >
                      <MessageCircle className="vw-site-icon" aria-hidden="true" />
                      <span>Avisar pelo WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmado(null);
                      setPassoMobile(1);
                    }}
                    className="vw-site-btn vw-site-btn-secondary"
                  >
                    Fazer outro agendamento
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleConfirmar(e)} className="vw-site-agenda-form">
                {/* Barra de passos visível no mobile (1 passo por vez em <= 639px) */}
                <div className="vw-site-mob-steps" aria-label="Etapas do agendamento">
                  <div className="vw-site-mob-steps-top">
                    <span>Passo {passoMobile} de 4</span>
                    <span>
                      {passoMobile === 1
                        ? 'Serviço'
                        : passoMobile === 2
                          ? 'Data'
                          : passoMobile === 3
                            ? 'Horário'
                            : 'Confirmar'}
                    </span>
                  </div>
                  <div className="vw-site-mob-progress">
                    <div
                      className="vw-site-mob-progress-fill"
                      style={{ width: `${passoMobile * 25}%` }}
                    />
                  </div>
                  <div className="vw-site-mob-step-dots">
                    {([1, 2, 3, 4] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPassoMobile(n)}
                        className={`vw-site-mob-step-btn ${
                          passoMobile === n ? 'vw-site-mob-step-btn-active' : ''
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="vw-site-agenda-cols">
                  {/* COLUNA 1: Escolha o Serviço (+ profissional) */}
                  <div
                    className="vw-site-agenda-col vw-site-agenda-step-panel"
                    data-ativo={passoMobile === 1 ? 'true' : 'false'}
                  >
                    <div className="vw-site-agenda-label-row">
                      <span className="vw-site-agenda-step">1. Escolha o Serviço</span>
                      <span className="vw-site-agenda-summary vw-site-tabular">
                        {servicosSelecionados.length > 0
                          ? `${duracaoTotalMin} min · ${formatarPrecoSite(precoTotal)}`
                          : 'Selecione'}
                      </span>
                    </div>

                    {agendaCfg.profissionais.length > 0 && (
                      <div className="vw-site-prof-box">
                        <label className="vw-site-agenda-label" htmlFor={`prof-fluxo-${siteId}`}>
                          <User className="vw-site-icon" aria-hidden="true" />
                          <span>Especialista</span>
                        </label>
                        <select
                          id={`prof-fluxo-${siteId}`}
                          value={profParaConsulta ?? ''}
                          onChange={(e) => setProfissionalId(e.target.value)}
                          className="vw-site-input"
                        >
                          {agendaCfg.profissionais.map((pr, idx) => (
                            <option key={`${pr.id}-${idx}`} value={pr.id}>
                              {pr.nome}
                              {pr.especialidade ? ` (${pr.especialidade})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="vw-site-agenda-srv-cards">
                      {config.servicos.map((srv, idx) => {
                        const marcado = selecionadosIds.includes(srv.id);
                        const dur = clampDuracaoMin(srv.duracao_min, 30);
                        const fotoSrc = resolverSrcImagemSite(srv.foto);

                        return (
                          <button
                            key={`${srv.id}-${idx}`}
                            type="button"
                            onClick={() => toggleServico(srv.id)}
                            aria-pressed={marcado}
                            className={`vw-site-agenda-srv-card ${
                              marcado ? 'vw-site-agenda-srv-selected' : ''
                            }`}
                          >
                            <div className="vw-site-agenda-srv-thumb">
                              {fotoSrc ? (
                                <img
                                  src={fotoSrc}
                                  alt={srv.fotoAlt || srv.nome}
                                  width={64}
                                  height={64}
                                  loading="lazy"
                                  decoding="async"
                                />
                              ) : modelo === 'clinica' ? (
                                <Stethoscope className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                              ) : (
                                <Scissors className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                              )}
                            </div>

                            <div className="vw-site-agenda-srv-info">
                              <strong>{srv.nome}</strong>
                              <span className="vw-site-tabular">
                                {formatarPrecoSite(srv.preco)} · {dur} min
                              </span>
                            </div>

                            <span className="vw-site-agenda-srv-check" aria-hidden="true">
                              {marcado && <Check className="vw-site-icon" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="vw-site-mob-step-nav">
                      <button
                        type="button"
                        disabled={servicosSelecionados.length === 0}
                        onClick={() => setPassoMobile(2)}
                        className="vw-site-btn vw-site-btn-accent"
                      >
                        <span>Próximo: Data</span>
                        <ArrowRight className="vw-site-icon" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* COLUNA 2: Escolha a Data + Horários Disponíveis */}
                  <div className="vw-site-agenda-col vw-site-agenda-col-mid">
                    <div
                      className="vw-site-agenda-step-panel"
                      data-ativo={passoMobile === 2 ? 'true' : 'false'}
                    >
                      <div className="vw-site-agenda-label-row">
                        <span className="vw-site-agenda-step">2. Escolha a Data</span>
                        <span className="vw-site-agenda-tz">Brasília</span>
                      </div>

                      <div className="vw-site-cal-box">
                        <div className="vw-site-cal-head">
                          <button
                            type="button"
                            onClick={() => mudarMes(-1)}
                            aria-label="Mês anterior"
                            className="vw-site-icon-btn"
                          >
                            <ChevronLeft className="vw-site-icon" aria-hidden="true" />
                          </button>
                          <strong>
                            {MESES_PT[mesVisivel.mesZero]} {mesVisivel.ano}
                          </strong>
                          <button
                            type="button"
                            onClick={() => mudarMes(1)}
                            aria-label="Próximo mês"
                            className="vw-site-icon-btn"
                          >
                            <ChevronRight className="vw-site-icon" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="vw-site-cal-weekdays" aria-hidden="true">
                          {DIAS_SEMANA_CURTOS.map((d, idx) => (
                            <span key={`${d}-${idx}`}>{d}</span>
                          ))}
                        </div>

                        <div className="vw-site-cal-grid">
                          {celulasMes.map((cel) => {
                            const foraMes = !cel.mesAtual;
                            const foraJanela = cel.dataIso < hojeSP || cel.dataIso > maxDataSP;
                            const bloqueado = agendaCfg.dias_bloqueados.includes(cel.dataIso);
                            const exp = obterExpedienteParaData(config.horarios, cel.dataIso);
                            const fechado = !exp?.aberto;
                            const desabilitado = foraJanela || bloqueado || fechado;
                            const selecionado = cel.dataIso === dataEscolhida;

                            return (
                              <button
                                key={cel.dataIso}
                                type="button"
                                disabled={desabilitado}
                                onClick={() => selecionarDiaCalendario(cel.dataIso)}
                                aria-label={`Dia ${cel.dia} (${cel.dataIso})`}
                                aria-pressed={selecionado}
                                className={`vw-site-cal-day vw-site-tabular ${
                                  foraMes ? 'vw-site-cal-day-out' : ''
                                } ${selecionado ? 'vw-site-cal-day-active' : ''}`}
                              >
                                {cel.dia}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="vw-site-mob-step-nav">
                        <button
                          type="button"
                          onClick={() => setPassoMobile(1)}
                          className="vw-site-btn vw-site-btn-secondary"
                        >
                          <ArrowLeft className="vw-site-icon" aria-hidden="true" />
                          <span>Voltar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPassoMobile(3)}
                          className="vw-site-btn vw-site-btn-accent"
                        >
                          <span>Próximo: Horário</span>
                          <ArrowRight className="vw-site-icon" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div
                      className="vw-site-agenda-step-panel vw-site-slots-panel"
                      data-ativo={passoMobile === 3 ? 'true' : 'false'}
                    >
                      <div className="vw-site-agenda-label-row">
                        <span className="vw-site-agenda-step">
                          <Clock className="vw-site-icon" aria-hidden="true" />
                          <span>Horários Disponíveis ({duracaoTotalMin || 0} min)</span>
                        </span>
                      </div>

                      {loadingSlots ? (
                        <p className="vw-site-sec-sub">Calculando horários...</p>
                      ) : servicosSelecionados.length === 0 ? (
                        <p className="vw-site-sec-sub">Selecione pelo menos um serviço.</p>
                      ) : slots.length === 0 ? (
                        <p className="vw-site-sec-sub">
                          Nenhum horário livre comporta {duracaoTotalMin} min nesta data.
                        </p>
                      ) : (
                        <div className="vw-site-slots-grid">
                          {slots.map((slot) => {
                            const ativo = slotEscolhido?.inicioIso === slot.inicioIso;
                            return (
                              <button
                                key={slot.inicioIso}
                                type="button"
                                aria-pressed={ativo}
                                onClick={() => setSlotEscolhido(slot)}
                                className={`vw-site-slot-btn vw-site-tabular ${
                                  ativo ? 'vw-site-slot-active' : ''
                                }`}
                              >
                                {slot.hora}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="vw-site-mob-step-nav">
                        <button
                          type="button"
                          onClick={() => setPassoMobile(2)}
                          className="vw-site-btn vw-site-btn-secondary"
                        >
                          <ArrowLeft className="vw-site-icon" aria-hidden="true" />
                          <span>Voltar</span>
                        </button>
                        <button
                          type="button"
                          disabled={!slotEscolhido}
                          onClick={() => setPassoMobile(4)}
                          className="vw-site-btn vw-site-btn-accent"
                        >
                          <span>Próximo: Confirmar</span>
                          <ArrowRight className="vw-site-icon" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* COLUNA 3: Resumo "Seu Agendamento" + Dados do Cliente */}
                  <div
                    className="vw-site-agenda-col vw-site-agenda-step-panel"
                    data-ativo={passoMobile === 4 ? 'true' : 'false'}
                  >
                    <div className="vw-site-agenda-label-row">
                      <span className="vw-site-agenda-step">3. Confirme seu Agendamento</span>
                    </div>

                    <div className="vw-site-seu-agendamento">
                      <p className="vw-site-seu-agendamento-title">Seu Agendamento</p>

                      {primeiroServico && (
                        <div className="vw-site-seu-agendamento-srv">
                          <div className="vw-site-agenda-srv-thumb">
                            {primeiroServicoSrc ? (
                              <img
                                src={primeiroServicoSrc}
                                alt={primeiroServico.fotoAlt || primeiroServico.nome}
                                width={56}
                                height={56}
                                loading="lazy"
                                decoding="async"
                              />
                            ) : modelo === 'clinica' ? (
                              <Stethoscope className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                            ) : (
                              <Scissors className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                            )}
                          </div>
                          <div>
                            <strong>
                              {servicosSelecionados.map((s) => s.nome).join(' + ')}
                            </strong>
                            <p className="vw-site-tabular">
                              {formatarPrecoSite(precoTotal)} · {duracaoTotalMin} min
                            </p>
                          </div>
                        </div>
                      )}

                      <dl className="vw-site-seu-agendamento-dl vw-site-tabular">
                        <div>
                          <dt>Data</dt>
                          <dd>{formatarDataSP(`${dataEscolhida}T12:00:00-03:00`)}</dd>
                        </div>
                        <div>
                          <dt>Horário</dt>
                          <dd>
                            {slotEscolhido
                              ? formatarIntervaloSP(slotEscolhido.inicioIso, slotEscolhido.fimIso)
                              : 'Selecione um horário'}
                          </dd>
                        </div>
                        {profissionalSelecionado && (
                          <div>
                            <dt>Especialista</dt>
                            <dd>{profissionalSelecionado.nome}</dd>
                          </div>
                        )}
                      </dl>
                    </div>

                    <div>
                      <label className="vw-site-agenda-label" htmlFor={`nome-ag-${siteId}`}>
                        Seu Nome *
                      </label>
                      <input
                        id={`nome-ag-${siteId}`}
                        type="text"
                        maxLength={80}
                        required
                        value={nomeCliente}
                        onChange={(e) => setNomeCliente(e.target.value)}
                        placeholder="Digite seu nome..."
                        className="vw-site-input"
                      />
                    </div>

                    <div>
                      <label className="vw-site-agenda-label" htmlFor={`tel-ag-${siteId}`}>
                        Telefone / WhatsApp *
                      </label>
                      <input
                        id={`tel-ag-${siteId}`}
                        type="tel"
                        maxLength={20}
                        required
                        value={aplicarMascaraWhatsApp(telefone)}
                        onChange={(e) => setTelefone(extrairDigitos(e.target.value))}
                        placeholder="(31) 99999-9999"
                        className="vw-site-input vw-site-tabular"
                      />
                    </div>

                    <div>
                      <label className="vw-site-agenda-label" htmlFor={`obs-ag-${siteId}`}>
                        Observação (opcional)
                      </label>
                      <input
                        id={`obs-ag-${siteId}`}
                        type="text"
                        maxLength={200}
                        value={observacao}
                        onChange={(e) => setObservacao(e.target.value)}
                        placeholder="Alguma preferência?"
                        className="vw-site-input"
                      />
                    </div>

                    {erro && <p className="vw-site-agenda-error">{erro}</p>}

                    <div className="vw-site-mob-step-nav vw-site-mob-step-nav-single">
                      <button
                        type="button"
                        onClick={() => setPassoMobile(3)}
                        className="vw-site-btn vw-site-btn-secondary vw-site-mob-only-btn"
                      >
                        <ArrowLeft className="vw-site-icon" aria-hidden="true" />
                        <span>Voltar</span>
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || servicosSelecionados.length === 0 || !slotEscolhido}
                        className="vw-site-btn vw-site-btn-accent vw-site-btn-lg"
                      >
                        <span>{submitting ? 'Confirmando...' : 'Confirmar Agendamento →'}</span>
                      </button>
                    </div>

                    <p className="vw-site-agenda-trust">
                      <Lock className="vw-site-icon" aria-hidden="true" />
                      <span>Horário reservado exclusivamente no intervalo selecionado.</span>
                    </p>
                  </div>
                </div>
              </form>
            )
          ) : (
            <div className="vw-site-agenda-form">
              <p className="vw-site-sec-sub">
                Informe o código recebido na confirmação do agendamento para cancelar ou remarcar.
              </p>

              <div>
                <label className="vw-site-agenda-label" htmlFor={`cod-${siteId}`}>
                  Código do agendamento *
                </label>
                <input
                  id={`cod-${siteId}`}
                  type="text"
                  maxLength={64}
                  value={codigoInput}
                  onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                  placeholder="Cole seu código secreto"
                  className="vw-site-input vw-site-tabular"
                />
              </div>

              <div className="vw-site-agenda-row2">
                <div>
                  <label className="vw-site-agenda-label" htmlFor={`rem-data-${siteId}`}>
                    Nova data (se quiser remarcar)
                  </label>
                  <input
                    id={`rem-data-${siteId}`}
                    type="date"
                    min={hojeSP}
                    max={maxDataSP}
                    value={remarcarData}
                    onChange={(e) => setRemarcarData(e.target.value)}
                    className="vw-site-input vw-site-tabular"
                  />
                </div>
                <div>
                  <label className="vw-site-agenda-label" htmlFor={`rem-hora-${siteId}`}>
                    Novo horário livre
                  </label>
                  <select
                    id={`rem-hora-${siteId}`}
                    value={remarcarInicioIso}
                    onChange={(e) => setRemarcarInicioIso(e.target.value)}
                    className="vw-site-input vw-site-tabular"
                  >
                    <option value="">Selecione um horário</option>
                    {remarcarSlots.map((s) => (
                      <option key={s.inicioIso} value={s.inicioIso}>
                        {formatarHoraSP(s.inicioIso)} – {formatarHoraSP(s.fimIso)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {acaoCodigoErro && <p className="vw-site-agenda-error">{acaoCodigoErro}</p>}
              {acaoCodigoMsg && <p className="vw-site-agenda-ok">{acaoCodigoMsg}</p>}

              <div className="vw-site-contact-actions">
                <button
                  type="button"
                  onClick={() => void handleRemarcarPorCodigo()}
                  className="vw-site-btn vw-site-btn-accent"
                >
                  <RefreshCw className="vw-site-icon" aria-hidden="true" />
                  <span>Remarcar horário</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCancelarPorCodigo()}
                  className="vw-site-btn vw-site-btn-secondary"
                >
                  <XCircle className="vw-site-icon" aria-hidden="true" />
                  <span>Cancelar agendamento</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
