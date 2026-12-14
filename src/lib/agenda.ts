import type {
  AgendamentoServicoSnapshot,
  AgendamentoStatus,
  HorarioLivreSlot,
  PassoGradeMin,
  Profissional,
  ProfissionalPublico,
  SiteAgendaConfig,
  SiteHorarioItem,
  SitePausaAgenda,
  SiteServicoItem,
} from '../sites/types';

export const TIMEZONE_BR = 'America/Sao_Paulo';

export const AGENDA_CONFIG_PADRAO: SiteAgendaConfig = {
  ativa: false,
  passo_min: 10,
  intervalo_entre_min: 0,
  antecedencia_min: 60,
  limite_dias: 30,
  pausas: [],
  dias_bloqueados: [],
  bloqueios_intervalos: [],
  profissionais: [],
};

export interface IntervaloTempo {
  inicio: Date | string;
  fim: Date | string;
}

export interface PartesSaoPaulo {
  ano: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
  segundo: number;
  diaSemanaIndex: number; // 0 = domingo ... 6 = sábado
  dataIso: string; // YYYY-MM-DD
  horaMinuto: string; // HH:MM
  minutosDoDia: number;
}

const WEEKDAY_MAP: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const FORMATADOR_SP = new Intl.DateTimeFormat('en-US', {
  timeZone: TIMEZONE_BR,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
  hourCycle: 'h23',
});

export function paraDate(valor: Date | string): Date {
  return valor instanceof Date ? new Date(valor.getTime()) : new Date(valor);
}

/**
 * Extrai componentes de data e hora estritamente no fuso America/Sao_Paulo,
 * independente do fuso do navegador ou do servidor.
 */
export function obterPartesSaoPaulo(valor: Date | string = new Date()): PartesSaoPaulo {
  const data = paraDate(valor);
  if (Number.isNaN(data.getTime())) {
    throw new Error('Data inválida para conversão em America/Sao_Paulo.');
  }

  const parts = FORMATADOR_SP.formatToParts(data);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';

  const ano = Number(get('year'));
  const mes = Number(get('month'));
  const dia = Number(get('day'));
  let hora = Number(get('hour'));
  if (hora === 24) hora = 0;
  const minuto = Number(get('minute'));
  const segundo = Number(get('second'));
  const wdKey = get('weekday').toLowerCase().slice(0, 3);
  const diaSemanaIndex = WEEKDAY_MAP[wdKey] ?? 0;

  const pad = (n: number) => String(n).padStart(2, '0');
  const dataIso = `${ano}-${pad(mes)}-${pad(dia)}`;
  const horaMinuto = `${pad(hora)}:${pad(minuto)}`;

  return {
    ano,
    mes,
    dia,
    hora,
    minuto,
    segundo,
    diaSemanaIndex,
    dataIso,
    horaMinuto,
    minutosDoDia: hora * 60 + minuto,
  };
}

export function parseHoraParaMinutos(horaTexto: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(horaTexto ?? '').trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function minutosParaHora(minutos: number): string {
  const seguro = ((Math.trunc(minutos) % 1440) + 1440) % 1440;
  const h = Math.floor(seguro / 60);
  const m = seguro % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Converte uma data ('YYYY-MM-DD') e horário ('HH:MM') em America/Sao_Paulo
 * para um Date UTC exato, sem depender do fuso local da máquina.
 */
export function spParaUtcDate(dataIso: string, horaMinuto: string): Date {
  const mData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dataIso ?? '').trim());
  const minDia = parseHoraParaMinutos(horaMinuto);
  if (!mData || minDia === null) {
    throw new Error('Data ou horário inválido.');
  }

  const ano = Number(mData[1]);
  const mes = Number(mData[2]);
  const dia = Number(mData[3]);
  const hora = Math.floor(minDia / 60);
  const minuto = minDia % 60;

  // Valida se a data existe no calendário (ex.: rejeita 2026-02-31)
  const checkCal = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    checkCal.getUTCFullYear() !== ano ||
    checkCal.getUTCMonth() + 1 !== mes ||
    checkCal.getUTCDate() !== dia
  ) {
    throw new Error('Data de calendário inexistente.');
  }

  // Primeiro chute assumindo UTC-3 (padrão America/Sao_Paulo); ajusta automaticamente se houver diferença histórica de offset
  const alvoUtcWall = Date.UTC(ano, mes - 1, dia, hora, minuto, 0, 0);
  let candidato = new Date(alvoUtcWall + 3 * 60 * 60_000);
  const p = obterPartesSaoPaulo(candidato);
  const obtidoWall = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, 0, 0);
  const diffMs = alvoUtcWall - obtidoWall;
  if (diffMs !== 0) {
    candidato = new Date(candidato.getTime() + diffMs);
  }
  return candidato;
}

export function somarDiasIso(dataIso: string, dias: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dataIso ?? '').trim());
  if (!m) {
    throw new Error('Data inválida.');
  }
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + dias));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function spParaUtcComOffsetMinutos(dataBaseIso: string, minutosDesdeMeiaNoite: number): Date {
  const diasExtras = Math.floor(minutosDesdeMeiaNoite / 1440);
  const minDia = ((minutosDesdeMeiaNoite % 1440) + 1440) % 1440;
  const dataAlvo = diasExtras === 0 ? dataBaseIso : somarDiasIso(dataBaseIso, diasExtras);
  return spParaUtcDate(dataAlvo, minutosParaHora(minDia));
}

export function formatarHoraSP(valor: Date | string): string {
  return obterPartesSaoPaulo(valor).horaMinuto;
}

export function formatarDataSP(valor: Date | string): string {
  const p = obterPartesSaoPaulo(valor);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(p.dia)}/${pad(p.mes)}/${p.ano}`;
}

export function formatarDataIsoSP(valor: Date | string): string {
  return obterPartesSaoPaulo(valor).dataIso;
}

export function formatarIntervaloSP(inicio: Date | string, fim: Date | string): string {
  return `das ${formatarHoraSP(inicio)} às ${formatarHoraSP(fim)}`;
}

export function clampDuracaoMin(valor: number | undefined | null, fallback = 30): number {
  const n = Math.trunc(Number(valor));
  if (!Number.isFinite(n) || n < 5) return fallback;
  if (n > 480) return 480;
  return n;
}

export function calcularDuracaoTotalMin(
  servicos: Array<Pick<SiteServicoItem, 'duracao_min' | 'intervalo_min'>>,
  intervaloExtraMin = 0,
): number {
  if (!Array.isArray(servicos) || servicos.length === 0) return 0;

  const somaServicos = servicos.reduce((acc, s) => {
    const dur = clampDuracaoMin(s.duracao_min, 30);
    const limpeza = Math.max(0, Math.min(30, Math.trunc(Number(s.intervalo_min ?? 0))));
    return acc + dur + limpeza;
  }, 0);

  const extra = Math.max(0, Math.min(30, Math.trunc(Number(intervaloExtraMin ?? 0))));
  return somaServicos + extra;
}

/**
 * Calcula o instante exato de término (Date UTC) a partir de início e lista de serviços (ou duração em minutos).
 */
export function calcularFim(
  inicio: Date | string,
  servicosOuMinutos:
    | number
    | Array<Pick<SiteServicoItem, 'duracao_min' | 'intervalo_min'>>,
  intervaloExtraMin = 0,
): Date {
  const ini = paraDate(inicio);
  if (Number.isNaN(ini.getTime())) {
    throw new Error('Horário de início inválido.');
  }

  const totalMin =
    typeof servicosOuMinutos === 'number'
      ? Math.max(1, Math.trunc(servicosOuMinutos))
      : calcularDuracaoTotalMin(servicosOuMinutos, intervaloExtraMin);

  if (totalMin <= 0) {
    throw new Error('Selecione pelo menos um serviço com duração válida.');
  }

  return new Date(ini.getTime() + totalMin * 60_000);
}

/**
 * Regra canônica de sobreposição de intervalos semi-abertos [inicio, fim):
 * Dois intervalos se sobrepõem se e somente se a.inicio < b.fim && b.inicio < a.fim.
 * Horários encostados ([08:00, 08:30) e [08:30, 09:10)) NÃO conflitam.
 */
export function temConflito(a: IntervaloTempo, b: IntervaloTempo): boolean {
  const aIni = paraDate(a.inicio).getTime();
  const aFim = paraDate(a.fim).getTime();
  const bIni = paraDate(b.inicio).getTime();
  const bFim = paraDate(b.fim).getTime();

  if (
    Number.isNaN(aIni) ||
    Number.isNaN(aFim) ||
    Number.isNaN(bIni) ||
    Number.isNaN(bFim) ||
    aFim <= aIni ||
    bFim <= bIni
  ) {
    return false;
  }

  return aIni < bFim && bIni < aFim;
}

export function diffDiasCalendario(dataIsoAlvo: string, dataIsoBase: string): number {
  const parse = (iso: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return null;
    return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000);
  };
  const a = parse(dataIsoAlvo);
  const b = parse(dataIsoBase);
  if (a === null || b === null) return Number.NaN;
  return a - b;
}

const DIAS_POR_INDICE = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

export function normalizarNomeDia(texto: string): string {
  return String(texto ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/-feira$/, '');
}

/**
 * Normaliza texto para busca no fluxo de agendamento: minúsculas, sem
 * acentos e com espaços colapsados ("Pigmentação" casa com "pigmentacao").
 */
export function normalizarTextoBusca(texto: string | null | undefined): string {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Rótulo do grupo dos serviços sem categoria quando há categorias no site. */
export const CATEGORIA_SERVICO_OUTROS = 'Outros';

export function categoriaDoServico(servico: Pick<SiteServicoItem, 'categoria'>): string {
  const categoria = String(servico.categoria ?? '').trim();
  return categoria || CATEGORIA_SERVICO_OUTROS;
}

/**
 * Categorias distintas dos serviços, na ordem em que aparecem. Retorna []
 * quando nenhum serviço tem categoria (aí não vale mostrar filtro); serviços
 * sem categoria viram "Outros" só quando existem categorias de verdade.
 */
export function categoriasDeServicos(
  servicos: Array<Pick<SiteServicoItem, 'categoria'>>,
): string[] {
  const temCategoriaReal = servicos.some((s) => String(s.categoria ?? '').trim().length > 0);
  if (!temCategoriaReal) return [];
  const vistas = new Set<string>();
  const categorias: string[] = [];
  for (const servico of servicos) {
    const categoria = categoriaDoServico(servico);
    const chave = normalizarTextoBusca(categoria);
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    categorias.push(categoria);
  }
  return categorias;
}

/**
 * Filtra serviços por categoria (null/'' = todas) e busca livre sobre
 * nome, categoria e descrição, sem acento. Busca com vários termos exige
 * todos os termos (ex.: "corte barba" casa "Corte + Barba").
 */
export function filtrarServicosAgendamento<T extends Pick<SiteServicoItem, 'nome' | 'descricao' | 'categoria'>>(
  servicos: T[],
  filtro: { busca?: string; categoria?: string | null },
): T[] {
  const categoriaFiltro = filtro.categoria ? normalizarTextoBusca(filtro.categoria) : '';
  const termos = normalizarTextoBusca(filtro.busca).split(' ').filter(Boolean);
  return servicos.filter((servico) => {
    if (
      categoriaFiltro &&
      normalizarTextoBusca(categoriaDoServico(servico)) !== categoriaFiltro
    ) {
      return false;
    }
    if (termos.length === 0) return true;
    const texto = normalizarTextoBusca(
      `${servico.nome} ${servico.categoria ?? ''} ${servico.descricao ?? ''}`,
    );
    return termos.every((termo) => texto.includes(termo));
  });
}

/** Filtra profissionais por nome/especialidade, sem acento (busca vazia = todos). */
export function filtrarProfissionaisAgendamento<
  T extends Pick<ProfissionalPublico, 'nome' | 'especialidade'>,
>(profissionais: T[], busca: string): T[] {
  const termos = normalizarTextoBusca(busca).split(' ').filter(Boolean);
  if (termos.length === 0) return profissionais;
  return profissionais.filter((profissional) => {
    const texto = normalizarTextoBusca(
      `${profissional.nome} ${profissional.especialidade ?? ''}`,
    );
    return termos.every((termo) => texto.includes(termo));
  });
}

export function obterExpedienteParaData(
  horarios: SiteHorarioItem[],
  dataIso: string,
): SiteHorarioItem | null {
  let dt: Date;
  try {
    dt = spParaUtcDate(dataIso, '12:00');
  } catch {
    return null;
  }
  const diaIdx = obterPartesSaoPaulo(dt).diaSemanaIndex;
  const chave = DIAS_POR_INDICE[diaIdx];
  return horarios.find((h) => normalizarNomeDia(h.dia) === chave) ?? null;
}

export interface GerarHorariosLivresParams {
  data: string; // YYYY-MM-DD em America/Sao_Paulo
  duracaoTotal: number;
  expediente: Pick<SiteHorarioItem, 'aberto' | 'abre' | 'fecha'> | null;
  pausas?: SitePausaAgenda[];
  agendamentos: Array<{
    inicio: Date | string;
    fim: Date | string;
    status?: AgendamentoStatus | string;
    profissional_id?: string | null;
  }>;
  passo?: PassoGradeMin;
  antecedencia?: number; // minutos mínimos antes do início
  limiteDias?: number; // máximo de dias à frente
  bloqueios?: string[]; // datas YYYY-MM-DD bloqueadas
  profissionalId?: string | null;
  profissionaisIds?: string[];
  agora?: Date;
}

export function encontrarProfissionalLivre(params: {
  profissionaisIds: string[];
  agendamentos: Array<{
    inicio: Date | string;
    fim: Date | string;
    status?: AgendamentoStatus | string;
    profissional_id?: string | null;
  }>;
  inicio: Date | string;
  fim: Date | string;
}): string | null {
  const intervalo: IntervaloTempo = { inicio: params.inicio, fim: params.fim };
  for (const pid of params.profissionaisIds) {
    const temOcupacao = params.agendamentos.some(
      (ag) =>
        ag.status !== 'cancelado' &&
        (ag.profissional_id ?? null) === pid &&
        temConflito(intervalo, ag),
    );
    if (!temOcupacao) {
      return pid;
    }
  }
  return null;
}

export function gerarHorariosLivres(params: GerarHorariosLivresParams): HorarioLivreSlot[] {
  const duracaoTotal = Math.trunc(Number(params.duracaoTotal));
  if (!Number.isFinite(duracaoTotal) || duracaoTotal <= 0) {
    return [];
  }

  const expediente = params.expediente;
  if (!expediente || !expediente.aberto) {
    return [];
  }

  const abreMin = parseHoraParaMinutos(expediente.abre);
  const fechaMin = parseHoraParaMinutos(expediente.fecha);
  if (abreMin === null || fechaMin === null || fechaMin === abreMin) {
    return [];
  }

  const ehVirada = fechaMin < abreMin;
  const fechaEfetivaMin = ehVirada ? fechaMin + 1440 : fechaMin;

  if (Array.isArray(params.bloqueios) && params.bloqueios.includes(params.data)) {
    return [];
  }

  const agora = params.agora ? paraDate(params.agora) : new Date();
  const hojeSP = obterPartesSaoPaulo(agora).dataIso;
  const diffDias = diffDiasCalendario(params.data, hojeSP);
  const limiteDias = Math.max(0, Math.trunc(Number(params.limiteDias ?? 365)));

  if (!Number.isFinite(diffDias) || diffDias < 0 || diffDias > limiteDias) {
    return [];
  }

  const passoRaw = Number(params.passo ?? 10);
  const passo: PassoGradeMin =
    passoRaw === 5 || passoRaw === 10 || passoRaw === 15 || passoRaw === 30 ? passoRaw : 10;
  const antecedencia = Math.max(0, Math.trunc(Number(params.antecedencia ?? 0)));
  const inicioMinimoMs = agora.getTime() + antecedencia * 60_000;

  // Converte pausas válidas em intervalos UTC (incluindo pausas após a meia-noite em turnos de virada)
  const pausasUtc: IntervaloTempo[] = [];
  for (const p of params.pausas ?? []) {
    let pIni = parseHoraParaMinutos(p.inicio);
    let pFim = parseHoraParaMinutos(p.fim);
    if (pIni !== null && pFim !== null && pFim !== pIni) {
      if (ehVirada && pIni < abreMin) {
        pIni += 1440;
        pFim += 1440;
      }
      if (pFim < pIni) {
        pFim += 1440;
      }
      pausasUtc.push({
        inicio: spParaUtcComOffsetMinutos(params.data, pIni),
        fim: spParaUtcComOffsetMinutos(params.data, pFim),
      });
    }
  }

  const reqProfRaw =
    params.profissionalId === 'qualquer' ? null : (params.profissionalId ?? null);
  const profsDisponiveis = (params.profissionaisIds ?? []).filter(Boolean);
  const modoQualquerProf =
    reqProfRaw === null && profsDisponiveis.length > 0;

  // Filtra agendamentos ativos do profissional (ou todos ativos quando em modoQualquerProf)
  const ativos = (params.agendamentos ?? []).filter((ag) => ag.status !== 'cancelado');
  const ocupadosEspecifico = modoQualquerProf
    ? []
    : ativos.filter((ag) => {
        if (params.profissionalId !== undefined) {
          return (ag.profissional_id ?? null) === reqProfRaw;
        }
        return true;
      });

  const livres: HorarioLivreSlot[] = [];

  for (let m = abreMin; m + duracaoTotal <= fechaEfetivaMin; m += passo) {
    const horaStr = minutosParaHora(m);
    const slotInicio = spParaUtcComOffsetMinutos(params.data, m);
    const slotFim = new Date(slotInicio.getTime() + duracaoTotal * 60_000);

    // Respeita antecedência mínima (e garante que "hoje" só mostra horários futuros)
    if (slotInicio.getTime() < inicioMinimoMs) {
      continue;
    }

    const intervaloCandidato: IntervaloTempo = { inicio: slotInicio, fim: slotFim };

    if (pausasUtc.some((pausa) => temConflito(intervaloCandidato, pausa))) {
      continue;
    }

    if (modoQualquerProf) {
      const livreParaAlgum = encontrarProfissionalLivre({
        profissionaisIds: profsDisponiveis,
        agendamentos: ativos,
        inicio: slotInicio,
        fim: slotFim,
      });
      if (!livreParaAlgum) {
        continue;
      }
    } else if (ocupadosEspecifico.some((ag) => temConflito(intervaloCandidato, ag))) {
      continue;
    }

    livres.push({
      hora: horaStr,
      inicioIso: slotInicio.toISOString(),
      fimIso: slotFim.toISOString(),
    });
  }

  return livres;
}

export function profissionalRealizaTodosServicos(
  servicosVinculadosIds: string[],
  servicosSolicitadosIds: string[],
): boolean {
  if (!Array.isArray(servicosSolicitadosIds) || servicosSolicitadosIds.length === 0) {
    return true;
  }
  const set = new Set(servicosVinculadosIds);
  return servicosSolicitadosIds.every((id) => set.has(id));
}

export function resolverServicosComOverrides(params: {
  servicosSite: SiteServicoItem[];
  servicoIds: string[];
  intervaloEntreMin?: number;
  profissional?: Pick<Profissional, 'servicos'> | null;
  profissionalPublico?: Pick<ProfissionalPublico, 'servicos_override'> | null;
}): {
  snapshots: AgendamentoServicoSnapshot[];
  duracaoTotalMin: number;
  precoTotal: number;
} {
  const mapaSite = new Map(params.servicosSite.map((s) => [s.id, s]));
  const snapshots: AgendamentoServicoSnapshot[] = [];

  for (const id of params.servicoIds) {
    const base = mapaSite.get(id);
    if (!base) {
      throw new Error('Um ou mais serviços selecionados não existem neste site.');
    }

    const overrideAdmin = params.profissional?.servicos.find((v) => v.servico_id === id);
    const overridePub = params.profissionalPublico?.servicos_override?.[id];

    const duracaoOverride =
      overrideAdmin?.duracao_min ?? overridePub?.duracao_min ?? null;
    const precoOverride =
      overrideAdmin?.preco !== null && overrideAdmin?.preco !== undefined
        ? overrideAdmin.preco
        : overridePub?.preco !== null && overridePub?.preco !== undefined
          ? overridePub.preco
          : undefined;

    const duracao_min =
      duracaoOverride !== null && duracaoOverride !== undefined
        ? clampDuracaoMin(duracaoOverride, 30)
        : clampDuracaoMin(base.duracao_min, 30);

    const intervalo_min = Math.max(
      0,
      Math.min(30, Math.trunc(Number(base.intervalo_min ?? 0))),
    );

    const precoBruto = precoOverride !== undefined ? precoOverride : base.preco;
    const preco =
      typeof precoBruto === 'number' && Number.isFinite(precoBruto) && precoBruto >= 0
        ? Math.round(precoBruto * 100) / 100
        : null;

    snapshots.push({
      id: base.id,
      nome: base.nome,
      duracao_min,
      intervalo_min,
      preco,
    });
  }

  const duracaoTotalMin = calcularDuracaoTotalMin(
    snapshots,
    params.intervaloEntreMin ?? 0,
  );
  const precoCentavos = snapshots.reduce(
    (acc, s) => acc + (typeof s.preco === 'number' ? Math.round(s.preco * 100) : 0),
    0,
  );

  return {
    snapshots,
    duracaoTotalMin,
    precoTotal: Math.round(precoCentavos) / 100,
  };
}

function verificarIntervaloEmDiaEstabelecimento(params: {
  dataBase: string;
  horariosSalao: SiteHorarioItem[];
  agendaCfg: Pick<SiteAgendaConfig, 'pausas' | 'dias_bloqueados'>;
  iniMs: number;
  fimMs: number;
}): { ok: true } | { ok: false; motivo: string } {
  const { dataBase, horariosSalao, agendaCfg, iniMs, fimMs } = params;

  if (agendaCfg.dias_bloqueados.includes(dataBase)) {
    return { ok: false, motivo: 'Esta data está bloqueada para agendamentos.' };
  }

  const exp = obterExpedienteParaData(horariosSalao, dataBase);
  if (!exp || !exp.aberto) {
    return { ok: false, motivo: 'Estabelecimento fechado nesta data.' };
  }

  const abreMin = parseHoraParaMinutos(exp.abre);
  const fechaMin = parseHoraParaMinutos(exp.fecha);
  if (abreMin === null || fechaMin === null || fechaMin === abreMin) {
    return { ok: false, motivo: 'Horário de funcionamento inválido para esta data.' };
  }

  const ehVirada = fechaMin < abreMin;
  const fechaEfetiva = ehVirada ? fechaMin + 1440 : fechaMin;
  const expIniMs = spParaUtcComOffsetMinutos(dataBase, abreMin).getTime();
  const expFimMs = spParaUtcComOffsetMinutos(dataBase, fechaEfetiva).getTime();

  if (iniMs < expIniMs || fimMs > expFimMs) {
    return { ok: false, motivo: 'Horário fora do expediente do estabelecimento.' };
  }

  for (const p of agendaCfg.pausas ?? []) {
    let pIni = parseHoraParaMinutos(p.inicio);
    let pFim = parseHoraParaMinutos(p.fim);
    if (pIni !== null && pFim !== null && pFim !== pIni) {
      if (ehVirada && pIni < abreMin) {
        pIni += 1440;
        pFim += 1440;
      }
      if (pFim < pIni) pFim += 1440;
      const pIniUtc = spParaUtcComOffsetMinutos(dataBase, pIni);
      const pFimUtc = spParaUtcComOffsetMinutos(dataBase, pFim);
      if (
        temConflito(
          { inicio: new Date(iniMs), fim: new Date(fimMs) },
          { inicio: pIniUtc, fim: pFimUtc },
        )
      ) {
        return { ok: false, motivo: 'Horário coincide com uma pausa do estabelecimento.' };
      }
    }
  }

  return { ok: true };
}

export function validarEscalaIntervaloProfissional(params: {
  horariosSalao: SiteHorarioItem[];
  agendaCfg: Pick<SiteAgendaConfig, 'pausas' | 'dias_bloqueados' | 'bloqueios_intervalos'>;
  profissional:
    | (Pick<Profissional, 'ativo' | 'excluido_em' | 'horarios'> &
        Partial<Pick<Profissional, 'id' | 'codigo_publico'>>)
    | null;
  inicio: Date | string;
  fim: Date | string;
}): string | null {
  const iniDate = paraDate(params.inicio);
  const fimDate = paraDate(params.fim);
  if (
    Number.isNaN(iniDate.getTime()) ||
    Number.isNaN(fimDate.getTime()) ||
    fimDate.getTime() <= iniDate.getTime()
  ) {
    return 'Intervalo de horário inválido.';
  }

  const iniMs = iniDate.getTime();
  const fimMs = fimDate.getTime();
  const spIni = obterPartesSaoPaulo(iniDate);
  const dataIni = spIni.dataIso;
  const dataOntem = somarDiasIso(dataIni, -1);

  let dataExpediente = dataIni;
  const checkHoje = verificarIntervaloEmDiaEstabelecimento({
    dataBase: dataIni,
    horariosSalao: params.horariosSalao,
    agendaCfg: params.agendaCfg,
    iniMs,
    fimMs,
  });

  if (!checkHoje.ok) {
    // Verifica se o intervalo faz parte do expediente de ontem que virou a meia-noite
    const expOntem = obterExpedienteParaData(params.horariosSalao, dataOntem);
    const oAbre = expOntem ? parseHoraParaMinutos(expOntem.abre) : null;
    const oFecha = expOntem ? parseHoraParaMinutos(expOntem.fecha) : null;
    const ontemVirou =
      Boolean(expOntem?.aberto) && oAbre !== null && oFecha !== null && oFecha < oAbre;

    if (ontemVirou) {
      const checkOntem = verificarIntervaloEmDiaEstabelecimento({
        dataBase: dataOntem,
        horariosSalao: params.horariosSalao,
        agendaCfg: params.agendaCfg,
        iniMs,
        fimMs,
      });
      if (checkOntem.ok) {
        dataExpediente = dataOntem;
      } else {
        return checkOntem.motivo;
      }
    } else {
      return checkHoje.motivo;
    }
  }

  const prof = params.profissional;

  // Bloqueios pontuais do painel do dono: sem profissional = estabelecimento
  // inteiro; com código = somente aquele profissional.
  for (const bloqueio of params.agendaCfg.bloqueios_intervalos ?? []) {
    const codigoBloqueio = bloqueio.profissional_codigo?.trim() || null;
    const atingeProfissional =
      codigoBloqueio === null ||
      (prof !== null &&
        (codigoBloqueio === prof.codigo_publico || codigoBloqueio === prof.id));
    if (!atingeProfissional) continue;
    const bloqueioIni = paraDate(bloqueio.inicio);
    const bloqueioFim = paraDate(bloqueio.fim);
    if (
      Number.isNaN(bloqueioIni.getTime()) ||
      Number.isNaN(bloqueioFim.getTime()) ||
      bloqueioFim.getTime() <= bloqueioIni.getTime()
    ) {
      continue;
    }
    if (temConflito({ inicio: iniDate, fim: fimDate }, { inicio: bloqueioIni, fim: bloqueioFim })) {
      return codigoBloqueio === null
        ? 'Horário bloqueado pelo estabelecimento.'
        : 'Horário bloqueado para este profissional.';
    }
  }

  if (!prof) {
    return null;
  }

  if (!prof.ativo || prof.excluido_em) {
    return 'Profissional indisponível para novos agendamentos.';
  }

  const cfgProf = prof.horarios;
  if (
    cfgProf.dias_bloqueados.includes(dataIni) ||
    cfgProf.dias_bloqueados.includes(dataExpediente)
  ) {
    return 'Profissional indisponível nesta data (folga ou férias).';
  }

  for (const p of cfgProf.pausas ?? []) {
    const pIni = parseHoraParaMinutos(p.inicio);
    const pFim = parseHoraParaMinutos(p.fim);
    if (pIni !== null && pFim !== null && pFim > pIni) {
      const pIniUtc = spParaUtcComOffsetMinutos(dataIni, pIni);
      const pFimUtc = spParaUtcComOffsetMinutos(dataIni, pFim);
      if (temConflito({ inicio: iniDate, fim: fimDate }, { inicio: pIniUtc, fim: pFimUtc })) {
        return 'Horário coincide com a pausa da profissional.';
      }
    }
  }

  if (!cfgProf.usar_horario_salao) {
    const spDia = obterPartesSaoPaulo(spParaUtcDate(dataExpediente, '12:00'));
    const chaveDia = DIAS_POR_INDICE[spDia.diaSemanaIndex];
    const diaCfg = cfgProf.dias.find((d) => normalizarNomeDia(d.dia) === chaveDia);
    if (!diaCfg || !diaCfg.aberto || diaCfg.turnos.length === 0) {
      return 'Profissional não atende neste dia da semana.';
    }

    const cabeEmTurno = diaCfg.turnos.some((t) => {
      const tIni = parseHoraParaMinutos(t.inicio);
      const tFim = parseHoraParaMinutos(t.fim);
      if (tIni === null || tFim === null || tFim <= tIni) return false;
      const tIniMs = spParaUtcComOffsetMinutos(dataExpediente, tIni).getTime();
      const tFimMs = spParaUtcComOffsetMinutos(dataExpediente, tFim).getTime();
      return iniMs >= tIniMs && fimMs <= tFimMs;
    });

    if (!cabeEmTurno) {
      return 'Horário fora do turno de trabalho da profissional.';
    }
  }

  return null;
}

export interface GerarHorariosLivresEquipeResult {
  slots: HorarioLivreSlot[];
  semProfissionalCompativel: boolean;
  motivoIndisponivel?: string;
}

/**
 * Une as listas de horários livres de vários profissionais ("Qualquer
 * profissional"): um horário aparece se pelo menos um profissional estiver
 * livre nele. Deduplica por início e ordena cronologicamente.
 */
export function unirHorariosLivres(
  listas: Array<HorarioLivreSlot[]>,
): HorarioLivreSlot[] {
  const mapaSlots = new Map<string, HorarioLivreSlot>();
  for (const lista of listas) {
    for (const slot of lista) {
      if (!mapaSlots.has(slot.inicioIso)) {
        mapaSlots.set(slot.inicioIso, slot);
      }
    }
  }
  return Array.from(mapaSlots.values()).sort(
    (a, b) => new Date(a.inicioIso).getTime() - new Date(b.inicioIso).getTime(),
  );
}

export function gerarHorariosLivresEquipe(params: {
  data: string;
  horariosSalao: SiteHorarioItem[];
  agendaCfg: SiteAgendaConfig;
  servicosSite: SiteServicoItem[];
  servicoIds: string[];
  agendamentos: Array<{
    inicio: Date | string;
    fim: Date | string;
    status?: AgendamentoStatus | string;
    profissional_id?: string | null;
  }>;
  equipe: Profissional[];
  profissionalIdSelecionado?: string | null;
  agora?: Date;
}): GerarHorariosLivresEquipeResult {
  if (!params.servicoIds || params.servicoIds.length === 0) {
    return { slots: [], semProfissionalCompativel: false };
  }

  const expediente = obterExpedienteParaData(params.horariosSalao, params.data);
  const equipeAtiva = params.equipe
    .filter((p) => p.ativo && !p.excluido_em)
    .sort((a, b) => a.ordem - b.ordem);

  // Site sem profissionais cadastrados no módulo de equipe -> regra global do estabelecimento
  if (params.equipe.length === 0) {
    let duracaoDefault = 0;
    try {
      duracaoDefault = resolverServicosComOverrides({
        servicosSite: params.servicosSite,
        servicoIds: params.servicoIds,
        intervaloEntreMin: params.agendaCfg.intervalo_entre_min,
      }).duracaoTotalMin;
    } catch {
      return { slots: [], semProfissionalCompativel: false };
    }

    const slots = gerarHorariosLivres({
      data: params.data,
      duracaoTotal: duracaoDefault,
      expediente,
      pausas: params.agendaCfg.pausas,
      agendamentos: params.agendamentos,
      passo: params.agendaCfg.passo_min,
      antecedencia: params.agendaCfg.antecedencia_min,
      limiteDias: params.agendaCfg.limite_dias,
      bloqueios: params.agendaCfg.dias_bloqueados,
      profissionalId: null,
      agora: params.agora,
    }).filter(
      (slot) =>
        validarEscalaIntervaloProfissional({
          horariosSalao: params.horariosSalao,
          agendaCfg: params.agendaCfg,
          profissional: null,
          inicio: slot.inicioIso,
          fim: slot.fimIso,
        }) === null,
    );
    return { slots, semProfissionalCompativel: false };
  }

  if (equipeAtiva.length === 0) {
    return {
      slots: [],
      semProfissionalCompativel: true,
      motivoIndisponivel: 'Nenhuma profissional ativa disponível no momento.',
    };
  }

  const gerarParaProfissional = (prof: Profissional): HorarioLivreSlot[] => {
    const { duracaoTotalMin } = resolverServicosComOverrides({
      servicosSite: params.servicosSite,
      servicoIds: params.servicoIds,
      intervaloEntreMin: params.agendaCfg.intervalo_entre_min,
      profissional: prof,
    });

    const agsProf = params.agendamentos
      .filter(
        (ag) =>
          ag.status !== 'cancelado' &&
          (ag.profissional_id === prof.id || ag.profissional_id === prof.codigo_publico),
      )
      .map((ag) => ({ ...ag, profissional_id: prof.id }));

    const brutos = gerarHorariosLivres({
      data: params.data,
      duracaoTotal: duracaoTotalMin,
      expediente,
      pausas: params.agendaCfg.pausas,
      agendamentos: agsProf,
      passo: params.agendaCfg.passo_min,
      antecedencia: params.agendaCfg.antecedencia_min,
      limiteDias: params.agendaCfg.limite_dias,
      bloqueios: params.agendaCfg.dias_bloqueados,
      profissionalId: prof.id,
      agora: params.agora,
    });

    return brutos.filter(
      (slot) =>
        validarEscalaIntervaloProfissional({
          horariosSalao: params.horariosSalao,
          agendaCfg: params.agendaCfg,
          profissional: prof,
          inicio: slot.inicioIso,
          fim: slot.fimIso,
        }) === null,
    );
  };

  if (params.profissionalIdSelecionado && params.profissionalIdSelecionado !== 'qualquer') {
    const selecionada = equipeAtiva.find(
      (p) =>
        p.id === params.profissionalIdSelecionado ||
        p.codigo_publico === params.profissionalIdSelecionado,
    );
    if (!selecionada) {
      return {
        slots: [],
        semProfissionalCompativel: true,
        motivoIndisponivel: 'Profissional indisponível para novos agendamentos.',
      };
    }

    if (
      !profissionalRealizaTodosServicos(
        selecionada.servicos.map((v) => v.servico_id),
        params.servicoIds,
      )
    ) {
      return {
        slots: [],
        semProfissionalCompativel: true,
        motivoIndisponivel: `${selecionada.nome} não realiza todos os serviços selecionados.`,
      };
    }

    try {
      return {
        slots: gerarParaProfissional(selecionada),
        semProfissionalCompativel: false,
      };
    } catch {
      return { slots: [], semProfissionalCompativel: false };
    }
  }

  // Modo "Qualquer profissional": filtra quem realiza TODOS os serviços selecionados juntos
  const candidatas = equipeAtiva.filter((p) =>
    profissionalRealizaTodosServicos(
      p.servicos.map((v) => v.servico_id),
      params.servicoIds,
    ),
  );

  if (candidatas.length === 0) {
    return {
      slots: [],
      semProfissionalCompativel: true,
      motivoIndisponivel:
        'Nenhuma profissional realiza todos os serviços selecionados juntos.',
    };
  }

  const listasPorCandidata: HorarioLivreSlot[][] = [];
  for (const cand of candidatas) {
    try {
      listasPorCandidata.push(gerarParaProfissional(cand));
    } catch {
      // Ignora erro de serviço inexistente na candidata
    }
  }

  return { slots: unirHorariosLivres(listasPorCandidata), semProfissionalCompativel: false };
}

const DIAS_CURTOS_PT: Record<string, string> = {
  segunda: 'Seg',
  terca: 'Ter',
  quarta: 'Qua',
  quinta: 'Qui',
  sexta: 'Sex',
  sabado: 'Sáb',
  domingo: 'Dom',
};

/**
 * Resume os horários da semana de forma compacta para a faixa rápida (ex.: "Seg a Sáb · 08:00 às 20:00").
 */
export function resumirHorariosCompacto(horarios: SiteHorarioItem[]): string {
  const abertos = horarios.filter((h) => h.aberto && h.abre && h.fecha);
  if (abertos.length === 0) return 'Consulte nossos horários';

  const rotuloDia = (d: string) => DIAS_CURTOS_PT[normalizarNomeDia(d)] ?? d.slice(0, 3);
  const primeiro = abertos[0];
  const ultimo = abertos[abertos.length - 1];
  const todosMesmoHorario = abertos.every(
    (h) => h.abre === primeiro.abre && h.fecha === primeiro.fecha,
  );

  if (todosMesmoHorario && abertos.length > 1) {
    return `${rotuloDia(primeiro.dia)} a ${rotuloDia(ultimo.dia)} · ${primeiro.abre} às ${primeiro.fecha}`;
  }
  return `${rotuloDia(primeiro.dia)} ${primeiro.abre}–${primeiro.fecha} (${abertos.length} dias)`;
}

/**
 * Calcula destaque de hoje e estado "aberto agora" / "fechado agora"
 * sempre usando o fuso America/Sao_Paulo (inclusive domingo e virada de meia-noite).
 */
export function resolverHorariosComHoje(
  horarios: SiteHorarioItem[],
  agora: Date = new Date(),
): {
  itens: Array<SiteHorarioItem & { ehHoje: boolean }>;
  abertoAgora: boolean;
  resumoHoje: string;
} {
  const sp = obterPartesSaoPaulo(agora);
  const hojeChave = DIAS_POR_INDICE[sp.diaSemanaIndex];
  const ontemChave = DIAS_POR_INDICE[(sp.diaSemanaIndex + 6) % 7];

  let abertoAgora = false;
  let resumoHoje = '';

  const itemOntem = horarios.find((h) => normalizarNomeDia(h.dia) === ontemChave);
  let abertoPorViradaOntem = false;
  let fechaViradaOntem = '';

  if (itemOntem?.aberto) {
    const oAbre = parseHoraParaMinutos(itemOntem.abre);
    const oFecha = parseHoraParaMinutos(itemOntem.fecha);
    if (oAbre !== null && oFecha !== null && oFecha < oAbre && sp.minutosDoDia < oFecha) {
      abertoPorViradaOntem = true;
      fechaViradaOntem = itemOntem.fecha;
    }
  }

  const itens = horarios.map((item) => {
    const ehHoje = normalizarNomeDia(item.dia) === hojeChave;
    if (ehHoje) {
      if (item.aberto) {
        const abreMin = parseHoraParaMinutos(item.abre);
        const fechaMin = parseHoraParaMinutos(item.fecha);
        if (abreMin !== null && fechaMin !== null) {
          const estaAbertoHoje =
            fechaMin >= abreMin
              ? sp.minutosDoDia >= abreMin && sp.minutosDoDia < fechaMin
              : sp.minutosDoDia >= abreMin; // expediente que vira após meia-noite

          if (estaAbertoHoje) {
            abertoAgora = true;
            resumoHoje = `Hoje (${item.dia}): aberto agora · fecha às ${item.fecha}`;
          } else if (abertoPorViradaOntem) {
            abertoAgora = true;
            resumoHoje = `Aberto agora (atendimento estendido até ${fechaViradaOntem})`;
          } else if (sp.minutosDoDia < abreMin) {
            resumoHoje = `Hoje (${item.dia}): fechado agora · abre às ${item.abre}`;
          } else {
            resumoHoje = `Hoje (${item.dia}): fechado agora · encerrou às ${item.fecha}`;
          }
        } else {
          resumoHoje = `Hoje (${item.dia}): ${item.abre} – ${item.fecha}`;
        }
      } else if (abertoPorViradaOntem) {
        abertoAgora = true;
        resumoHoje = `Aberto agora (atendimento estendido até ${fechaViradaOntem})`;
      } else {
        resumoHoje = `Hoje (${item.dia}): fechado`;
      }
    }
    return { ...item, ehHoje };
  });

  if (!resumoHoje) {
    resumoHoje = abertoAgora ? 'Aberto agora' : 'Confira nossos horários de atendimento.';
  }

  return {
    itens,
    abertoAgora,
    resumoHoje,
  };
}
