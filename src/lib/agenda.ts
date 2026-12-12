import type {
  AgendamentoStatus,
  HorarioLivreSlot,
  PassoGradeMin,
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
  agora?: Date;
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

  // Filtra agendamentos ativos do profissional (ou todos sem profissional quando null)
  const ocupados = (params.agendamentos ?? []).filter((ag) => {
    if (ag.status === 'cancelado') return false;
    if (params.profissionalId !== undefined) {
      const agProf = ag.profissional_id ?? null;
      const reqProf = params.profissionalId ?? null;
      if (agProf !== reqProf) return false;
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

    if (ocupados.some((ag) => temConflito(intervaloCandidato, ag))) {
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
