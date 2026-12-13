import { formatarDataSP, obterPartesSaoPaulo } from './agenda';
import { sanitizarCelulaCsv } from './metricas';
import type {
  Agendamento,
  AgendamentoServicoSnapshot,
  Profissional,
} from '../sites/types';

export interface SnapshotComissaoResultado {
  valor_servico: number;
  comissao_percent: number;
  comissao_valor: number;
  comissao_paga: boolean;
}

export interface ResumoComissaoProfissional {
  profissional_id: string | null;
  profissional_nome: string;
  profissional_ativo: boolean;
  excluido: boolean;
  atendimentos_concluidos: number;
  faturamento_total: number;
  comissao_total: number;
  comissao_paga_valor: number;
  comissao_pendente_valor: number;
  agendamentos: Agendamento[];
}

export interface RelatorioComissoesMensal {
  mesIso: string; // YYYY-MM
  total_concluidos: number;
  faturamento_total: number;
  comissao_total: number;
  comissao_paga_valor: number;
  comissao_pendente_valor: number;
  por_profissional: ResumoComissaoProfissional[];
}

export function paraCentavos(valorReais: number | null | undefined): number {
  const n = Number(valorReais);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100);
}

export function centavosParaReais(centavos: number): number {
  if (!Number.isFinite(centavos) || centavos <= 0) return 0;
  return Math.round(centavos) / 100;
}

/**
 * Arredondamento comercial metade para cima (half-away-from-zero) em centavos:
 * Ex.: R$ 33,33 (3333 centavos) * 15% (1500 bps) = 4999500 / 10000 = 499.95 -> 500 centavos = R$ 5,00.
 */
export function calcularComissaoCentavos(valorCentavos: number, percent: number): number {
  if (!Number.isFinite(valorCentavos) || valorCentavos <= 0) return 0;
  const p = Number(percent);
  if (!Number.isFinite(p) || p <= 0) return 0;
  const pLimitado = Math.min(100, Math.max(0, p));
  const bps = Math.round(pLimitado * 100); // 15.25% -> 1525
  const numerador = Math.round(valorCentavos) * bps;
  return Math.floor((numerador + 5000) / 10000);
}

/**
 * Calcula o snapshot financeiro exato no momento da transição para 'concluido'.
 * Soma serviço por serviço usando a comissão específica do vínculo `profissional_servicos`
 * quando definida, ou a comissão padrão da profissional caso contrário.
 */
export function calcularSnapshotComissao(params: {
  agendamento: Pick<Agendamento, 'servicos' | 'preco_total'>;
  profissional: Pick<Profissional, 'comissao_percent' | 'servicos'> | null;
}): SnapshotComissaoResultado {
  const { agendamento, profissional } = params;
  const servicos = Array.isArray(agendamento.servicos) ? agendamento.servicos : [];
  const baseComissaoPct = profissional ? Math.min(100, Math.max(0, Number(profissional.comissao_percent ?? 0))) : 0;

  let totalValorCentavos = 0;
  let totalComissaoCentavos = 0;

  if (servicos.length > 0) {
    for (const s of servicos) {
      const precoItemCentavos = paraCentavos(s.preco);
      totalValorCentavos += precoItemCentavos;
      const vinculo = profissional?.servicos.find((v) => v.servico_id === s.id);
      const pctItem =
        vinculo && vinculo.comissao_percent !== null && vinculo.comissao_percent !== undefined
          ? Math.min(100, Math.max(0, Number(vinculo.comissao_percent)))
          : baseComissaoPct;
      totalComissaoCentavos += calcularComissaoCentavos(precoItemCentavos, pctItem);
    }
  }

  // Fallback para preco_total caso serviços tenham preço null mas exista preco_total consolidado
  const precoTotalCentavos = paraCentavos(agendamento.preco_total);
  if (totalValorCentavos === 0 && precoTotalCentavos > 0) {
    totalValorCentavos = precoTotalCentavos;
    totalComissaoCentavos = calcularComissaoCentavos(precoTotalCentavos, baseComissaoPct);
  }

  const comissaoPctEfetivo =
    totalValorCentavos > 0
      ? Math.round(((totalComissaoCentavos * 10000) / totalValorCentavos)) / 100
      : Math.round(baseComissaoPct * 100) / 100;

  return {
    valor_servico: centavosParaReais(totalValorCentavos),
    comissao_percent: Math.min(100, Math.max(0, comissaoPctEfetivo)),
    comissao_valor: centavosParaReais(totalComissaoCentavos),
    comissao_paga: false,
  };
}

export function formatarMesIsoSP(data: Date | string = new Date()): string {
  const p = obterPartesSaoPaulo(data);
  return `${p.ano}-${String(p.mes).padStart(2, '0')}`;
}

export function obterPercentualEfetivoServico(
  prof: Pick<Profissional, 'comissao_percent' | 'servicos'> | null,
  servicoId: string,
): number {
  if (!prof) return 0;
  const vinculo = prof.servicos.find((v) => v.servico_id === servicoId);
  if (vinculo && vinculo.comissao_percent !== null && vinculo.comissao_percent !== undefined) {
    return Math.min(100, Math.max(0, Number(vinculo.comissao_percent)));
  }
  return Math.min(100, Math.max(0, Number(prof.comissao_percent ?? 0)));
}

export function descreverServicosAgendamento(servicos: AgendamentoServicoSnapshot[]): string {
  return servicos.map((s) => s.nome).join(' + ');
}

export function gerarRelatorioComissoesMensal(params: {
  mesIso: string; // YYYY-MM
  agendamentos: Agendamento[];
  profissionais: Profissional[];
}): RelatorioComissoesMensal {
  const { mesIso, agendamentos, profissionais } = params;
  const profPorId = new Map(profissionais.map((p) => [p.id, p]));

  const concluidosNoMes = agendamentos.filter((ag) => {
    if (ag.status !== 'concluido') return false;
    try {
      const p = obterPartesSaoPaulo(ag.inicio);
      const chave = `${p.ano}-${String(p.mes).padStart(2, '0')}`;
      return chave === mesIso;
    } catch {
      return false;
    }
  });

  const grupos = new Map<string, ResumoComissaoProfissional>();

  // Garante que profissionais da equipe apareçam no relatório mesmo se tiverem 0 atendimentos no mês
  for (const prof of profissionais) {
    if (prof.excluido_em) continue;
    grupos.set(prof.id, {
      profissional_id: prof.id,
      profissional_nome: prof.nome,
      profissional_ativo: prof.ativo,
      excluido: false,
      atendimentos_concluidos: 0,
      faturamento_total: 0,
      comissao_total: 0,
      comissao_paga_valor: 0,
      comissao_pendente_valor: 0,
      agendamentos: [],
    });
  }

  for (const ag of concluidosNoMes) {
    const pid = ag.profissional_id ?? null;
    const chave = pid ?? '__sem_profissional__';
    let grupo = grupos.get(chave);
    if (!grupo) {
      const profObj = pid ? profPorId.get(pid) : undefined;
      grupo = {
        profissional_id: pid,
        profissional_nome: profObj?.nome || ag.profissional_nome || 'Sem profissional definido',
        profissional_ativo: profObj ? profObj.ativo : false,
        excluido: Boolean(profObj?.excluido_em),
        atendimentos_concluidos: 0,
        faturamento_total: 0,
        comissao_total: 0,
        comissao_paga_valor: 0,
        comissao_pendente_valor: 0,
        agendamentos: [],
      };
      grupos.set(chave, grupo);
    }

    const valCent = paraCentavos(ag.valor_servico ?? ag.preco_total);
    const comCent = paraCentavos(ag.comissao_valor ?? 0);

    grupo.atendimentos_concluidos += 1;
    grupo.faturamento_total = centavosParaReais(paraCentavos(grupo.faturamento_total) + valCent);
    grupo.comissao_total = centavosParaReais(paraCentavos(grupo.comissao_total) + comCent);
    if (ag.comissao_paga) {
      grupo.comissao_paga_valor = centavosParaReais(
        paraCentavos(grupo.comissao_paga_valor) + comCent,
      );
    } else {
      grupo.comissao_pendente_valor = centavosParaReais(
        paraCentavos(grupo.comissao_pendente_valor) + comCent,
      );
    }
    grupo.agendamentos.push(ag);
  }

  const listaGrupos = Array.from(grupos.values()).sort((a, b) => {
    if (b.comissao_total !== a.comissao_total) return b.comissao_total - a.comissao_total;
    return a.profissional_nome.localeCompare(b.profissional_nome, 'pt-BR');
  });

  for (const g of listaGrupos) {
    g.agendamentos.sort((a, b) => new Date(b.inicio).getTime() - new Date(a.inicio).getTime());
  }

  const faturamentoCent = listaGrupos.reduce((acc, g) => acc + paraCentavos(g.faturamento_total), 0);
  const comissaoCent = listaGrupos.reduce((acc, g) => acc + paraCentavos(g.comissao_total), 0);
  const pagaCent = listaGrupos.reduce((acc, g) => acc + paraCentavos(g.comissao_paga_valor), 0);
  const pendenteCent = listaGrupos.reduce(
    (acc, g) => acc + paraCentavos(g.comissao_pendente_valor),
    0,
  );

  return {
    mesIso,
    total_concluidos: concluidosNoMes.length,
    faturamento_total: centavosParaReais(faturamentoCent),
    comissao_total: centavosParaReais(comissaoCent),
    comissao_paga_valor: centavosParaReais(pagaCent),
    comissao_pendente_valor: centavosParaReais(pendenteCent),
    por_profissional: listaGrupos,
  };
}

export function gerarCsvComissoes(relatorio: RelatorioComissoesMensal): string {
  const cabecalho = [
    'mes',
    'profissional',
    'data',
    'cliente',
    'servicos',
    'valor_servico',
    'comissao_percent',
    'comissao_valor',
    'comissao_paga',
  ].map((c) => sanitizarCelulaCsv(c));

  const linhas: string[][] = [];

  for (const grupo of relatorio.por_profissional) {
    for (const ag of grupo.agendamentos) {
      const valor = Number(ag.valor_servico ?? ag.preco_total ?? 0);
      const pct = Number(ag.comissao_percent ?? 0);
      const com = Number(ag.comissao_valor ?? 0);
      linhas.push([
        sanitizarCelulaCsv(relatorio.mesIso),
        sanitizarCelulaCsv(grupo.profissional_nome),
        sanitizarCelulaCsv(formatarDataSP(ag.inicio)),
        sanitizarCelulaCsv(ag.nome_cliente),
        sanitizarCelulaCsv(descreverServicosAgendamento(ag.servicos)),
        sanitizarCelulaCsv(valor.toFixed(2)),
        sanitizarCelulaCsv(pct.toFixed(2)),
        sanitizarCelulaCsv(com.toFixed(2)),
        sanitizarCelulaCsv(ag.comissao_paga ? 'Sim' : 'Não'),
      ]);
    }
  }

  return [cabecalho.join(','), ...linhas.map((l) => l.join(','))].join('\n');
}
