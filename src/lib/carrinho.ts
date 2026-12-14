import { z } from 'zod';
import type {
  CarrinhoItemArmazenado,
  SiteAdicionalItem,
  SiteGrupoEscolhaOpcao,
  SiteServicoItem,
} from '../sites/types';
import {
  OBSERVACAO_ITEM_MAX,
  limiteQuantidadeAdicional,
  maximoEscolhasGrupo,
  minimoEscolhasGrupo,
  precoEfetivoItem,
  precoUnitarioMontado,
} from './cardapio';

export const CARRINHO_PREFIX = 'visaoweb:carrinho:';

const CarrinhoSchema = z
  .array(
    z.object({
      id: z.string().trim().min(1).max(60),
      quantidade: z.coerce.number().int().min(1).max(99),
      // Legado (liga/desliga): convertido para adicionaisQtd na leitura.
      adicionais: z
        .array(z.string().trim().min(1).max(60))
        .max(12)
        .optional()
        .default([]),
      adicionaisQtd: z
        .record(
          z.string().trim().min(1).max(60),
          z.coerce.number().int().min(1).max(20),
        )
        .optional()
        .default({}),
      escolhas: z
        .record(
          z.string().trim().min(1).max(60),
          z.array(z.string().trim().min(1).max(60)).max(12),
        )
        .optional()
        .default({}),
      observacao: z.string().trim().max(OBSERVACAO_ITEM_MAX).optional().default(''),
    }),
  )
  .max(40);

/** Normaliza uma linha armazenada (legado ou nova) para o formato atual. */
export function normalizarLinhaCarrinho(
  entry: CarrinhoItemArmazenado,
): CarrinhoItemArmazenado {
  const adicionaisQtd: Record<string, number> = {};
  for (const [id, qtd] of Object.entries(entry.adicionaisQtd ?? {})) {
    const limpa = Math.max(0, Math.min(20, Math.trunc(Number(qtd) || 0)));
    if (id.trim() && limpa > 0) adicionaisQtd[id.trim()] = limpa;
  }
  for (const id of entry.adicionais ?? []) {
    if (id.trim() && adicionaisQtd[id.trim()] === undefined) {
      adicionaisQtd[id.trim()] = 1;
    }
  }
  const escolhas: Record<string, string[]> = {};
  for (const [grupoId, opcoes] of Object.entries(entry.escolhas ?? {})) {
    const limpas = [...new Set((opcoes ?? []).map((o) => o.trim()).filter(Boolean))].sort();
    if (grupoId.trim() && limpas.length > 0) escolhas[grupoId.trim()] = limpas;
  }
  const observacao = String(entry.observacao ?? '')
    .trim()
    .slice(0, OBSERVACAO_ITEM_MAX);
  return {
    id: entry.id,
    quantidade: Math.max(1, Math.min(99, Math.trunc(Number(entry.quantidade) || 1))),
    ...(Object.keys(adicionaisQtd).length > 0 ? { adicionaisQtd } : {}),
    ...(Object.keys(escolhas).length > 0 ? { escolhas } : {}),
    ...(observacao ? { observacao } : {}),
  };
}

/** Identidade de uma linha: item + adicionais(qtd) + escolhas + observação. */
export function chaveLinhaCarrinho(
  id: string,
  adicionais: string[] | Record<string, number> = [],
  escolhas: Record<string, string[]> = {},
  observacao = '',
): string {
  const qtd: Record<string, number> = Array.isArray(adicionais)
    ? Object.fromEntries([...new Set(adicionais)].map((a) => [a, 1]))
    : adicionais;
  const parteAdicionais = Object.entries(qtd)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([adicId, n]) => `${adicId}x${n}`)
    .join('+');
  const parteEscolhas = Object.entries(escolhas)
    .filter(([, opcoes]) => opcoes.length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([grupoId, opcoes]) => `${grupoId}=${[...opcoes].sort().join(',')}`)
    .join(';');
  const obs = observacao.trim().toLowerCase();
  const extras = [parteAdicionais, parteEscolhas, obs ? `obs:${obs}` : '']
    .filter(Boolean)
    .join('|');
  return extras ? `${id}::${extras}` : id;
}

function chaveDaLinha(entry: CarrinhoItemArmazenado): string {
  const linha = normalizarLinhaCarrinho(entry);
  return chaveLinhaCarrinho(
    linha.id,
    linha.adicionaisQtd ?? {},
    linha.escolhas ?? {},
    linha.observacao ?? '',
  );
}

export function chaveCarrinhoSite(siteId: string): string {
  const limpo = String(siteId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return `${CARRINHO_PREFIX}${limpo || 'padrao'}`;
}

export function lerCarrinhoSite(siteId: string): CarrinhoItemArmazenado[] {
  try {
    if (typeof sessionStorage === 'undefined') return [];
    const bruto = sessionStorage.getItem(chaveCarrinhoSite(siteId));
    if (!bruto) return [];
    const parsed: unknown = JSON.parse(bruto);
    const res = CarrinhoSchema.safeParse(parsed);
    if (!res.success) return [];

    // Consolida duplicatas (mesma montagem) respeitando limite 1..99
    const mapa = new Map<string, CarrinhoItemArmazenado>();
    for (const item of res.data) {
      const linha = normalizarLinhaCarrinho(item);
      const chave = chaveDaLinha(linha);
      const atual = mapa.get(chave);
      if (atual) {
        atual.quantidade = Math.min(99, atual.quantidade + linha.quantidade);
      } else {
        mapa.set(chave, linha);
      }
    }
    return Array.from(mapa.values());
  } catch {
    return [];
  }
}

export function salvarCarrinhoSite(siteId: string, itens: CarrinhoItemArmazenado[]): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    const limpos = CarrinhoSchema.safeParse(itens.map(normalizarLinhaCarrinho));
    if (!limpos.success) return;
    if (limpos.data.length === 0) {
      sessionStorage.removeItem(chaveCarrinhoSite(siteId));
      return;
    }
    sessionStorage.setItem(chaveCarrinhoSite(siteId), JSON.stringify(limpos.data));
  } catch {
    // Ignora falha de cota no sessionStorage
  }
}

export function limparCarrinhoSite(siteId: string): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.removeItem(chaveCarrinhoSite(siteId));
  } catch {
    // Ignora erro
  }
}

export interface AdicionalCarrinhoCalculado extends SiteAdicionalItem {
  quantidade: number;
}

export interface EscolhaCarrinhoCalculada {
  grupoId: string;
  grupoTitulo: string;
  opcoes: SiteGrupoEscolhaOpcao[];
}

export interface ItemCarrinhoCalculado {
  chave: string;
  servico: SiteServicoItem;
  adicionais: AdicionalCarrinhoCalculado[];
  escolhas: EscolhaCarrinhoCalculada[];
  observacao: string;
  quantidade: number;
  precoUnitario: number;
  /** Economia da promoção nesta linha (preço cheio - promocional) x qtd. */
  desconto: number;
  subtotal: number;
}

export interface ResumoCarrinhoCalculado {
  itens: ItemCarrinhoCalculado[];
  quantidadeTotal: number;
  subtotal: number;
  /** Total economizado com preços promocionais. */
  descontoTotal: number;
  taxaEntrega: number;
  total: number;
  pedidoMinimo: number;
  /** True quando é entrega e o subtotal ainda não atingiu o pedido mínimo. */
  abaixoDoMinimo: boolean;
  faltaParaMinimo: number;
}

function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * Recalcula preços, desconto, subtotal e total ESTRITAMENTE a partir da
 * configuração do site. Item esgotado/inexistente, adicional ou escolha
 * fora do config e linha sem escolha obrigatória são ignorados.
 */
export function calcularTotaisCarrinho(
  itensArmazenados: CarrinhoItemArmazenado[],
  catalogo: SiteServicoItem[],
  taxaEntregaConfig: number,
  tipoPedido: 'entrega' | 'retirada' | 'mesa' = 'entrega',
  opcoes?: { pedidoMinimo?: number },
): ResumoCarrinhoCalculado {
  const porId = new Map<string, SiteServicoItem>();
  for (const srv of catalogo) {
    if (!srv.esgotado && precoEfetivoItem(srv) !== null) {
      porId.set(srv.id, srv);
    }
  }

  const itens: ItemCarrinhoCalculado[] = [];
  let subtotal = 0;
  let descontoTotal = 0;
  let quantidadeTotal = 0;

  for (const entryBruta of itensArmazenados) {
    const entry = normalizarLinhaCarrinho(entryBruta);
    const srv = porId.get(entry.id);
    if (!srv) continue;
    const qtd = entry.quantidade;

    // Escolhas só valem se existirem no config; grupo obrigatório sem
    // escolha suficiente invalida a linha (não vende item incompleto).
    const escolhas: EscolhaCarrinhoCalculada[] = [];
    let linhaValida = true;
    for (const grupo of srv.gruposEscolha ?? []) {
      const pedidas = entry.escolhas?.[grupo.id] ?? [];
      const validas = grupo.opcoes
        .filter((o) => pedidas.includes(o.id))
        .slice(0, maximoEscolhasGrupo(grupo));
      if (validas.length < minimoEscolhasGrupo(grupo)) {
        linhaValida = false;
        break;
      }
      if (validas.length > 0) {
        escolhas.push({ grupoId: grupo.id, grupoTitulo: grupo.titulo, opcoes: validas });
      }
    }
    if (!linhaValida) continue;

    // Adicionais com quantidade, limitados pelo config (anti-adulteração).
    const adicionais: AdicionalCarrinhoCalculado[] = [];
    let restanteLimite =
      typeof srv.adicionaisLimite === 'number' && Number.isFinite(srv.adicionaisLimite)
        ? Math.max(0, Math.trunc(srv.adicionaisLimite))
        : Number.POSITIVE_INFINITY;
    for (const adicional of srv.adicionais ?? []) {
      const pedida = entry.adicionaisQtd?.[adicional.id] ?? 0;
      const qtdAdicional = Math.min(
        pedida,
        limiteQuantidadeAdicional(adicional),
        restanteLimite,
      );
      if (qtdAdicional > 0) {
        adicionais.push({ ...adicional, quantidade: qtdAdicional });
        restanteLimite -= qtdAdicional;
      }
    }

    const montagem = {
      adicionaisQtd: Object.fromEntries(adicionais.map((a) => [a.id, a.quantidade])),
      escolhas: Object.fromEntries(
        escolhas.map((e) => [e.grupoId, e.opcoes.map((o) => o.id)]),
      ),
      observacao: entry.observacao ?? '',
    };
    const unitario = precoUnitarioMontado(srv, montagem);
    const subItem = arredondar(unitario * qtd);
    const precoCheio = typeof srv.preco === 'number' ? srv.preco : unitario;
    const efetivo = precoEfetivoItem(srv) ?? precoCheio;
    const desconto = arredondar(Math.max(0, precoCheio - efetivo) * qtd);

    itens.push({
      chave: chaveLinhaCarrinho(srv.id, montagem.adicionaisQtd, montagem.escolhas, montagem.observacao),
      servico: srv,
      adicionais,
      escolhas,
      observacao: montagem.observacao,
      quantidade: qtd,
      precoUnitario: unitario,
      desconto,
      subtotal: subItem,
    });
    subtotal += subItem;
    descontoTotal += desconto;
    quantidadeTotal += qtd;
  }

  subtotal = arredondar(subtotal);
  descontoTotal = arredondar(descontoTotal);
  const taxaBase =
    typeof taxaEntregaConfig === 'number' && Number.isFinite(taxaEntregaConfig) && taxaEntregaConfig >= 0
      ? arredondar(taxaEntregaConfig)
      : 0;
  const taxaEntrega = tipoPedido === 'entrega' && itens.length > 0 ? taxaBase : 0;
  const total = arredondar(subtotal + taxaEntrega);

  const pedidoMinimo =
    typeof opcoes?.pedidoMinimo === 'number' &&
    Number.isFinite(opcoes.pedidoMinimo) &&
    opcoes.pedidoMinimo > 0
      ? arredondar(opcoes.pedidoMinimo)
      : 0;
  const abaixoDoMinimo =
    tipoPedido === 'entrega' && pedidoMinimo > 0 && itens.length > 0 && subtotal < pedidoMinimo;

  return {
    itens,
    quantidadeTotal,
    subtotal,
    descontoTotal,
    taxaEntrega,
    total,
    pedidoMinimo,
    abaixoDoMinimo,
    faltaParaMinimo: abaixoDoMinimo ? arredondar(pedidoMinimo - subtotal) : 0,
  };
}

/**
 * Data (e hora opcional) desejada para entrega/retirada — usada por
 * confeitaria (data da festa) e floricultura (data/horário da entrega).
 * O campo é opcional para não travar a venda; quando preenchido, não
 * aceita data/hora passada (fuso America/Sao_Paulo, como o statusLoja).
 */
export interface ValidacaoDataEntrega {
  valido: boolean;
  erro: string | null;
}

function partesAgoraSaoPaulo(agora: Date): { data: string; hora: string } {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(agora);
  const get = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return {
    data: `${get('year')}-${get('month')}-${get('day')}`,
    hora: `${get('hour')}:${get('minute')}`,
  };
}

/** Hoje (yyyy-mm-dd) em America/Sao_Paulo — para o atributo min do input. */
export function dataMinimaEntregaPedido(agora: Date = new Date()): string {
  return partesAgoraSaoPaulo(agora).data;
}

function dataCalendarioValida(data: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!m) return false;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(ano, mes - 1, dia));
  return dt.getUTCFullYear() === ano && dt.getUTCMonth() === mes - 1 && dt.getUTCDate() === dia;
}

function horaValida(hora: string): boolean {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora);
  if (!m) return false;
  return Number(m[1]) <= 23 && Number(m[2]) <= 59;
}

function normalizarHora(hora: string): string {
  const [h, min] = hora.split(':');
  return `${h.padStart(2, '0')}:${min}`;
}

/** "20/12/2026" ou "20/12/2026 às 15:00"; null quando a data é inválida. */
export function formatarDataEntregaPedido(
  dataEntrega?: string,
  horaEntrega?: string,
): string | null {
  const data = String(dataEntrega ?? '').trim();
  if (!dataCalendarioValida(data)) return null;
  const [ano, mes, dia] = data.split('-');
  const base = `${dia}/${mes}/${ano}`;
  const hora = String(horaEntrega ?? '').trim();
  return hora && horaValida(hora) ? `${base} às ${normalizarHora(hora)}` : base;
}

export function validarDataEntregaPedido(
  dataEntrega?: string,
  horaEntrega?: string,
  agora: Date = new Date(),
): ValidacaoDataEntrega {
  const data = String(dataEntrega ?? '').trim();
  const hora = String(horaEntrega ?? '').trim();
  if (!data && !hora) return { valido: true, erro: null };
  if (!data) {
    return { valido: false, erro: 'Informe a data junto com o horário desejado.' };
  }
  if (!dataCalendarioValida(data)) {
    return { valido: false, erro: 'Informe uma data válida.' };
  }
  if (hora && !horaValida(hora)) {
    return { valido: false, erro: 'Informe um horário válido.' };
  }
  const hoje = partesAgoraSaoPaulo(agora);
  if (data < hoje.data) {
    return {
      valido: false,
      erro: 'A data escolhida já passou. Escolha uma data a partir de hoje.',
    };
  }
  if (data === hoje.data && hora && normalizarHora(hora) < hoje.hora) {
    return {
      valido: false,
      erro: 'O horário escolhido para hoje já passou. Escolha um horário mais tarde.',
    };
  }
  return { valido: true, erro: null };
}

function formatarMoedaTexto(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
    .format(valor)
    .replace(/\u00a0/g, ' ');
}

export function montarMensagemPedidoWhatsapp(params: {
  nomeRestaurante: string;
  resumo: ResumoCarrinhoCalculado;
  nomeCliente: string;
  tipo: 'entrega' | 'retirada' | 'mesa';
  endereco: string;
  formaPagamento: string;
  observacao?: string;
  /** Data desejada (yyyy-mm-dd) — confeitaria/floricultura; omitida se inválida. */
  dataEntrega?: string;
  /** Hora desejada (HH:MM), opcional junto da data. */
  horaEntrega?: string;
  /** Rótulo da linha da data na mensagem. Padrão: "Data de entrega/retirada". */
  rotuloDataEntrega?: string;
}): string {
  const linhasItens = params.resumo.itens.flatMap((it) => [
    `• ${it.quantidade}x ${it.servico.nome} — ${formatarMoedaTexto(it.subtotal)}`,
    ...it.escolhas.flatMap((escolha) =>
      escolha.opcoes.map((opcao) =>
        opcao.precoExtra && opcao.precoExtra > 0
          ? `   - ${escolha.grupoTitulo}: ${opcao.nome} (+ ${formatarMoedaTexto(opcao.precoExtra)})`
          : `   - ${escolha.grupoTitulo}: ${opcao.nome}`,
      ),
    ),
    ...it.adicionais.map((a) =>
      a.quantidade > 1
        ? `   + ${a.quantidade}x ${a.nome} (${formatarMoedaTexto(a.preco)} cada)`
        : `   + ${a.nome} (${formatarMoedaTexto(a.preco)} cada)`,
    ),
    ...(it.observacao ? [`   Obs.: ${it.observacao}`] : []),
  ]);

  const tipoTexto =
    params.tipo === 'entrega'
      ? `Entrega (${params.endereco.trim()})`
      : params.tipo === 'retirada'
        ? 'Retirada no balcão'
        : 'Consumo no local (Mesa)';

  const dataFormatada = formatarDataEntregaPedido(params.dataEntrega, params.horaEntrega);
  const partes = [
    `Novo pedido — ${params.nomeRestaurante}`,
    `Cliente: ${params.nomeCliente.trim()}`,
    `Modalidade: ${tipoTexto}`,
    ...(dataFormatada
      ? [`${params.rotuloDataEntrega?.trim() || 'Data de entrega/retirada'}: ${dataFormatada}`]
      : []),
    `Pagamento: ${params.formaPagamento.trim() || 'A combinar'}`,
    '',
    'Itens:',
    ...linhasItens,
    '',
    `Subtotal: ${formatarMoedaTexto(params.resumo.subtotal)}`,
  ];

  if (params.resumo.descontoTotal > 0) {
    partes.push(
      `Você economizou: ${formatarMoedaTexto(params.resumo.descontoTotal)} (promoção já aplicada)`,
    );
  }

  if (params.tipo === 'entrega') {
    partes.push(`Taxa de entrega: ${formatarMoedaTexto(params.resumo.taxaEntrega)}`);
  }

  partes.push(`Total: ${formatarMoedaTexto(params.resumo.total)}`);

  if (params.observacao?.trim()) {
    partes.push(`Obs.: ${params.observacao.trim()}`);
  }

  return partes.join('\n');
}
