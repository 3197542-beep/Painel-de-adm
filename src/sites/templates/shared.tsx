import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Instagram,
  MapPin,
  MessageCircle,
  RefreshCw,
  User,
  XCircle,
} from 'lucide-react';
import {
  AGENDA_CONFIG_PADRAO,
  clampDuracaoMin,
  formatarDataSP,
  formatarHoraSP,
  formatarIntervaloSP,
  gerarHorariosLivres,
  obterExpedienteParaData,
  obterPartesSaoPaulo,
  profissionalRealizaTodosServicos,
  resolverHorariosComHoje,
  resolverServicosComOverrides,
} from '../../lib/agenda';
export { resolverHorariosComHoje };
import {
  cancelarAgendamentoPorCodigo,
  criarAgendamentoPublico,
  listarHorariosLivresPublico,
  listarHorariosLivresPublicoDetalhado,
  remarcarAgendamentoPorCodigo,
} from '../../data/agendamentosRepo';
import { aplicarMascaraWhatsApp, extrairDigitos } from '../../lib/metricas';
import { HEX_COR_REGEX, linkHttpsSeguro, linkWhatsappSite } from '../schema';
import type {
  Agendamento,
  HorarioLivreSlot,
  ProfissionalPublico,
  SiteConfig,
  SiteHorarioItem,
  SiteTema,
} from '../types';

export interface SiteTemplateProps {
  siteId: string;
  siteSlug?: string;
  config: SiteConfig;
  profissionais?: ProfissionalPublico[];
  modoPreview?: boolean;
}

export function sanitizarHexCor(cor: string, fallback: string): string {
  const limpo = String(cor || '').trim();
  return HEX_COR_REGEX.test(limpo) ? limpo : fallback;
}

function hexParaRgbTuple(hex: string): [number, number, number] {
  const limpo = sanitizarHexCor(hex, '#1E3A5F').slice(1);
  return [
    parseInt(limpo.slice(0, 2), 16),
    parseInt(limpo.slice(2, 4), 16),
    parseInt(limpo.slice(4, 6), 16),
  ];
}

export function hexParaRgbString(hex: string): string {
  const [r, g, b] = hexParaRgbTuple(hex);
  return `${r}, ${g}, ${b}`;
}

function rgbParaHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function luminanciaRelativa(hex: string): number {
  const [r, g, b] = hexParaRgbTuple(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function razaoContrasteWcag(hexA: string, hexB: string): number {
  const lA = luminanciaRelativa(hexA);
  const lB = luminanciaRelativa(hexB);
  const maior = Math.max(lA, lB);
  const menor = Math.min(lA, lB);
  return (maior + 0.05) / (menor + 0.05);
}

/**
 * Escolhe entre #0F172A e #FFFFFF o texto com maior contraste WCAG real sobre `bgHex`.
 */
export function corTextoContraste(bgHex: string): string {
  const contraBranco = razaoContrasteWcag(bgHex, '#FFFFFF');
  const contraEscuro = razaoContrasteWcag(bgHex, '#0F172A');
  return contraEscuro >= contraBranco ? '#0F172A' : '#FFFFFF';
}

/**
 * Garante que a cor de destaque aplicada como TEXTO em superfícies claras (#FFFFFF)
 * ou escuras (#121824) atinja o mínimo de 4,5:1 de contraste WCAG AA.
 */
export function garantirContrasteDestaqueSuperficie(destaqueHex: string, tema: SiteTema): string {
  const fundo = tema === 'claro' ? '#FFFFFF' : '#121824';
  const alvo = tema === 'claro' ? [15, 23, 42] : [248, 250, 252];
  const base = sanitizarHexCor(destaqueHex, '#D97706');

  if (razaoContrasteWcag(base, fundo) >= 4.5) {
    return base;
  }

  const [r0, g0, b0] = hexParaRgbTuple(base);
  for (let step = 1; step <= 20; step++) {
    const t = step / 20;
    const candidato = rgbParaHex(
      r0 + (alvo[0] - r0) * t,
      g0 + (alvo[1] - g0) * t,
      b0 + (alvo[2] - b0) * t,
    );
    if (razaoContrasteWcag(candidato, fundo) >= 4.5) {
      return candidato;
    }
  }
  return tema === 'claro' ? '#0F172A' : '#F8FAFC';
}

export function construirVariaveisSite(config: SiteConfig): React.CSSProperties {
  const principal = sanitizarHexCor(config.corPrincipal, '#1E3A5F');
  const destaque = sanitizarHexCor(config.corDestaque, '#D97706');
  const destaqueTexto = garantirContrasteDestaqueSuperficie(destaque, config.tema);

  return {
    '--site-principal': principal,
    '--site-principal-rgb': hexParaRgbString(principal),
    '--site-destaque': destaque,
    '--site-destaque-rgb': hexParaRgbString(destaque),
    '--site-destaque-texto': destaqueTexto,
    '--site-texto-principal': corTextoContraste(principal),
    '--site-texto-destaque': corTextoContraste(destaque),
  } as React.CSSProperties;
}

export function extrairIniciaisSite(nome: string): string {
  const palavras = String(nome || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (palavras.length === 0) return 'VW';
  if (palavras.length === 1) return Array.from(palavras[0]).slice(0, 2).join('').toUpperCase();
  const a = Array.from(palavras[0])[0] ?? 'V';
  const b = Array.from(palavras[1])[0] ?? 'W';
  return `${a}${b}`.toUpperCase();
}

export function formatarPrecoSite(preco: number | null | undefined): string {
  if (preco === null || preco === undefined) return 'Sob consulta';
  const numero = Number(preco);
  if (!Number.isFinite(numero) || numero < 0) return 'Sob consulta';
  if (numero === 0) return 'Gratuito';
  const arredondado = Math.round(numero * 100) / 100;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(arredondado);
}

export function formatarWhatsappSite(numeroBruto: string): string {
  const d = String(numeroBruto || '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('55')) {
    return `(${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  }
  if (d.length === 12 && d.startsWith('55')) {
    return `(${d.slice(2, 4)}) ${d.slice(4, 8)}-${d.slice(8)}`;
  }
  if (d.length === 11) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  if (d.length === 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return d;
}

export function obterLinksSeguros(config: SiteConfig) {
  return {
    whatsapp: linkWhatsappSite(config.whatsapp, config.mensagemWhatsapp),
    mapa: linkHttpsSeguro(config.linkMapa, 255),
    instagram: linkHttpsSeguro(config.instagram, 255),
  };
}

export function SiteTituloHero({
  nome,
  modoPreview = false,
}: {
  nome: string;
  modoPreview?: boolean;
}) {
  if (modoPreview) {
    return <p className="vw-site-hero-title">{nome}</p>;
  }
  return <h1 className="vw-site-hero-title">{nome}</h1>;
}

export function SecaoHorarios({ horarios }: { horarios: SiteHorarioItem[] }) {
  const { itens, resumoHoje } = resolverHorariosComHoje(horarios);

  return (
    <section id="horarios" className="vw-site-section">
      <div className="vw-site-container">
        <div className="vw-site-sec-head">
          <h2 className="vw-site-sec-title">Horário de funcionamento</h2>
          <p className="vw-site-sec-sub">{resumoHoje}</p>
        </div>

        <div className="vw-site-table-wrap">
          <table className="vw-site-table">
            <thead>
              <tr>
                <th scope="col">Dia</th>
                <th scope="col">Atendimento</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item, idx) => (
                <tr
                  key={`${item.dia}-${idx}`}
                  className={item.ehHoje ? 'vw-site-row-today' : undefined}
                >
                  <td>
                    {item.dia}
                    {item.ehHoje && <span className="vw-site-today-tag">(Hoje)</span>}
                  </td>
                  <td className="vw-site-tabular">
                    {item.aberto ? (
                      `${item.abre} – ${item.fecha}`
                    ) : (
                      <span className="vw-site-closed">Fechado</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function somarDiasIsoSP(dataIso: string, dias: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataIso);
  if (!m) return dataIso;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + dias));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`;
}

export function SecaoAgendamentoSite(props: {
  siteId: string;
  siteSlug?: string;
  config: SiteConfig;
  profissionais?: ProfissionalPublico[];
  modoPreview?: boolean;
}) {
  const agendaAtiva = props.config.agenda?.ativa === true;
  if (!agendaAtiva || props.config.servicos.length === 0) {
    return null;
  }
  return <SecaoAgendamentoSiteConteudo {...props} />;
}

function SecaoAgendamentoSiteConteudo({
  siteId,
  siteSlug,
  config,
  profissionais,
  modoPreview = false,
}: {
  siteId: string;
  siteSlug?: string;
  config: SiteConfig;
  profissionais?: ProfissionalPublico[];
  modoPreview?: boolean;
}) {
  const agendaCfg = useMemo(
    () => ({ ...AGENDA_CONFIG_PADRAO, ...(config.agenda ?? {}) }),
    [config.agenda],
  );

  const equipePublica = useMemo<ProfissionalPublico[]>(() => {
    if (profissionais !== undefined) {
      return [...profissionais].sort((a, b) => a.ordem - b.ordem);
    }
    const todosIds = config.servicos.map((s) => s.id);
    return (agendaCfg.profissionais ?? []).map((pr, idx) => ({
      codigo: pr.id,
      nome: pr.nome,
      especialidade: pr.especialidade ?? '',
      foto: pr.foto,
      fotoAlt: pr.fotoAlt,
      ordem: idx,
      servicos_ids: todosIds,
    }));
  }, [agendaCfg.profissionais, config.servicos, profissionais]);

  const hojeSP = obterPartesSaoPaulo(new Date()).dataIso;
  const maxDataSP = somarDiasIsoSP(hojeSP, agendaCfg.limite_dias);

  const [selecionadosIds, setSelecionadosIds] = useState<string[]>(() =>
    config.servicos[0] ? [config.servicos[0].id] : [],
  );
  const [profissionalId, setProfissionalId] = useState<string>(
    () => (equipePublica.length > 0 ? 'qualquer' : ''),
  );
  const [dataEscolhida, setDataEscolhida] = useState<string>(hojeSP);
  const [slots, setSlots] = useState<HorarioLivreSlot[]>([]);
  const [motivoIndisponivel, setMotivoIndisponivel] = useState<string | null>(null);
  const [semProfCompativel, setSemProfCompativel] = useState<boolean>(false);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [slotEscolhido, setSlotEscolhido] = useState<HorarioLivreSlot | null>(null);

  const [nomeCliente, setNomeCliente] = useState('');
  const [telefone, setTelefone] = useState('');
  const [observacao, setObservacao] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const formAbertoEmRef = useRef<string>(new Date().toISOString());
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

  const servicosSelecionados = useMemo(() => {
    const validos = config.servicos.filter((s) => selecionadosIds.includes(s.id));
    if (validos.length === 0 && config.servicos.length > 0 && selecionadosIds.length === 0) {
      return [];
    }
    return validos;
  }, [config.servicos, selecionadosIds]);

  const equipeCompativel = useMemo(
    () =>
      equipePublica.filter(
        (p) =>
          selecionadosIds.length === 0 ||
          profissionalRealizaTodosServicos(p.servicos_ids, selecionadosIds),
      ),
    [equipePublica, selecionadosIds],
  );

  useEffect(() => {
    if (
      profissionalId &&
      profissionalId !== 'qualquer' &&
      !equipeCompativel.some((p) => p.codigo === profissionalId)
    ) {
      setProfissionalId('qualquer');
    }
  }, [equipeCompativel, profissionalId]);

  const profParaConsulta =
    equipePublica.length > 0 ? profissionalId || 'qualquer' : null;
  const profParaBackend = profParaConsulta === 'qualquer' ? null : profParaConsulta;

  const profSelecionadoPublico = useMemo(
    () =>
      profParaBackend
        ? equipePublica.find((p) => p.codigo === profParaBackend) ?? null
        : null,
    [equipePublica, profParaBackend],
  );

  const { duracaoTotalMin, precoTotal } = useMemo(() => {
    if (servicosSelecionados.length === 0) {
      return { duracaoTotalMin: 0, precoTotal: 0 };
    }
    try {
      return resolverServicosComOverrides({
        servicosSite: config.servicos,
        servicoIds: servicosSelecionados.map((s) => s.id),
        intervaloEntreMin: agendaCfg.intervalo_entre_min,
        profissionalPublico: profSelecionadoPublico,
      });
    } catch {
      return { duracaoTotalMin: 0, precoTotal: 0 };
    }
  }, [
    agendaCfg.intervalo_entre_min,
    config.servicos,
    profSelecionadoPublico,
    servicosSelecionados,
  ]);

  useEffect(() => {
    setSlotEscolhido(null);
    if (servicosSelecionados.length === 0) {
      setSlots([]);
      setMotivoIndisponivel(null);
      setSemProfCompativel(false);
      return;
    }

    if (equipePublica.length > 0 && equipeCompativel.length === 0) {
      setSlots([]);
      setSemProfCompativel(true);
      setMotivoIndisponivel(
        'Nenhuma profissional realiza todos os serviços selecionados juntos.',
      );
      return;
    }

    if (modoPreview) {
      const expediente = obterExpedienteParaData(config.horarios, dataEscolhida);
      setMotivoIndisponivel(null);
      setSemProfCompativel(false);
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
          profissionalId: profParaBackend,
          profissionaisIds: equipeCompativel.map((p) => p.codigo),
        }),
      );
      return;
    }

    let ativo = true;
    setLoadingSlots(true);
    setErro(null);
    setMotivoIndisponivel(null);
    setSemProfCompativel(false);

    void listarHorariosLivresPublicoDetalhado({
      slug: siteSlug,
      siteId,
      data: dataEscolhida,
      servicoIds: servicosSelecionados.map((s) => s.id),
      profissionalId: profParaBackend,
    })
      .then((res) => {
        if (ativo) {
          setSlots(res.slots);
          setSemProfCompativel(res.semProfissionalCompativel);
          setMotivoIndisponivel(res.motivoIndisponivel ?? null);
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
    equipeCompativel,
    equipePublica.length,
    modoPreview,
    profParaBackend,
    servicosSelecionados,
    siteId,
    siteSlug,
  ]);

  useEffect(() => {
    if (abaGerenciar !== 'codigo' || modoPreview) {
      return;
    }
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
      profissionalId: profParaBackend,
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

  const handleConfirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (honeypot.trim().length > 0) {
      setErro('Não foi possível enviar o formulário.');
      return;
    }

    if (modoPreview) {
      setErro(
        'Modo pré-visualização: publique o site para habilitar a gravação de agendamentos reais.',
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
        profissionalId: profParaBackend,
        observacao,
        honeypot,
        formAbertoEm: formAbertoEmRef.current,
      });

      setConfirmado({ agendamento: res.agendamento, codigo: res.codigo_cancelamento });
      setCodigoInput(res.codigo_cancelamento);
      // Atualiza lista de horários após agendar
      const atualizados = await listarHorariosLivresPublico({
        slug: siteSlug,
        siteId,
        data: dataEscolhida,
        servicoIds: servicosSelecionados.map((s) => s.id),
        profissionalId: profParaBackend,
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
        profissionalId: profParaBackend,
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
          profissionalId: profParaBackend,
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
        profissionalId: profParaBackend,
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
        `Olá! Acabei de agendar em ${config.nomeNegocio}:\n• Cliente: ${confirmado.agendamento.nome_cliente}\n• Serviços: ${confirmado.agendamento.servicos.map((s) => s.nome).join(', ')}\n• Data: ${formatarDataSP(confirmado.agendamento.inicio)} ${formatarIntervaloSP(confirmado.agendamento.inicio, confirmado.agendamento.fim)}\n• Total: ${formatarPrecoSite(confirmado.agendamento.preco_total)}`,
      )
    : null;

  return (
    <section id="agendamento" className="vw-site-section">
      <div className="vw-site-container">
        <div className="vw-site-sec-head">
          <h2 className="vw-site-sec-title">Agendamento online</h2>
          <p className="vw-site-sec-sub">
            Escolha os serviços, veja os horários disponíveis para a duração total e reserve em segundos.
          </p>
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
                    onClick={() => setConfirmado(null)}
                    className="vw-site-btn vw-site-btn-secondary"
                  >
                    Fazer outro agendamento
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleConfirmar(e)} className="vw-site-agenda-form">
                {/* Campo honeypot anti-spam (fora da tela, invisível para humanos) */}
                <input
                  type="text"
                  name="website_url"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="vw-site-hp"
                  style={{
                    position: 'absolute',
                    left: '-9999px',
                    width: 1,
                    height: 1,
                    opacity: 0,
                    pointerEvents: 'none',
                  }}
                />
                {/* 1. Escolha dos serviços */}
                <div className="vw-site-agenda-block">
                  <div className="vw-site-agenda-label-row">
                    <span className="vw-site-agenda-step">1. Escolha o(s) serviço(s)</span>
                    <span className="vw-site-agenda-summary vw-site-tabular">
                      {servicosSelecionados.length > 0
                        ? `${duracaoTotalMin} min · ${formatarPrecoSite(precoTotal)}`
                        : 'Nenhum selecionado'}
                    </span>
                  </div>

                  <div className="vw-site-agenda-srv-list">
                    {config.servicos.map((srv, idx) => {
                      const marcado = selecionadosIds.includes(srv.id);
                      const dur = clampDuracaoMin(srv.duracao_min, 30);
                      return (
                        <button
                          key={`${srv.id}-${idx}`}
                          type="button"
                          onClick={() => toggleServico(srv.id)}
                          aria-pressed={marcado}
                          className={`vw-site-agenda-srv-item ${
                            marcado ? 'vw-site-agenda-srv-selected' : ''
                          }`}
                        >
                          <div className="vw-site-agenda-srv-main">
                            <strong>{srv.nome}</strong>
                            <span className="vw-site-tabular">
                              {dur} min · {formatarPrecoSite(srv.preco)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Profissional opcional + Data */}
                <div className="vw-site-agenda-row2">
                  {equipePublica.length > 0 && (
                    <div>
                      <label className="vw-site-agenda-label" htmlFor={`prof-${siteId}`}>
                        <User className="vw-site-icon" aria-hidden="true" />
                        <span>Profissional</span>
                      </label>
                      <select
                        id={`prof-${siteId}`}
                        value={profParaConsulta ?? 'qualquer'}
                        onChange={(e) => setProfissionalId(e.target.value)}
                        className="vw-site-input"
                      >
                        <option value="qualquer">Qualquer profissional (primeiro disponível)</option>
                        {equipeCompativel.map((pr, idx) => (
                          <option key={`${pr.codigo}-${idx}`} value={pr.codigo}>
                            {pr.nome}
                            {pr.especialidade ? ` (${pr.especialidade})` : ''}
                          </option>
                        ))}
                      </select>
                      {equipeCompativel.length === 0 && selecionadosIds.length > 0 && (
                        <p className="vw-site-agenda-error">
                          Nenhuma profissional realiza todos os serviços selecionados juntos.
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="vw-site-agenda-label" htmlFor={`data-${siteId}`}>
                      <Calendar className="vw-site-icon" aria-hidden="true" />
                      <span>2. Escolha o dia</span>
                    </label>
                    <input
                      id={`data-${siteId}`}
                      type="date"
                      min={hojeSP}
                      max={maxDataSP}
                      value={dataEscolhida}
                      onChange={(e) => setDataEscolhida(e.target.value)}
                      className="vw-site-input vw-site-tabular"
                    />
                  </div>
                </div>

                {/* 3. Horários livres */}
                <div className="vw-site-agenda-block">
                  <div className="vw-site-agenda-label-row">
                    <span className="vw-site-agenda-step">
                      <Clock className="vw-site-icon" aria-hidden="true" />
                      <span>3. Horários livres ({duracaoTotalMin || 0} min)</span>
                    </span>
                    <span className="vw-site-agenda-tz">Fuso: Brasília</span>
                  </div>

                  {loadingSlots ? (
                    <p className="vw-site-sec-sub">Calculando horários disponíveis...</p>
                  ) : servicosSelecionados.length === 0 ? (
                    <p className="vw-site-sec-sub">
                      Selecione ao menos um serviço acima para ver os horários disponíveis.
                    </p>
                  ) : semProfCompativel && motivoIndisponivel ? (
                    <p className="vw-site-agenda-error">{motivoIndisponivel}</p>
                  ) : slots.length === 0 ? (
                    <p className="vw-site-sec-sub">
                      {motivoIndisponivel ||
                        `Nenhum horário livre comporta ${duracaoTotalMin} min nesta data. Escolha outro dia.`}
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

                  {slotEscolhido && (
                    <p className="vw-site-agenda-selected-info vw-site-tabular">
                      Horário selecionado:{' '}
                      <strong>
                        {formatarIntervaloSP(slotEscolhido.inicioIso, slotEscolhido.fimIso)}
                      </strong>{' '}
                      ({duracaoTotalMin} min · {formatarPrecoSite(precoTotal)})
                    </p>
                  )}
                </div>

                {/* 4. Dados do cliente */}
                <div className="vw-site-agenda-row2">
                  <div>
                    <label className="vw-site-agenda-label" htmlFor={`nome-ag-${siteId}`}>
                      4. Seu nome *
                    </label>
                    <input
                      id={`nome-ag-${siteId}`}
                      type="text"
                      maxLength={80}
                      required
                      value={nomeCliente}
                      onChange={(e) => setNomeCliente(e.target.value)}
                      placeholder="Ex.: Lucas Almeida"
                      className="vw-site-input"
                    />
                  </div>
                  <div>
                    <label className="vw-site-agenda-label" htmlFor={`tel-ag-${siteId}`}>
                      Seu WhatsApp (com DDD) *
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
                    placeholder="Alguma preferência para o atendimento?"
                    className="vw-site-input"
                  />
                </div>

                {erro && <p className="vw-site-agenda-error">{erro}</p>}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    servicosSelecionados.length === 0 ||
                    !slotEscolhido ||
                    semProfCompativel
                  }
                  className="vw-site-btn vw-site-btn-accent vw-site-btn-lg"
                >
                  {submitting ? 'Confirmando...' : 'Confirmar agendamento'}
                </button>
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

export function SecaoLocalizacaoEContato({
  config,
  tituloContato = 'Contato',
  subtituloContato = 'Fale diretamente pelo WhatsApp para tirar dúvidas ou solicitar atendimento.',
  modoPreview = false,
}: {
  config: SiteConfig;
  tituloContato?: string;
  subtituloContato?: string;
  modoPreview?: boolean;
}) {
  const links = obterLinksSeguros(config);
  const foneFormatado = formatarWhatsappSite(config.whatsapp);
  const anoAtual = obterPartesSaoPaulo(new Date()).ano;

  return (
    <>
      <section id="localizacao" className="vw-site-section">
        <div className="vw-site-container">
          <div className="vw-site-sec-head">
            <h2 className="vw-site-sec-title">Localização</h2>
          </div>

          <div className="vw-site-card vw-site-local-card">
            <div className="vw-site-local-addr">
              <MapPin className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
              <p>{config.endereco}</p>
            </div>
            {links.mapa && (
              <a
                href={links.mapa}
                target="_blank"
                rel="noopener noreferrer"
                className="vw-site-btn vw-site-btn-secondary"
              >
                <ExternalLink className="vw-site-icon" aria-hidden="true" />
                <span>Ver no mapa</span>
              </a>
            )}
          </div>
        </div>
      </section>

      <section id="contato" className="vw-site-section">
        <div className="vw-site-container">
          <div className="vw-site-card vw-site-contact-card">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">{tituloContato}</h2>
              <p className="vw-site-sec-sub">{subtituloContato}</p>
            </div>

            <div className="vw-site-contact-actions">
              {links.whatsapp && (
                <a
                  href={links.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vw-site-btn vw-site-btn-accent vw-site-btn-lg"
                >
                  <MessageCircle className="vw-site-icon" aria-hidden="true" />
                  <span>Chamar no WhatsApp</span>
                </a>
              )}
              {links.instagram && (
                <a
                  href={links.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vw-site-btn vw-site-btn-secondary vw-site-btn-lg"
                >
                  <Instagram className="vw-site-icon" aria-hidden="true" />
                  <span>Instagram</span>
                </a>
              )}
            </div>

            {foneFormatado && (
              <p className="vw-site-contact-phone vw-site-tabular">
                WhatsApp: {foneFormatado}
              </p>
            )}
          </div>
        </div>
      </section>

      <footer className="vw-site-footer">
        <div className="vw-site-container vw-site-footer-inner">
          <p>
            © {anoAtual} {config.nomeNegocio}. Todos os direitos reservados.
          </p>
          <p>{config.endereco}</p>
        </div>
      </footer>

      {!modoPreview && links.whatsapp && (
        <a
          href={links.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chamar no WhatsApp"
          className="vw-site-wa-float"
        >
          <MessageCircle className="vw-site-icon-lg" aria-hidden="true" />
        </a>
      )}
    </>
  );
}
