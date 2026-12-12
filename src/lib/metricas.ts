import type { Cliente } from '../types/cliente';

export const MAX_NOME_LEN = 120;
export const MAX_SITE_LEN = 255;
export const MAX_ENDERECO_LEN = 255;
export const MAX_CIDADE_LEN = 120;
export const MAX_BUSCA_LEN = 120;
export const MAX_VALOR_MENSAL = 1_000_000;

export function registrarErroSeguro(contexto: string, erro: unknown): void {
  if (import.meta.env?.DEV) {
    console.error(`[Visão Web - ${contexto}]`, erro);
  }
}

export function obterMensagemErroSegura(
  erro: unknown,
  mensagemGenerica: string,
): string {
  registrarErroSeguro('erro_operacao', erro);
  return mensagemGenerica;
}

export function formatarReais(valor: number): string {
  const numero = Number(valor);
  const seguro = Number.isFinite(numero) && numero >= 0 ? numero : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(seguro);
}

export function extrairDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

export function aplicarMascaraWhatsApp(valor: string): string {
  const digitos = extrairDigitos(valor).slice(0, 11);
  if (digitos.length === 0) return '';
  if (digitos.length <= 2) return `(${digitos}`;
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7, 11)}`;
}

export function validarWhatsApp(whatsapp: string): boolean {
  const digitos = extrairDigitos(whatsapp);
  return digitos.length === 10 || digitos.length === 11;
}

export function linkWhatsApp(whatsapp: string): string | null {
  if (!validarWhatsApp(whatsapp)) return null;
  const digitos = extrairDigitos(whatsapp);
  const comDdi = digitos.startsWith('55') && digitos.length >= 12 ? digitos : `55${digitos}`;
  return `https://wa.me/${comDdi}`;
}

export function normalizarSiteUrl(rawUrl: string): string {
  const limpo = rawUrl.trim().replace(/\s+/g, '').toLowerCase();
  if (!limpo) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(limpo) && !/^https?:\/\//i.test(limpo)) {
    // Esquema não-HTTP(S) (ex.: javascript:, data:, file:, vbscript:) é rejeitado intacto para falhar na validação
    return limpo;
  }
  const comProtocolo = /^https?:\/\//i.test(limpo) ? limpo : `https://${limpo}`;
  return comProtocolo.replace(/\/+$/, '').slice(0, MAX_SITE_LEN);
}

export function normalizarDominio(rawUrl: string): string {
  return rawUrl
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '')
    .slice(0, MAX_SITE_LEN);
}

export function validarSiteUrl(rawUrl: string): boolean {
  const limpo = rawUrl.trim();
  if (!limpo || limpo.length > MAX_SITE_LEN || /\s/.test(limpo)) return false;
  if (/^(javascript|data|vbscript|file):/i.test(limpo)) return false;

  const normalizado = normalizarSiteUrl(limpo);
  if (normalizado.length > MAX_SITE_LEN) return false;

  try {
    const parsed = new URL(normalizado);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function urlSeguraParaLink(rawUrl: string): string | null {
  if (!validarSiteUrl(rawUrl)) return null;
  return normalizarSiteUrl(rawUrl);
}

export function aplicarMascaraMoedaInput(raw: string): string {
  const limpo = raw.replace(/[^\d,]/g, '');
  const partes = limpo.split(',');
  if (partes.length === 1) {
    return partes[0].slice(0, 7);
  }
  return `${partes[0].slice(0, 7)},${partes.slice(1).join('').slice(0, 2)}`;
}

export function parseMoedaInput(raw: string): number {
  const normalizado = raw.replace(/R\$\s?/gi, '').replace(/\./g, '').replace(',', '.').trim();
  if (!normalizado) return 0;
  const num = Number(normalizado);
  if (!Number.isFinite(num) || num < 0) return 0;
  const arredondado = Math.round(num * 100) / 100;
  return arredondado;
}

export function validarValorMensal(valor: number): boolean {
  if (!Number.isFinite(valor) || valor < 0 || valor > MAX_VALOR_MENSAL) return false;
  const arredondado = Math.round(valor * 100) / 100;
  return Math.abs(valor - arredondado) < 1e-9;
}

export function formatarValorParaInput(valor: number): string {
  const num = Number(valor);
  if (!Number.isFinite(num) || num <= 0) return '';
  return num.toFixed(2).replace('.', ',');
}

export function formatarDataBR(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatarDataHoraBR(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function mesAtualISO(now: Date = new Date()): string {
  const ano = now.getFullYear();
  const mes = String(now.getMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}-01`;
}

// =============================================================================
// FUNÇÕES PURAS DE MÉTRICAS (FONTE ÚNICA DE VERDADE)
// =============================================================================

export function receitaMensalAtiva(clientes: Cliente[]): number {
  return clientes
    .filter((c) => c.status === 'ativo')
    .reduce((soma, c) => {
      const val = Number(c.valor_mensal);
      return soma + (Number.isFinite(val) && val >= 0 ? val : 0);
    }, 0);
}

export function receitaSuspensa(clientes: Cliente[]): number {
  return clientes
    .filter((c) => c.status === 'suspenso')
    .reduce((soma, c) => {
      const val = Number(c.valor_mensal);
      return soma + (Number.isFinite(val) && val >= 0 ? val : 0);
    }, 0);
}

export function totalClientes(clientes: Cliente[]): number {
  return clientes.length;
}

export function clientesAtivos(clientes: Cliente[]): number {
  return clientes.filter((c) => c.status === 'ativo').length;
}

export function clientesSuspensos(clientes: Cliente[]): number {
  return clientes.filter((c) => c.status === 'suspenso').length;
}

export function ticketMedio(clientes: Cliente[]): number {
  const ativos = clientesAtivos(clientes);
  if (ativos === 0) return 0;
  return receitaMensalAtiva(clientes) / ativos;
}

export function novosNoMes(clientes: Cliente[], now: Date = new Date()): number {
  const ano = now.getFullYear();
  const mes = now.getMonth();
  return clientes.filter((c) => {
    const d = new Date(c.created_at);
    return !Number.isNaN(d.getTime()) && d.getFullYear() === ano && d.getMonth() === mes;
  }).length;
}

export interface PontoCrescimentoMensal {
  chave: string;
  mesLabel: string;
  mesCompleto: string;
  novos: number;
  totalAcumulado: number;
  receita: number;
}

export function crescimentoMensal(
  clientes: Cliente[],
  quantidadeMeses = 12,
  now: Date = new Date(),
): PontoCrescimentoMensal[] {
  const curtoFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
  const longoFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' });
  const resultado: PontoCrescimentoMensal[] = [];

  for (let offset = quantidadeMeses - 1; offset >= 0; offset--) {
    const ref = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const fimMes = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
    const ano = ref.getFullYear();
    const mes = ref.getMonth();

    const chave = `${ano}-${String(mes + 1).padStart(2, '0')}`;
    const rawShort = curtoFmt.format(ref).replace('.', '');
    const mesLabel = rawShort.charAt(0).toUpperCase() + rawShort.slice(1);
    const rawLong = longoFmt.format(ref).replace('.', '');
    const mesCompleto = rawLong.charAt(0).toUpperCase() + rawLong.slice(1);

    const novos = clientes.filter((c) => {
      const d = new Date(c.created_at);
      return !Number.isNaN(d.getTime()) && d.getFullYear() === ano && d.getMonth() === mes;
    }).length;

    const ateFimMes = clientes.filter((c) => {
      const d = new Date(c.created_at);
      return !Number.isNaN(d.getTime()) && d.getTime() <= fimMes.getTime();
    });

    const receita = ateFimMes
      .filter((c) => c.status === 'ativo')
      .reduce((soma, c) => {
        const val = Number(c.valor_mensal);
        return soma + (Number.isFinite(val) && val >= 0 ? val : 0);
      }, 0);

    resultado.push({
      chave,
      mesLabel,
      mesCompleto,
      novos,
      totalAcumulado: ateFimMes.length,
      receita,
    });
  }

  return resultado;
}

export interface MetricasResumo {
  receitaAtiva: number;
  receitaSuspensa: number;
  totalClientes: number;
  clientesAtivos: number;
  clientesSuspensos: number;
  ticketMedio: number;
  novosNoMes: number;
  crescimento12Meses: PontoCrescimentoMensal[];
}

export function calcularMetricas(clientes: Cliente[], now: Date = new Date()): MetricasResumo {
  return {
    receitaAtiva: receitaMensalAtiva(clientes),
    receitaSuspensa: receitaSuspensa(clientes),
    totalClientes: totalClientes(clientes),
    clientesAtivos: clientesAtivos(clientes),
    clientesSuspensos: clientesSuspensos(clientes),
    ticketMedio: ticketMedio(clientes),
    novosNoMes: novosNoMes(clientes, now),
    crescimento12Meses: crescimentoMensal(clientes, 12, now),
  };
}

/**
 * Sanitiza célula CSV contra CSV / Formula Injection:
 * Se iniciar com =, +, -, @, tab (\t), retorno de carro (\r) ou quebra de linha (\n)
 * (inclusive após espaços), prefixa com apóstrofo (').
 * Todas as células são envolvidas por aspas duplas com aspas internas duplicadas.
 */
export function sanitizarCelulaCsv(valor: string): string {
  const texto = String(valor ?? '');
  const perigoso = /^[=+\-@\t\r\n]/.test(texto) || /^\s+[=+\-@]/.test(texto);
  const protegido = perigoso ? `'${texto}` : texto;
  return `"${protegido.replace(/"/g, '""')}"`;
}

export function gerarCsvClientes(clientes: Cliente[]): string {
  const cabecalho = ['nome', 'site', 'whatsapp', 'endereco', 'cidade', 'uf', 'valor', 'status', 'data'].map(
    (col) => sanitizarCelulaCsv(col),
  );

  const linhas = clientes.map((c) => [
    sanitizarCelulaCsv(c.nome),
    sanitizarCelulaCsv(c.site_url),
    sanitizarCelulaCsv(c.whatsapp),
    sanitizarCelulaCsv(c.endereco || ''),
    sanitizarCelulaCsv(c.cidade || ''),
    sanitizarCelulaCsv(c.uf || ''),
    sanitizarCelulaCsv(Number(c.valor_mensal || 0).toFixed(2)),
    sanitizarCelulaCsv(c.status),
    sanitizarCelulaCsv(formatarDataBR(c.created_at)),
  ]);

  return [cabecalho.join(','), ...linhas.map((l) => l.join(','))].join('\n');
}
