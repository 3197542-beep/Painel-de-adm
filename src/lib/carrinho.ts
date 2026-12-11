import { z } from 'zod';
import type { CarrinhoItemArmazenado, SiteServicoItem } from '../sites/types';

export const CARRINHO_PREFIX = 'visaoweb:carrinho:';

const CarrinhoSchema = z
  .array(
    z.object({
      id: z.string().trim().min(1).max(60),
      quantidade: z.coerce.number().int().min(1).max(99),
    }),
  )
  .max(40);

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

    // Consolida duplicatas respeitando limite 1..99
    const mapa = new Map<string, number>();
    for (const item of res.data) {
      const atual = mapa.get(item.id) ?? 0;
      mapa.set(item.id, Math.min(99, atual + item.quantidade));
    }
    return Array.from(mapa.entries()).map(([id, quantidade]) => ({ id, quantidade }));
  } catch {
    return [];
  }
}

export function salvarCarrinhoSite(siteId: string, itens: CarrinhoItemArmazenado[]): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    const limpos = CarrinhoSchema.safeParse(itens);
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

export interface ItemCarrinhoCalculado {
  servico: SiteServicoItem;
  quantidade: number;
  precoUnitario: number;
  subtotal: number;
}

export interface ResumoCarrinhoCalculado {
  itens: ItemCarrinhoCalculado[];
  quantidadeTotal: number;
  subtotal: number;
  taxaEntrega: number;
  total: number;
}

/**
 * Recalcula todos os preços, subtotal e total ESTRITAMENTE a partir da configuração do site.
 * Qualquer valor adulterado fora da configuração (ou item esgotado/inexistente) é ignorado.
 */
export function calcularTotaisCarrinho(
  itensArmazenados: CarrinhoItemArmazenado[],
  catalogo: SiteServicoItem[],
  taxaEntregaConfig: number,
  tipoPedido: 'entrega' | 'retirada' | 'mesa' = 'entrega',
): ResumoCarrinhoCalculado {
  const porId = new Map<string, SiteServicoItem>();
  for (const srv of catalogo) {
    if (!srv.esgotado && typeof srv.preco === 'number' && Number.isFinite(srv.preco) && srv.preco >= 0) {
      porId.set(srv.id, srv);
    }
  }

  const itens: ItemCarrinhoCalculado[] = [];
  let subtotal = 0;
  let quantidadeTotal = 0;

  for (const entry of itensArmazenados) {
    const srv = porId.get(entry.id);
    if (!srv || srv.preco === null) continue;
    const qtd = Math.max(1, Math.min(99, Math.trunc(Number(entry.quantidade) || 1)));
    const unitario = Math.round(srv.preco * 100) / 100;
    const subItem = Math.round(unitario * qtd * 100) / 100;
    itens.push({
      servico: srv,
      quantidade: qtd,
      precoUnitario: unitario,
      subtotal: subItem,
    });
    subtotal += subItem;
    quantidadeTotal += qtd;
  }

  subtotal = Math.round(subtotal * 100) / 100;
  const taxaBase =
    typeof taxaEntregaConfig === 'number' && Number.isFinite(taxaEntregaConfig) && taxaEntregaConfig >= 0
      ? Math.round(taxaEntregaConfig * 100) / 100
      : 0;
  const taxaEntrega = tipoPedido === 'entrega' && itens.length > 0 ? taxaBase : 0;
  const total = Math.round((subtotal + taxaEntrega) * 100) / 100;

  return {
    itens,
    quantidadeTotal,
    subtotal,
    taxaEntrega,
    total,
  };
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
}): string {
  const linhasItens = params.resumo.itens.map(
    (it) =>
      `• ${it.quantidade}x ${it.servico.nome} — ${formatarMoedaTexto(it.subtotal)}`,
  );

  const tipoTexto =
    params.tipo === 'entrega'
      ? `Entrega (${params.endereco.trim()})`
      : params.tipo === 'retirada'
        ? 'Retirada no balcão'
        : 'Consumo no local (Mesa)';

  const partes = [
    `Novo pedido — ${params.nomeRestaurante}`,
    `Cliente: ${params.nomeCliente.trim()}`,
    `Modalidade: ${tipoTexto}`,
    `Pagamento: ${params.formaPagamento.trim() || 'A combinar'}`,
    '',
    'Itens:',
    ...linhasItens,
    '',
    `Subtotal: ${formatarMoedaTexto(params.resumo.subtotal)}`,
  ];

  if (params.tipo === 'entrega') {
    partes.push(`Taxa de entrega: ${formatarMoedaTexto(params.resumo.taxaEntrega)}`);
  }

  partes.push(`Total: ${formatarMoedaTexto(params.resumo.total)}`);

  if (params.observacao?.trim()) {
    partes.push(`Obs.: ${params.observacao.trim()}`);
  }

  return partes.join('\n');
}
