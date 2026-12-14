import { formatarDataIsoSP, obterPartesSaoPaulo, somarDiasIso } from './agenda';
import type { AgendamentoStatus } from '../sites/types';

export interface DonoAgendamentoFinanceiro {
  inicio: string;
  status: AgendamentoStatus;
  preco_total: number;
  valor_servico?: number | null;
}

export interface DonoFinanceiroPeriodo {
  recebido: number;
  previsto: number;
  concluidos: number;
  confirmados: number;
  ticket_medio: number;
}

export interface DonoFinanceiro {
  hoje: DonoFinanceiroPeriodo;
  semana: DonoFinanceiroPeriodo;
  mes: DonoFinanceiroPeriodo;
}

const PERIODO_ZERADO: DonoFinanceiroPeriodo = {
  recebido: 0,
  previsto: 0,
  concluidos: 0,
  confirmados: 0,
  ticket_medio: 0,
};

export const SENHA_DONO_MIN = 10;

export function validarSenhaDono(senha: string): string | null {
  if (senha.length < SENHA_DONO_MIN) {
    return `A senha precisa ter pelo menos ${SENHA_DONO_MIN} caracteres.`;
  }
  if (new TextEncoder().encode(senha).length > 72) {
    return 'A senha está longa demais. Use no máximo 72 caracteres simples.';
  }
  return null;
}

export function sessaoDonoValida(
  token: string | null | undefined,
  expiraEm: string | null | undefined,
  agora: Date = new Date(),
): boolean {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return false;
  if (!expiraEm) return false;
  const expira = new Date(expiraEm).getTime();
  return Number.isFinite(expira) && expira > agora.getTime();
}

export function linkPainelDono(origin: string, slug: string): string {
  return `${origin.replace(/\/+$/, '')}/dono/${encodeURIComponent(slug)}`;
}

export function linkSitePublico(origin: string, slug: string): string {
  return `${origin.replace(/\/+$/, '')}/s/${encodeURIComponent(slug)}`;
}

export function linkWhatsAppCliente(telefone: string, mensagem?: string): string | null {
  const digitos = String(telefone ?? '').replace(/\D/g, '');
  let comDdi: string;
  if (digitos.length === 10 || digitos.length === 11) {
    comDdi = `55${digitos}`;
  } else if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
    comDdi = digitos;
  } else {
    return null;
  }
  const query = mensagem?.trim() ? `?text=${encodeURIComponent(mensagem.trim())}` : '';
  return `https://wa.me/${comDdi}${query}`;
}

function arredondar2(valor: number): number {
  return Math.round((Number.isFinite(valor) ? valor : 0) * 100) / 100;
}

/**
 * Financeiro do dono a partir dos agendamentos reais (America/Sao_Paulo).
 * Recebido = concluídos; previsto = confirmados. Usado como conferência
 * local; em produção os mesmos números vêm agregados da RPC.
 */
export function calcularFinanceiroDono(
  agendamentos: DonoAgendamentoFinanceiro[],
  agora: Date = new Date(),
): DonoFinanceiro {
  const partes = obterPartesSaoPaulo(agora);
  const hoje = partes.dataIso;
  const amanha = somarDiasIso(hoje, 1);
  const diasDesdeSegunda = (partes.diaSemanaIndex + 6) % 7;
  const inicioSemana = somarDiasIso(hoje, -diasDesdeSegunda);
  const fimSemana = somarDiasIso(inicioSemana, 7);
  const inicioMes = `${hoje.slice(0, 8)}01`;
  const [ano, mes] = hoje.split('-').map(Number);
  const fimMes =
    mes === 12
      ? `${ano + 1}-01-01`
      : `${ano}-${String(mes + 1).padStart(2, '0')}-01`;

  const periodos: Record<keyof DonoFinanceiro, [string, string]> = {
    hoje: [hoje, amanha],
    semana: [inicioSemana, fimSemana],
    mes: [inicioMes, fimMes],
  };

  const resultado: DonoFinanceiro = {
    hoje: { ...PERIODO_ZERADO },
    semana: { ...PERIODO_ZERADO },
    mes: { ...PERIODO_ZERADO },
  };

  for (const ag of agendamentos) {
    let dataIso: string;
    try {
      dataIso = formatarDataIsoSP(ag.inicio);
    } catch {
      continue;
    }
    for (const chave of Object.keys(periodos) as Array<keyof DonoFinanceiro>) {
      const [inicio, fim] = periodos[chave];
      if (dataIso < inicio || dataIso >= fim) continue;
      if (ag.status === 'concluido') {
        resultado[chave].recebido += Number(ag.valor_servico ?? ag.preco_total) || 0;
        resultado[chave].concluidos += 1;
      } else if (ag.status === 'confirmado') {
        resultado[chave].previsto += Number(ag.preco_total) || 0;
        resultado[chave].confirmados += 1;
      }
    }
  }

  for (const chave of Object.keys(resultado) as Array<keyof DonoFinanceiro>) {
    const periodo = resultado[chave];
    periodo.recebido = arredondar2(periodo.recebido);
    periodo.previsto = arredondar2(periodo.previsto);
    periodo.ticket_medio =
      periodo.concluidos > 0 ? arredondar2(periodo.recebido / periodo.concluidos) : 0;
  }

  return resultado;
}

export function agruparPorDia<T extends { inicio: string }>(
  itens: T[],
): Array<{ dataIso: string; itens: T[] }> {
  const mapa = new Map<string, T[]>();
  for (const item of itens) {
    let dataIso: string;
    try {
      dataIso = formatarDataIsoSP(item.inicio);
    } catch {
      continue;
    }
    const lista = mapa.get(dataIso) ?? [];
    lista.push(item);
    mapa.set(dataIso, lista);
  }
  return Array.from(mapa.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dataIso, lista]) => ({
      dataIso,
      itens: lista.sort(
        (a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime(),
      ),
    }));
}

/**
 * Gera uma senha forte e legível para o painel do dono (16 caracteres em
 * 4 grupos, sem caracteres ambíguos como 0/O e 1/l/I), usando
 * crypto.getRandomValues com rejeição para não enviesar a escolha.
 * O texto puro só existe em memória na tela que gerou — nunca persistir.
 */
export function gerarSenhaForteDono(): string {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const tamanho = 16;
  const limite = Math.floor(256 / alfabeto.length) * alfabeto.length;
  const chars: string[] = [];
  while (chars.length < tamanho) {
    const bytes = new Uint8Array(tamanho * 2);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= limite) continue;
      chars.push(alfabeto[byte % alfabeto.length]);
      if (chars.length === tamanho) break;
    }
  }
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join('')).join('-');
}
