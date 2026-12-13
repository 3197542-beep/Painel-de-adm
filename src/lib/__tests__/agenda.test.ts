import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  calcularDuracaoTotalMin,
  calcularFim,
  gerarHorariosLivres,
  obterExpedienteParaData,
  obterPartesSaoPaulo,
  resolverHorariosComHoje,
  spParaUtcDate,
  temConflito,
  unirHorariosLivres,
} from '../agenda';
import {
  alterarStatusAgendamento,
  cancelarAgendamentoPorCodigo,
  criarAgendamentoPublico,
  limparAgendamentosLocais,
  listarHorariosLivresPublico,
  remarcarAgendamentoAdmin,
  remarcarAgendamentoPorCodigo,
} from '../../data/agendamentosRepo';
import { alterarStatus, criarCliente, limparDadosLocais } from '../../data/clientesRepo';
import { criarSite, editarSite } from '../../data/sitesRepo';
import { clonarDefaultConfig } from '../../sites/templates';
import type { SiteGerado } from '../../sites/types';

function criarMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

// Próxima quarta-feira fixa em America/Sao_Paulo a partir de 2026-12-09 (quarta)
const DATA_BASE = '2026-12-16'; // quarta-feira
const AGORA_MANHA_0800 = spParaUtcDate(DATA_BASE, '08:00');
const AGORA_ANTES_0700 = spParaUtcDate(DATA_BASE, '07:00');

async function criarCenarioBarbearia(overrides?: {
  slug?: string;
  passo_min?: 5 | 10 | 15 | 30;
  antecedencia_min?: number;
  limite_dias?: number;
  intervalo_entre_min?: number;
  pausas?: Array<{ inicio: string; fim: string }>;
  dias_bloqueados?: string[];
  profissionais?: Array<{ id: string; nome: string; especialidade?: string }>;
  publicado?: boolean;
  statusCliente?: 'ativo' | 'suspenso';
  fecha?: string;
}): Promise<{ site: SiteGerado; clienteId: string }> {
  const cli = await criarCliente({
    nome: `Barbearia Teste ${overrides?.slug ?? 'a'}`,
    site_url: `https://${overrides?.slug ?? 'barbearia-a'}.com.br`,
    whatsapp: '11999998888',
    endereco: 'Rua Teste, 100',
    valor_mensal: 150,
    status: overrides?.statusCliente ?? 'ativo',
  });

  const cfg = clonarDefaultConfig('barbearia');
  cfg.servicos = [
    { id: 'corte', nome: 'Corte', descricao: 'Corte social/degradê', preco: 55, duracao_min: 40, intervalo_min: 0 },
    { id: 'barba', nome: 'Barba', descricao: 'Barba completa', preco: 35, duracao_min: 20, intervalo_min: 0 },
    { id: 'rapido', nome: 'Sobrancelha', descricao: 'Acabamento', preco: 25, duracao_min: 30, intervalo_min: 0 },
  ];
  const fechaHora = overrides?.fecha ?? '19:00';
  cfg.horarios = [
    { dia: 'Segunda', aberto: true, abre: '08:00', fecha: fechaHora },
    { dia: 'Terça', aberto: true, abre: '08:00', fecha: fechaHora },
    { dia: 'Quarta', aberto: true, abre: '08:00', fecha: fechaHora },
    { dia: 'Quinta', aberto: true, abre: '08:00', fecha: fechaHora },
    { dia: 'Sexta', aberto: true, abre: '08:00', fecha: fechaHora },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: fechaHora },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ];
  cfg.agenda = {
    ativa: true,
    passo_min: overrides?.passo_min ?? 10,
    intervalo_entre_min: overrides?.intervalo_entre_min ?? 0,
    antecedencia_min: overrides?.antecedencia_min ?? 0,
    limite_dias: overrides?.limite_dias ?? 30,
    pausas: overrides?.pausas ?? [],
    dias_bloqueados: overrides?.dias_bloqueados ?? [],
    profissionais: overrides?.profissionais ?? [],
  };

  const site = await criarSite({
    cliente_id: cli.id,
    slug: overrides?.slug ?? `barbearia-${Math.random().toString(36).slice(2, 7)}`,
    template_id: 'barbearia',
    template_version: 1,
    config: cfg,
    publicado: overrides?.publicado ?? true,
  });

  return { site, clienteId: cli.id };
}

describe('Módulo de Agendamento por Intervalos [inicio, fim) — T1 a T15', () => {
  const tzOriginal = process.env.TZ;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: criarMemoryStorage(),
      configurable: true,
      writable: true,
    });
    limparDadosLocais();
    limparAgendamentosLocais();
  });

  afterEach(() => {
    if (tzOriginal === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = tzOriginal;
    }
  });

  it('T1: intervalo semi-aberto [08:00, 08:30) bloqueia 08:00, 08:10, 08:20 e libera 08:30', async () => {
    const { site } = await criarCenarioBarbearia({ slug: 't1-semiaberto', passo_min: 10 });

    await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['rapido'], // 30 min
      inicioIso: spParaUtcDate(DATA_BASE, '08:00').toISOString(),
      nomeCliente: 'Cliente 1',
      telefone: '11999990001',
      agora: AGORA_ANTES_0700,
    });

    const livres = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['rapido'],
      agora: AGORA_ANTES_0700,
    });

    const horas = livres.map((s) => s.hora);
    expect(horas).not.toContain('08:00');
    expect(horas).not.toContain('08:10');
    expect(horas).not.toContain('08:20');
    expect(horas).toContain('08:30');
  });

  it('T2: combo Corte (40) + Barba (20) = 60 min às 08:30 ocupa [08:30, 09:30) e respeita fechamento 19:00', async () => {
    const { site } = await criarCenarioBarbearia({ slug: 't2-combo', passo_min: 10, fecha: '19:00' });

    const { agendamento } = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte', 'barba'], // 40 + 20 = 60 min
      inicioIso: spParaUtcDate(DATA_BASE, '08:30').toISOString(),
      nomeCliente: 'Cliente Combo',
      telefone: '11999990002',
      agora: AGORA_ANTES_0700,
    });

    expect(agendamento.duracao_total_min).toBe(60);
    expect(agendamento.preco_total).toBe(90);
    expect(obterPartesSaoPaulo(agendamento.fim).horaMinuto).toBe('09:30');

    const livresCombo = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte', 'barba'],
      agora: AGORA_ANTES_0700,
    });
    const horasCombo = livresCombo.map((s) => s.hora);

    expect(horasCombo).not.toContain('08:30');
    expect(horasCombo).not.toContain('09:00');
    expect(horasCombo).not.toContain('09:20');
    expect(horasCombo).toContain('09:30');
    // 18:30 + 60 min = 19:30 > 19:00 -> não cabe combo, mas cabe 30 min
    expect(horasCombo).not.toContain('18:30');
    expect(horasCombo).toContain('18:00');

    const livres30 = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['rapido'],
      agora: AGORA_ANTES_0700,
    });
    expect(livres30.map((s) => s.hora)).toContain('18:30');
  });

  it('T3: fronteira exata [08:30, 09:10) aceita [09:10, 09:40) e bloqueia [09:00, 09:30)', async () => {
    const { site } = await criarCenarioBarbearia({ slug: 't3-fronteira' });

    await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'], // 40 min -> 08:30..09:10
      inicioIso: spParaUtcDate(DATA_BASE, '08:30').toISOString(),
      nomeCliente: 'Cliente A',
      telefone: '11999990003',
      agora: AGORA_ANTES_0700,
    });

    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['rapido'], // 30 min -> 09:00..09:30 colide com 08:30..09:10
        inicioIso: spParaUtcDate(DATA_BASE, '09:00').toISOString(),
        nomeCliente: 'Cliente Colisao',
        telefone: '11999990004',
        agora: AGORA_ANTES_0700,
      }),
    ).rejects.toThrow('Esse horário acabou de ser ocupado, escolha outro.');

    const encostado = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['rapido'], // 30 min -> 09:10..09:40 encostado sem colisão
      inicioIso: spParaUtcDate(DATA_BASE, '09:10').toISOString(),
      nomeCliente: 'Cliente Encostado',
      telefone: '11999990005',
      agora: AGORA_ANTES_0700,
    });
    expect(obterPartesSaoPaulo(encostado.agendamento.inicio).horaMinuto).toBe('09:10');
    expect(obterPartesSaoPaulo(encostado.agendamento.fim).horaMinuto).toBe('09:40');
  });

  it('T4: passo configurável da grade (10, 15, 30 min) após intervalo quebrado [08:00, 08:40)', () => {
    const ocupado = [
      {
        inicio: spParaUtcDate(DATA_BASE, '08:00').toISOString(),
        fim: spParaUtcDate(DATA_BASE, '08:40').toISOString(),
        status: 'confirmado' as const,
      },
    ];
    const exp = { aberto: true, abre: '08:00', fecha: '12:00' };

    const g10 = gerarHorariosLivres({
      data: DATA_BASE,
      duracaoTotal: 30,
      expediente: exp,
      agendamentos: ocupado,
      passo: 10,
      antecedencia: 0,
      limiteDias: 30,
      agora: AGORA_ANTES_0700,
    });
    expect(g10[0]?.hora).toBe('08:40');

    const g15 = gerarHorariosLivres({
      data: DATA_BASE,
      duracaoTotal: 30,
      expediente: exp,
      agendamentos: ocupado,
      passo: 15,
      antecedencia: 0,
      limiteDias: 30,
      agora: AGORA_ANTES_0700,
    });
    expect(g15[0]?.hora).toBe('08:45');

    const g30 = gerarHorariosLivres({
      data: DATA_BASE,
      duracaoTotal: 30,
      expediente: exp,
      agendamentos: ocupado,
      passo: 30,
      antecedencia: 0,
      limiteDias: 30,
      agora: AGORA_ANTES_0700,
    });
    expect(g30[0]?.hora).toBe('09:00');
  });

  it('T5: pausa de almoço 12:00-13:00 bloqueia 11:40 (30 min) e libera 11:30 e 13:00', async () => {
    const { site } = await criarCenarioBarbearia({
      slug: 't5-almoco',
      passo_min: 10,
      pausas: [{ inicio: '12:00', fim: '13:00' }],
    });

    const livres = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['rapido'], // 30 min
      agora: AGORA_ANTES_0700,
    });
    const horas = livres.map((s) => s.hora);

    expect(horas).toContain('11:30');
    expect(horas).not.toContain('11:40');
    expect(horas).not.toContain('11:50');
    expect(horas).not.toContain('12:00');
    expect(horas).not.toContain('12:50');
    expect(horas).toContain('13:00');
  });

  it('T6: antecedência 60 min, dia fechado (domingo), dia bloqueado e limite de dias (30)', async () => {
    const { site } = await criarCenarioBarbearia({
      slug: 't6-regras',
      antecedencia_min: 60,
      limite_dias: 30,
      dias_bloqueados: ['2026-12-25'],
    });

    // Às 08:00 com 60 min de antecedência: 08:00..08:50 não podem aparecer, 09:00 aparece
    const hojeSlots = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['rapido'],
      agora: AGORA_MANHA_0800,
    });
    const horasHoje = hojeSlots.map((s) => s.hora);
    expect(horasHoje).not.toContain('08:00');
    expect(horasHoje).not.toContain('08:30');
    expect(horasHoje).not.toContain('08:50');
    expect(horasHoje[0]).toBe('09:00');

    // Domingo (2026-12-20) fechado
    const domingoSlots = await listarHorariosLivresPublico({
      slug: site.slug,
      data: '2026-12-20',
      servicoIds: ['rapido'],
      agora: AGORA_MANHA_0800,
    });
    expect(domingoSlots).toEqual([]);

    // Dia bloqueado (2026-12-25)
    const natalSlots = await listarHorariosLivresPublico({
      slug: site.slug,
      data: '2026-12-25',
      servicoIds: ['rapido'],
      agora: AGORA_MANHA_0800,
    });
    expect(natalSlots).toEqual([]);

    // Dia +31 além de limite_dias=30 -> vazio e agendamento rejeitado
    const diaAlem = '2027-01-16';
    const slotsAlem = await listarHorariosLivresPublico({
      slug: site.slug,
      data: diaAlem,
      servicoIds: ['rapido'],
      agora: AGORA_MANHA_0800,
    });
    expect(slotsAlem).toEqual([]);

    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['rapido'],
        inicioIso: spParaUtcDate(diaAlem, '10:00').toISOString(),
        nomeCliente: 'Fora do Limite',
        telefone: '11999990006',
        agora: AGORA_MANHA_0800,
      }),
    ).rejects.toThrow('Agendamentos disponíveis apenas para os próximos 30 dia(s).');
  });

  it('T7: cancelamento (código ou admin) libera o intervalo imediatamente para novo agendamento', async () => {
    const { site } = await criarCenarioBarbearia({ slug: 't7-cancelar' });

    const { agendamento, codigo_cancelamento } = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'], // 40 min -> [08:00, 08:40)
      inicioIso: spParaUtcDate(DATA_BASE, '08:00').toISOString(),
      nomeCliente: 'Cliente Cancelar',
      telefone: '11999990007',
      agora: AGORA_ANTES_0700,
    });

    const antes = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      agora: AGORA_ANTES_0700,
    });
    expect(antes.map((s) => s.hora)).not.toContain('08:00');

    const cancelado = await cancelarAgendamentoPorCodigo({
      slug: site.slug,
      codigo: codigo_cancelamento,
    });
    expect(cancelado.status).toBe('cancelado');

    const depois = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      agora: AGORA_ANTES_0700,
    });
    expect(depois.map((s) => s.hora)).toContain('08:00');

    // Novo agendamento pode ocupar exatamente 08:00 e depois ser cancelado via admin
    const reocupado = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: agendamento.inicio,
      nomeCliente: 'Cliente Novo',
      telefone: '11999990017',
      agora: AGORA_ANTES_0700,
    });
    await alterarStatusAgendamento(reocupado.agendamento.id, 'cancelado');

    const aposAdmin = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      agora: AGORA_ANTES_0700,
    });
    expect(aposAdmin.map((s) => s.hora)).toContain('08:00');
  });

  it('T8: remarcação libera o intervalo antigo [08:00, 08:40) e ocupa [10:00, 10:40)', async () => {
    const { site } = await criarCenarioBarbearia({ slug: 't8-remarcar' });

    const { agendamento, codigo_cancelamento } = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: spParaUtcDate(DATA_BASE, '08:00').toISOString(),
      nomeCliente: 'Cliente Remarcar',
      telefone: '11999990008',
      agora: AGORA_ANTES_0700,
    });

    // Cria outro agendamento às 14:00 para testar rejeição de colisão na remarcação
    await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: spParaUtcDate(DATA_BASE, '14:00').toISOString(),
      nomeCliente: 'Cliente 14h',
      telefone: '11999990018',
      agora: AGORA_ANTES_0700,
    });

    await expect(
      remarcarAgendamentoPorCodigo({
        slug: site.slug,
        codigo: codigo_cancelamento,
        novoInicioIso: spParaUtcDate(DATA_BASE, '14:10').toISOString(),
        agora: AGORA_ANTES_0700,
      }),
    ).rejects.toThrow('Esse horário acabou de ser ocupado, escolha outro.');

    const remarcado = await remarcarAgendamentoPorCodigo({
      slug: site.slug,
      codigo: codigo_cancelamento,
      novoInicioIso: spParaUtcDate(DATA_BASE, '10:00').toISOString(),
      agora: AGORA_ANTES_0700,
    });

    expect(obterPartesSaoPaulo(remarcado.inicio).horaMinuto).toBe('10:00');
    expect(obterPartesSaoPaulo(remarcado.fim).horaMinuto).toBe('10:40');

    const livres = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      agora: AGORA_ANTES_0700,
    });
    const horas = livres.map((s) => s.hora);
    expect(horas).toContain('08:00');
    expect(horas).not.toContain('10:00');
    expect(horas).not.toContain('10:30');
    expect(horas).toContain('10:40');

    // Admin também consegue remarcar livremente
    const remarcadoAdmin = await remarcarAgendamentoAdmin(
      agendamento.id,
      spParaUtcDate(DATA_BASE, '11:00').toISOString(),
    );
    expect(obterPartesSaoPaulo(remarcadoAdmin.inicio).horaMinuto).toBe('11:00');
  });

  it('T9: snapshot histórico preserva duração e preço mesmo se o serviço for editado depois', async () => {
    const { site } = await criarCenarioBarbearia({ slug: 't9-snapshot' });

    const { agendamento } = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'], // 40 min, R$ 55
      inicioIso: spParaUtcDate(DATA_BASE, '09:00').toISOString(),
      nomeCliente: 'Cliente Snapshot',
      telefone: '11999990009',
      agora: AGORA_ANTES_0700,
    });

    // Atualiza serviço no site para 60 min e R$ 90
    const novaConfig = {
      ...site.config,
      servicos: site.config.servicos.map((s) =>
        s.id === 'corte' ? { ...s, duracao_min: 60, preco: 90 } : s,
      ),
    };
    await editarSite(site.id, { config: novaConfig });

    // O agendamento existente mantém snapshot imutável (40 min e R$ 55)
    expect(agendamento.duracao_total_min).toBe(40);
    expect(agendamento.preco_total).toBe(55);
    expect(agendamento.servicos[0]?.duracao_min).toBe(40);
    expect(agendamento.servicos[0]?.preco).toBe(55);

    // Novo agendamento já usa os novos valores (60 min e R$ 90)
    const { agendamento: novo } = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: spParaUtcDate(DATA_BASE, '11:00').toISOString(),
      nomeCliente: 'Cliente Novo Preco',
      telefone: '11999990019',
      agora: AGORA_ANTES_0700,
    });
    expect(novo.duracao_total_min).toBe(60);
    expect(novo.preco_total).toBe(90);
  });

  it('T10: concorrência simultânea (Promise.all) no mesmo horário confirma exatamente 1 e rejeita o outro', async () => {
    const { site } = await criarCenarioBarbearia({ slug: 't10-concorrencia' });
    const inicio09 = spParaUtcDate(DATA_BASE, '09:00').toISOString();

    const resultados = await Promise.allSettled([
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['corte'],
        inicioIso: inicio09,
        nomeCliente: 'Concorrente 1',
        telefone: '11999990010',
        agora: AGORA_ANTES_0700,
      }),
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['corte'],
        inicioIso: inicio09,
        nomeCliente: 'Concorrente 2',
        telefone: '11999990011',
        agora: AGORA_ANTES_0700,
      }),
    ]);

    const sucessos = resultados.filter((r) => r.status === 'fulfilled');
    const falhas = resultados.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );

    expect(sucessos).toHaveLength(1);
    expect(falhas).toHaveLength(1);
    expect(String(falhas[0].reason)).toContain('Esse horário acabou de ser ocupado, escolha outro.');
  });

  it('T11: isolamento entre sites — agendar às 09:00 no Site A não bloqueia 09:00 no Site B', async () => {
    const a = await criarCenarioBarbearia({ slug: 't11-site-a' });
    const b = await criarCenarioBarbearia({ slug: 't11-site-b' });
    const inicio09 = spParaUtcDate(DATA_BASE, '09:00').toISOString();

    await criarAgendamentoPublico({
      slug: a.site.slug,
      servicoIds: ['corte'],
      inicioIso: inicio09,
      nomeCliente: 'Cliente Site A',
      telefone: '11999990111',
      agora: AGORA_ANTES_0700,
    });

    const livresB = await listarHorariosLivresPublico({
      slug: b.site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      agora: AGORA_ANTES_0700,
    });
    expect(livresB.map((s) => s.hora)).toContain('09:00');

    const bookingB = await criarAgendamentoPublico({
      slug: b.site.slug,
      servicoIds: ['corte'],
      inicioIso: inicio09,
      nomeCliente: 'Cliente Site B',
      telefone: '11999990112',
      agora: AGORA_ANTES_0700,
    });
    expect(bookingB.agendamento.site_id).toBe(b.site.id);
  });

  it('T12: isolamento entre profissionais — agendar com Prof A às 09:00 deixa Prof B livre às 09:00', async () => {
    const { site } = await criarCenarioBarbearia({
      slug: 't12-profissionais',
      profissionais: [
        { id: 'prof-a', nome: 'Carlos', especialidade: 'Cortes' },
        { id: 'prof-b', nome: 'Rafael', especialidade: 'Barba' },
      ],
    });
    const inicio09 = spParaUtcDate(DATA_BASE, '09:00').toISOString();

    await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: inicio09,
      profissionalId: 'prof-a',
      nomeCliente: 'Cliente Carlos',
      telefone: '11999990121',
      agora: AGORA_ANTES_0700,
    });

    const livresProfA = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      profissionalId: 'prof-a',
      agora: AGORA_ANTES_0700,
    });
    expect(livresProfA.map((s) => s.hora)).not.toContain('09:00');

    const livresProfB = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      profissionalId: 'prof-b',
      agora: AGORA_ANTES_0700,
    });
    expect(livresProfB.map((s) => s.hora)).toContain('09:00');

    const bookingB = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: inicio09,
      profissionalId: 'prof-b',
      nomeCliente: 'Cliente Rafael',
      telefone: '11999990122',
      agora: AGORA_ANTES_0700,
    });
    expect(bookingB.agendamento.profissional_id).toBe('prof-b');
  });

  it('T13: fuso horário estrito em America/Sao_Paulo independente do TZ da máquina (UTC / Tokyo)', () => {
    // Domingo 23:30 em São Paulo (2026-12-13) já é segunda 02:30 UTC e 11:30 JST
    const domingoNoiteSP = spParaUtcDate('2026-12-13', '23:30');
    const horarios = [
      { dia: 'Segunda', aberto: true, abre: '09:00', fecha: '18:00' },
      { dia: 'Terça', aberto: true, abre: '09:00', fecha: '18:00' },
      { dia: 'Quarta', aberto: true, abre: '09:00', fecha: '18:00' },
      { dia: 'Quinta', aberto: true, abre: '09:00', fecha: '18:00' },
      { dia: 'Sexta', aberto: true, abre: '09:00', fecha: '18:00' },
      { dia: 'Sábado', aberto: true, abre: '09:00', fecha: '14:00' },
      { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
    ];

    process.env.TZ = 'UTC';
    const resUtc = resolverHorariosComHoje(horarios, domingoNoiteSP);
    const partesUtc = obterPartesSaoPaulo(domingoNoiteSP);

    process.env.TZ = 'Asia/Tokyo';
    const resTokyo = resolverHorariosComHoje(horarios, domingoNoiteSP);
    const partesTokyo = obterPartesSaoPaulo(domingoNoiteSP);

    expect(partesUtc.dataIso).toBe('2026-12-13');
    expect(partesUtc.horaMinuto).toBe('23:30');
    expect(partesUtc.diaSemanaIndex).toBe(0); // Domingo em SP
    expect(partesTokyo).toEqual(partesUtc);

    expect(resUtc.abertoAgora).toBe(false);
    expect(resUtc.itens.find((i) => i.dia === 'Domingo')?.ehHoje).toBe(true);
    expect(resTokyo).toEqual(resUtc);

    // Cálculo de duração e conflito puro também permanece determinístico
    expect(calcularDuracaoTotalMin([{ duracao_min: 40 }, { duracao_min: 20 }], 5)).toBe(65);
    const f = calcularFim(domingoNoiteSP, 30);
    expect(temConflito({ inicio: domingoNoiteSP, fim: f }, { inicio: f, fim: calcularFim(f, 30) })).toBe(false);
  });

  it('T14: cliente suspenso ou site rascunho não exibem horários livres e bloqueiam novos agendamentos', async () => {
    const { site, clienteId } = await criarCenarioBarbearia({ slug: 't14-suspenso' });
    const rascunho = await criarCenarioBarbearia({ slug: 't14-rascunho', publicado: false });

    // Rascunho retorna [] e bloqueia gravação
    expect(
      await listarHorariosLivresPublico({
        slug: rascunho.site.slug,
        data: DATA_BASE,
        servicoIds: ['corte'],
        agora: AGORA_ANTES_0700,
      }),
    ).toEqual([]);
    await expect(
      criarAgendamentoPublico({
        slug: rascunho.site.slug,
        servicoIds: ['corte'],
        inicioIso: spParaUtcDate(DATA_BASE, '09:00').toISOString(),
        nomeCliente: 'Invasor Rascunho',
        telefone: '11999990140',
        agora: AGORA_ANTES_0700,
      }),
    ).rejects.toThrow();

    // Suspende o cliente ativo
    await alterarStatus(clienteId, 'suspenso');

    expect(
      await listarHorariosLivresPublico({
        slug: site.slug,
        data: DATA_BASE,
        servicoIds: ['corte'],
        agora: AGORA_ANTES_0700,
      }),
    ).toEqual([]);

    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['corte'],
        inicioIso: spParaUtcDate(DATA_BASE, '09:00').toISOString(),
        nomeCliente: 'Invasor Suspenso',
        telefone: '11999990141',
        agora: AGORA_ANTES_0700,
      }),
    ).rejects.toThrow('Site temporariamente suspenso');
  });

  it('T15: validação contra serviço inexistente, payload longo e limite anti-abuso de 3 agendamentos por telefone', async () => {
    const { site } = await criarCenarioBarbearia({ slug: 't15-abuso' });

    // Serviço falso que não pertence ao catálogo do site é rejeitado
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['servico-hackeado'],
        inicioIso: spParaUtcDate(DATA_BASE, '08:00').toISOString(),
        nomeCliente: 'Tester',
        telefone: '11999990150',
        agora: AGORA_ANTES_0700,
      }),
    ).rejects.toThrow('Um ou mais serviços selecionados não existem neste site.');

    // Nome > 80 caracteres rejeitado
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['rapido'],
        inicioIso: spParaUtcDate(DATA_BASE, '08:00').toISOString(),
        nomeCliente: 'A'.repeat(81),
        telefone: '11999990150',
        agora: AGORA_ANTES_0700,
      }),
    ).rejects.toThrow('no máximo 80 caracteres');

    // Telefone inválido rejeitado
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['rapido'],
        inicioIso: spParaUtcDate(DATA_BASE, '08:00').toISOString(),
        nomeCliente: 'Tester',
        telefone: '123',
        agora: AGORA_ANTES_0700,
      }),
    ).rejects.toThrow('WhatsApp válido');

    // 3 agendamentos futuros ativos válidos para o mesmo telefone
    for (const hora of ['08:00', '09:00', '10:00']) {
      await criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['rapido'],
        inicioIso: spParaUtcDate(DATA_BASE, hora).toISOString(),
        nomeCliente: 'Cliente Recorrente',
        telefone: '(11) 99999-0155',
        agora: AGORA_ANTES_0700,
      });
    }

    // 4º agendamento futuro ativo para o mesmo telefone e mesmo site deve ser bloqueado
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['rapido'],
        inicioIso: spParaUtcDate(DATA_BASE, '11:00').toISOString(),
        nomeCliente: 'Cliente Recorrente',
        telefone: '11999990155',
        agora: AGORA_ANTES_0700,
      }),
    ).rejects.toThrow('Limite de 3 agendamentos futuros ativos atingido');

    // Expediente auxiliar no DOM do teste
    expect(obterExpedienteParaData(site.config.horarios, DATA_BASE)?.aberto).toBe(true);
  });

  it('T16: gerarHorariosLivres aceita expediente que passa da meia-noite (18:00–02:00) e respeita conflitos e pausas no dia seguinte', () => {
    const agora1700 = spParaUtcDate(DATA_BASE, '17:00');
    const diaSeguinte = '2026-12-17';

    // Conflito no dia seguinte: 00:30 até 01:10 (40 min)
    const ocupados = [
      {
        inicio: spParaUtcDate(diaSeguinte, '00:30').toISOString(),
        fim: spParaUtcDate(diaSeguinte, '01:10').toISOString(),
        status: 'confirmado' as const,
      },
    ];

    const livres = gerarHorariosLivres({
      data: DATA_BASE,
      duracaoTotal: 30,
      expediente: { aberto: true, abre: '18:00', fecha: '02:00' },
      pausas: [{ inicio: '23:30', fim: '00:00' }],
      agendamentos: ocupados,
      passo: 30,
      antecedencia: 0,
      limiteDias: 30,
      agora: agora1700,
    });

    const horas = livres.map((s) => s.hora);
    expect(horas).toContain('18:00');
    expect(horas).toContain('23:00');
    // Pausa 23:30–00:00 bloqueia 23:30
    expect(horas).not.toContain('23:30');
    // 00:00..00:30 não colide com [00:30, 01:10)
    expect(horas).toContain('00:00');
    // [00:30, 01:00) e [01:00, 01:30) colidem com [00:30, 01:10)
    expect(horas).not.toContain('00:30');
    expect(horas).not.toContain('01:00');
    // 01:30..02:00 é livre e encaixa exato até 02:00
    expect(horas).toContain('01:30');
    expect(horas).not.toContain('02:00');

    const slot0000 = livres.find((s) => s.hora === '00:00')!;
    expect(obterPartesSaoPaulo(slot0000.inicioIso).dataIso).toBe(diaSeguinte);
    expect(obterPartesSaoPaulo(slot0000.fimIso).horaMinuto).toBe('00:30');

    const slot0130 = livres.find((s) => s.hora === '01:30')!;
    expect(obterPartesSaoPaulo(slot0130.inicioIso).dataIso).toBe(diaSeguinte);
    expect(obterPartesSaoPaulo(slot0130.fimIso).dataIso).toBe(diaSeguinte);
    expect(obterPartesSaoPaulo(slot0130.fimIso).horaMinuto).toBe('02:00');

    // Pausa totalmente após a meia-noite (01:30–02:00) também bloqueia o último horário
    const livresComPausaMadrugada = gerarHorariosLivres({
      data: DATA_BASE,
      duracaoTotal: 30,
      expediente: { aberto: true, abre: '18:00', fecha: '02:00' },
      pausas: [{ inicio: '01:30', fim: '02:00' }],
      agendamentos: ocupados,
      passo: 30,
      antecedencia: 0,
      limiteDias: 30,
      agora: agora1700,
    });
    expect(livresComPausaMadrugada.map((s) => s.hora)).not.toContain('01:30');
  });

  it('T17: agendamento público completo em turno noturno (18:00–02:00) bloqueia colisão após meia-noite', async () => {
    const cli = await criarCliente({
      nome: 'Barbearia Noturna',
      site_url: 'https://noturna.com.br',
      whatsapp: '11999998888',
      endereco: 'Rua da Noite, 10',
      valor_mensal: 150,
      status: 'ativo',
    });

    const cfg = clonarDefaultConfig('barbearia');
    cfg.servicos = [
      { id: 'corte', nome: 'Corte', descricao: 'Corte', preco: 50, duracao_min: 40, intervalo_min: 0 },
      { id: 'rapido', nome: 'Acabamento', descricao: 'Rápido', preco: 25, duracao_min: 30, intervalo_min: 0 },
    ];
    cfg.horarios = cfg.horarios.map((h) => ({ ...h, aberto: true, abre: '18:00', fecha: '02:00' }));
    cfg.agenda = {
      ativa: true,
      passo_min: 10,
      intervalo_entre_min: 0,
      antecedencia_min: 0,
      limite_dias: 30,
      pausas: [],
      dias_bloqueados: [],
      profissionais: [],
    };

    const site = await criarSite({
      cliente_id: cli.id,
      slug: 'barbearia-noturna',
      template_id: 'barbearia',
      template_version: 2,
      config: cfg,
      publicado: true,
    });

    const agora1700 = spParaUtcDate(DATA_BASE, '17:00');
    const diaSeguinte = '2026-12-17';

    // Marca Corte (40 min) às 23:40 -> termina às 00:20 do dia seguinte
    const criado = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: spParaUtcDate(DATA_BASE, '23:40').toISOString(),
      nomeCliente: 'Cliente Coruja',
      telefone: '11988887777',
      agora: agora1700,
    });
    expect(obterPartesSaoPaulo(criado.agendamento.fim).dataIso).toBe(diaSeguinte);
    expect(obterPartesSaoPaulo(criado.agendamento.fim).horaMinuto).toBe('00:20');

    // Conflito às 00:00 do dia seguinte deve falhar
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['rapido'],
        inicioIso: spParaUtcDate(diaSeguinte, '00:00').toISOString(),
        nomeCliente: 'Invasor Madrugada',
        telefone: '11988886666',
        agora: agora1700,
      }),
    ).rejects.toThrow('Esse horário acabou de ser ocupado');

    const livres = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['rapido'],
      agora: agora1700,
    });
    const horas = livres.map((s) => s.hora);
    expect(horas).not.toContain('23:20');
    expect(horas).not.toContain('23:40');
    expect(horas).not.toContain('00:00');
    expect(horas).not.toContain('00:10');
    expect(horas).toContain('00:20');
    expect(horas).toContain('01:30');
    expect(horas).not.toContain('01:40');
  });

  it('T18: "Qualquer profissional" mostra a união dos livres e some quando todos estão ocupados', async () => {
    const { site } = await criarCenarioBarbearia({
      slug: 't18-qualquer-profissional',
      profissionais: [
        { id: 'prof-a', nome: 'Carlos', especialidade: 'Cortes' },
        { id: 'prof-b', nome: 'Rafael', especialidade: 'Barba' },
      ],
    });
    const inicio09 = spParaUtcDate(DATA_BASE, '09:00').toISOString();

    // Sem nenhum agendamento, "qualquer" (null) lista horários reais
    const livresInicial = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      profissionalId: null,
      agora: AGORA_ANTES_0700,
    });
    expect(livresInicial.map((s) => s.hora)).toContain('09:00');

    // Ocupa o Prof A às 09:00: "qualquer" continua mostrando (Prof B livre)
    await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: inicio09,
      profissionalId: 'prof-a',
      nomeCliente: 'Cliente Carlos',
      telefone: '11999990181',
      agora: AGORA_ANTES_0700,
    });
    const livresUmOcupado = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      profissionalId: 'qualquer',
      agora: AGORA_ANTES_0700,
    });
    expect(livresUmOcupado.map((s) => s.hora)).toContain('09:00');

    // Ocupa também o Prof B às 09:00: "qualquer" não mostra mais 09:00,
    // mas mantém os demais horários livres do dia
    await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: inicio09,
      profissionalId: 'prof-b',
      nomeCliente: 'Cliente Rafael',
      telefone: '11999990182',
      agora: AGORA_ANTES_0700,
    });
    const livresTodosOcupados = await listarHorariosLivresPublico({
      slug: site.slug,
      data: DATA_BASE,
      servicoIds: ['corte'],
      profissionalId: null,
      agora: AGORA_ANTES_0700,
    });
    expect(livresTodosOcupados.map((s) => s.hora)).not.toContain('09:00');
    expect(livresTodosOcupados.length).toBeGreaterThan(0);

    // unirHorariosLivres: união deduplicada e ordenada; vazio se todos vazios
    const slot = (hora: string) => ({
      hora,
      inicioIso: spParaUtcDate(DATA_BASE, hora).toISOString(),
      fimIso: spParaUtcDate(DATA_BASE, hora).toISOString(),
    });
    expect(unirHorariosLivres([[], []])).toEqual([]);
    expect(
      unirHorariosLivres([
        [slot('10:00'), slot('09:00')],
        [slot('09:00'), slot('11:00')],
      ]).map((s) => s.hora),
    ).toEqual(['09:00', '10:00', '11:00']);
  });
});
