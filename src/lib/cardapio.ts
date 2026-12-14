import type {
  SiteAdicionalItem,
  SiteGrupoEscolha,
  SiteHorarioItem,
  SiteServicoItem,
} from '../sites/types';

/**
 * Regras puras do cardápio de lanchonete/restaurante: busca, preço
 * promocional, aberto/fechado e validação da montagem do item.
 * Sem dependência de UI — a mesma estrutura serve para ligar os
 * pedidos ao Supabase depois (config -> pedido -> painel do dono).
 */

export const OBSERVACAO_ITEM_MAX = 140;
export const ADICIONAL_QTD_PADRAO_MAX = 10;

function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/** Remove acentos/caixa para busca tolerante ("pao" encontra "Pão"). */
export function normalizarTextoBusca(texto: string): string {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/** Filtra itens por nome, descrição ou categoria (todos os termos precisam bater). */
export function filtrarItensCardapio(
  itens: SiteServicoItem[],
  termo: string,
): SiteServicoItem[] {
  const termos = normalizarTextoBusca(termo).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return itens;
  return itens.filter((item) => {
    const alvo = normalizarTextoBusca(
      `${item.nome} ${item.descricao ?? ''} ${item.categoria ?? ''}`,
    );
    return termos.every((t) => alvo.includes(t));
  });
}

/**
 * Preço efetivamente cobrado: promocional quando válido e menor que o
 * preço cheio; senão o preço cheio. Null = sob consulta/sem preço.
 */
export function precoEfetivoItem(item: SiteServicoItem): number | null {
  if (typeof item.preco !== 'number' || !Number.isFinite(item.preco) || item.preco < 0) {
    return null;
  }
  const promo = item.precoPromocional;
  if (typeof promo === 'number' && Number.isFinite(promo) && promo >= 0 && promo < item.preco) {
    return arredondar(promo);
  }
  return arredondar(item.preco);
}

/** Percentual de desconto (inteiro) ou 0 quando não há promoção válida. */
export function percentualDescontoItem(item: SiteServicoItem): number {
  const efetivo = precoEfetivoItem(item);
  if (efetivo === null || typeof item.preco !== 'number' || item.preco <= 0) return 0;
  if (efetivo >= item.preco) return 0;
  return Math.round((1 - efetivo / item.preco) * 100);
}

export interface StatusLoja {
  aberto: boolean;
  /** Ex.: "Aberto · fecha às 23:00" ou "Fechado · abre terça às 18:00". */
  rotulo: string;
}

const DIAS_CURTOS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

function horaParaMin(hora: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hora ?? '').trim());
  if (!m) return -1;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Aberto/fechado a partir dos horários do config (índice 0 = segunda),
 * no fuso America/Sao_Paulo. Suporta fechamento após a meia-noite
 * (ex.: abre 18:00, fecha 02:00).
 */
export function statusLoja(horarios: SiteHorarioItem[], agora: Date = new Date()): StatusLoja {
  if (!horarios || horarios.length !== 7) {
    return { aberto: false, rotulo: 'Consulte os horários' };
  }
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(agora);
  const get = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  const mapaDia: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  const hojeIdx = mapaDia[get('weekday')] ?? 0;
  const agoraMin = Number(get('hour')) * 60 + Number(get('minute'));

  const intervalo = (idx: number) => {
    const dia = horarios[idx];
    if (!dia?.aberto) return null;
    const abre = horaParaMin(dia.abre);
    const fecha = horaParaMin(dia.fecha);
    if (abre < 0 || fecha < 0 || abre === fecha) return null;
    return { abre, fecha, fechaTexto: dia.fecha, abreTexto: dia.abre };
  };

  // Expediente de hoje (inclui virada de madrugada: fecha < abre).
  const hoje = intervalo(hojeIdx);
  if (hoje) {
    const abertoAgora =
      hoje.fecha > hoje.abre
        ? agoraMin >= hoje.abre && agoraMin < hoje.fecha
        : agoraMin >= hoje.abre || agoraMin < hoje.fecha;
    if (abertoAgora) {
      return { aberto: true, rotulo: `Aberto · fecha às ${hoje.fechaTexto}` };
    }
  }

  // Expediente de ontem que vira a madrugada e ainda está aberto.
  const ontem = intervalo((hojeIdx + 6) % 7);
  if (ontem && ontem.fecha < ontem.abre && agoraMin < ontem.fecha) {
    return { aberto: true, rotulo: `Aberto · fecha às ${ontem.fechaTexto}` };
  }

  if (hoje && agoraMin < hoje.abre && hoje.fecha > hoje.abre) {
    return { aberto: false, rotulo: `Fechado · abre hoje às ${hoje.abreTexto}` };
  }

  // Próximo dia aberto.
  for (let passo = 1; passo <= 7; passo += 1) {
    const idx = (hojeIdx + passo) % 7;
    const dia = intervalo(idx);
    if (dia) {
      const quando = passo === 1 ? 'amanhã' : DIAS_CURTOS[idx];
      return { aberto: false, rotulo: `Fechado · abre ${quando} às ${dia.abreTexto}` };
    }
  }
  return { aberto: false, rotulo: 'Fechado' };
}

/** Montagem escolhida pelo cliente para um item (antes de ir ao carrinho). */
export interface MontagemItem {
  adicionaisQtd: Record<string, number>;
  escolhas: Record<string, string[]>;
  observacao?: string;
}

export function limiteQuantidadeAdicional(adicional: SiteAdicionalItem): number {
  const max = adicional.maxQuantidade;
  if (typeof max === 'number' && Number.isFinite(max) && max >= 1) {
    return Math.min(20, Math.trunc(max));
  }
  return ADICIONAL_QTD_PADRAO_MAX;
}

export function totalUnidadesAdicionais(adicionaisQtd: Record<string, number>): number {
  return Object.values(adicionaisQtd).reduce(
    (acc, q) => acc + Math.max(0, Math.trunc(Number(q) || 0)),
    0,
  );
}

export function minimoEscolhasGrupo(grupo: SiteGrupoEscolha): number {
  if (typeof grupo.minEscolhas === 'number' && Number.isFinite(grupo.minEscolhas)) {
    return Math.max(0, Math.trunc(grupo.minEscolhas));
  }
  return grupo.obrigatorio ? 1 : 0;
}

export function maximoEscolhasGrupo(grupo: SiteGrupoEscolha): number {
  if (typeof grupo.maxEscolhas === 'number' && Number.isFinite(grupo.maxEscolhas)) {
    return Math.max(1, Math.trunc(grupo.maxEscolhas));
  }
  return Math.max(1, grupo.opcoes.length);
}

export interface ValidacaoMontagem {
  valido: boolean;
  /** Títulos dos grupos obrigatórios ainda sem escolha suficiente. */
  gruposPendentes: string[];
  erros: string[];
}

/** Valida a montagem contra o config: obrigatórios, limites e observação. */
export function validarMontagemItem(
  item: SiteServicoItem,
  montagem: MontagemItem,
): ValidacaoMontagem {
  const gruposPendentes: string[] = [];
  const erros: string[] = [];

  for (const grupo of item.gruposEscolha ?? []) {
    const escolhidas = (montagem.escolhas[grupo.id] ?? []).filter((id) =>
      grupo.opcoes.some((o) => o.id === id),
    );
    if (escolhidas.length < minimoEscolhasGrupo(grupo)) {
      gruposPendentes.push(grupo.titulo);
    }
    if (escolhidas.length > maximoEscolhasGrupo(grupo)) {
      erros.push(`"${grupo.titulo}" aceita no máximo ${maximoEscolhasGrupo(grupo)} escolha(s).`);
    }
  }

  const limite = item.adicionaisLimite;
  if (
    typeof limite === 'number' &&
    Number.isFinite(limite) &&
    totalUnidadesAdicionais(montagem.adicionaisQtd) > limite
  ) {
    erros.push(`Máximo de ${limite} adicionais neste item.`);
  }

  if ((montagem.observacao ?? '').length > OBSERVACAO_ITEM_MAX) {
    erros.push(`Observação com no máximo ${OBSERVACAO_ITEM_MAX} caracteres.`);
  }

  return { valido: gruposPendentes.length === 0 && erros.length === 0, gruposPendentes, erros };
}

/**
 * Preço unitário do item montado, sempre recalculado do config
 * (promoção + adicionais com quantidade + extras das escolhas).
 * Escolhas/adicionais inexistentes são ignorados; quantidades são
 * limitadas pelo máximo de cada adicional e pelo limite do item.
 */
export function precoUnitarioMontado(item: SiteServicoItem, montagem: MontagemItem): number {
  const base = precoEfetivoItem(item) ?? 0;
  let extras = 0;

  let restanteLimite =
    typeof item.adicionaisLimite === 'number' && Number.isFinite(item.adicionaisLimite)
      ? Math.max(0, Math.trunc(item.adicionaisLimite))
      : Number.POSITIVE_INFINITY;
  for (const adicional of item.adicionais ?? []) {
    const pedida = Math.max(0, Math.trunc(Number(montagem.adicionaisQtd[adicional.id]) || 0));
    const qtd = Math.min(pedida, limiteQuantidadeAdicional(adicional), restanteLimite);
    if (qtd > 0) {
      extras += adicional.preco * qtd;
      restanteLimite -= qtd;
    }
  }

  for (const grupo of item.gruposEscolha ?? []) {
    const escolhidas = (montagem.escolhas[grupo.id] ?? [])
      .filter((id, idx, arr) => arr.indexOf(id) === idx)
      .slice(0, maximoEscolhasGrupo(grupo));
    for (const opcaoId of escolhidas) {
      const opcao = grupo.opcoes.find((o) => o.id === opcaoId);
      if (opcao && typeof opcao.precoExtra === 'number' && opcao.precoExtra > 0) {
        extras += opcao.precoExtra;
      }
    }
  }

  return arredondar(base + extras);
}
