import { z } from 'zod';
import type { CarrinhoItemArmazenado, SiteAdicionalItem, SiteServicoItem } from '../sites/types';

export const CARRINHO_PREFIX = 'visaoweb:carrinho:';

const CarrinhoSchema = z
  .array(
    z.object({
      id: z.string().trim().min(1).max(60),
      quantidade: z.coerce.number().int().min(1).max(99),
      adicionais: z
        .array(z.string().trim().min(1).max(60))
        .max(12)
        .optional()
        .default([]),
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

    // Consolida duplicatas (mesmo item + mesmos adicionais) respeitando limite 1..99
    const mapa = new Map<string, CarrinhoItemArmazenado>();
    for (const item of res.data) {
      const adicionais = [...new Set(item.adicionais ?? [])].sort();
      const chave = chaveLinhaCarrinho(item.id, adicionais);
      const atual = mapa.get(chave);
      if (atual) {
        atual.quantidade = Math.min(99, atual.quantidade + item.quantidade);
      } else {
        mapa.set(chave, {
          id: item.id,
          quantidade: Math.min(99, item.quantidade),
          ...(adicionais.length > 0 ? { adicionais } : {}),
        });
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

/** Identidade de uma linha do carrinho: item + conjunto de adicionais. */
export function chaveLinhaCarrinho(id: string, adicionais: string[] = []): string {
  const limpos = [...new Set(adicionais)].sort();
  return limpos.length > 0 ? `${id}::${limpos.join('+')}` : id;
}

export interface ItemCarrinhoCalculado {
  chave: string;
  servico: SiteServicoItem;
  adicionais: SiteAdicionalItem[];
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
    // Adicionais só valem se existirem no config do item (preço sempre do config).
    const adicionaisValidos = (srv.adicionais ?? []).filter((a) =>
      (entry.adicionais ?? []).includes(a.id),
    );
    const somaAdicionais = adicionaisValidos.reduce(
      (acc, a) => acc + Math.round(a.preco * 100) / 100,
      0,
    );
    const unitario = Math.round((srv.preco + somaAdicionais) * 100) / 100;
    const subItem = Math.round(unitario * qtd * 100) / 100;
    itens.push({
      chave: chaveLinhaCarrinho(srv.id, adicionaisValidos.map((a) => a.id)),
      servico: srv,
      adicionais: adicionaisValidos,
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
  const linhasItens = params.resumo.itens.flatMap((it) => [
    `• ${it.quantidade}x ${it.servico.nome} — ${formatarMoedaTexto(it.subtotal)}`,
    ...it.adicionais.map(
      (a) => `   + ${a.nome} (${formatarMoedaTexto(a.preco)} cada)`,
    ),
  ]);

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
