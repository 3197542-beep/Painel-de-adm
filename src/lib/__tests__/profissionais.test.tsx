import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  alterarStatusAgendamento,
  cancelarAgendamentoPorCodigo,
  criarAgendamentoAdmin,
  criarAgendamentoPublico,
  limparAgendamentosLocais,
  listarAgendamentosPorSite,
  listarHorariosLivresPublicoDetalhado,
  marcarComissaoPaga,
  remarcarAgendamentoAdmin,
  remarcarAgendamentoPorCodigo,
} from '../../data/agendamentosRepo';
import { criarCliente, limparDadosLocais } from '../../data/clientesRepo';
import {
  ERRO_EXCLUSAO_COM_FUTUROS,
  alternarAtivoProfissional,
  atualizarProfissional,
  criarProfissional,
  excluirProfissional,
  limparProfissionaisLocais,
  listarProfissionaisPorSite,
  listarProfissionaisPublico,
  reordenarProfissionais,
} from '../../data/profissionaisRepo';
import { criarSite, obterSitePublico } from '../../data/sitesRepo';
import { SiteRenderer } from '../../sites/SiteRenderer';
import { criarHorariosProfissionalPadrao } from '../../sites/schema';
import { SiteAgendamentoFluxo } from '../../sites/sections/SiteAgendamentoFluxo';
import { clonarDefaultConfig } from '../../sites/templates';
import type { Profissional, ProfissionalHorariosConfig, SiteGerado } from '../../sites/types';
import {
  gerarHorariosLivresEquipe,
  spParaUtcDate,
  validarEscalaIntervaloProfissional,
} from '../agenda';
import {
  calcularComissaoCentavos,
  calcularSnapshotComissao,
  gerarCsvComissoes,
  gerarRelatorioComissoesMensal,
} from '../comissao';
import {
  MAX_TOTAL_SITE_IMAGENS_BYTES,
  identificarFormatoImagemPorBytes,
  validarLimiteTotalSiteImagens,
} from '../midia';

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

// Quarta-feira fixa em America/Sao_Paulo
const DATA_QUA = '2026-12-16';
// Quinta-feira fixa em America/Sao_Paulo
const DATA_QUI = '2026-12-17';
const AGORA_MANHA = spParaUtcDate(DATA_QUA, '07:00');
const PNG_1X1_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

async function criarSiteSalaoTeste(overrides?: {
  slug?: string;
  viradaNoturna?: boolean;
  passo_min?: 5 | 10 | 15 | 30;
}): Promise<SiteGerado> {
  const slug = overrides?.slug ?? `salao-${Math.random().toString(36).slice(2, 8)}`;
  const cli = await criarCliente({
    nome: `Studio ${slug}`,
    site_url: `https://${slug}.com.br`,
    whatsapp: '11988887777',
    endereco: 'Rua das Flores, 200',
    valor_mensal: 199,
    status: 'ativo',
  });

  const cfg = clonarDefaultConfig('salao');
  cfg.nomeNegocio = `Studio ${slug}`;
  cfg.servicos = [
    {
      id: 'corte',
      nome: 'Corte Feminino',
      descricao: 'Corte e finalização',
      preco: 80,
      duracao_min: 40,
      intervalo_min: 0,
    },
    {
      id: 'escova',
      nome: 'Escova Modeladora',
      descricao: 'Escova lisa ou modelada',
      preco: 60,
      duracao_min: 30,
      intervalo_min: 0,
    },
    {
      id: 'coloracao',
      nome: 'Coloração Premium',
      descricao: 'Coloração completa',
      preco: 33.33,
      duracao_min: 60,
      intervalo_min: 0,
    },
  ];
  cfg.horarios = overrides?.viradaNoturna
    ? [
        { dia: 'Segunda', aberto: true, abre: '18:00', fecha: '02:00' },
        { dia: 'Terça', aberto: true, abre: '18:00', fecha: '02:00' },
        { dia: 'Quarta', aberto: true, abre: '18:00', fecha: '02:00' },
        { dia: 'Quinta', aberto: true, abre: '18:00', fecha: '02:00' },
        { dia: 'Sexta', aberto: true, abre: '18:00', fecha: '02:00' },
        { dia: 'Sábado', aberto: true, abre: '18:00', fecha: '02:00' },
        { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
      ]
    : [
        { dia: 'Segunda', aberto: true, abre: '08:00', fecha: '19:00' },
        { dia: 'Terça', aberto: true, abre: '08:00', fecha: '19:00' },
        { dia: 'Quarta', aberto: true, abre: '08:00', fecha: '19:00' },
        { dia: 'Quinta', aberto: true, abre: '08:00', fecha: '19:00' },
        { dia: 'Sexta', aberto: true, abre: '08:00', fecha: '19:00' },
        { dia: 'Sábado', aberto: true, abre: '09:00', fecha: '17:00' },
        { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
      ];
  cfg.agenda = {
    ativa: true,
    passo_min: overrides?.passo_min ?? 30,
    intervalo_entre_min: 0,
    antecedencia_min: 0,
    limite_dias: 30,
    pausas: [],
    dias_bloqueados: [],
    profissionais: [],
  };

  return criarSite({
    cliente_id: cli.id,
    slug,
    template_id: 'salao',
    template_version: 1,
    config: cfg,
    publicado: true,
  });
}

async function adicionarProf(
  site: SiteGerado,
  params: {
    nome: string;
    especialidade?: string;
    ativo?: boolean;
    ordem?: number;
    comissao_percent?: number;
    horarios?: ProfissionalHorariosConfig;
    servicos?: Array<{
      servico_id: string;
      duracao_min?: number | null;
      preco?: number | null;
      comissao_percent?: number | null;
    }>;
    foto_path?: string;
    foto_alt?: string;
  },
): Promise<Profissional> {
  const servicosLista: Array<{
    servico_id: string;
    duracao_min?: number | null;
    preco?: number | null;
    comissao_percent?: number | null;
  }> = params.servicos ?? site.config.servicos.map((s) => ({ servico_id: s.id }));

  return criarProfissional({
    site_id: site.id,
    nome: params.nome,
    especialidade: params.especialidade ?? 'Especialista',
    foto_path: params.foto_path ?? '',
    foto_alt: params.foto_alt ?? '',
    ativo: params.ativo ?? true,
    ordem: params.ordem ?? 0,
    horarios: params.horarios ?? criarHorariosProfissionalPadrao(site.config.horarios),
    comissao_percent: params.comissao_percent ?? 20,
    servicos: servicosLista.map((s) => ({
      servico_id: s.servico_id,
      duracao_min: s.duracao_min ?? null,
      preco: s.preco ?? null,
      comissao_percent: s.comissao_percent ?? null,
    })),
  });
}

describe('Módulo Profissionais — Isolamento, Escala, Concorrência, Comissões e Segurança', () => {
  const tzOriginal = process.env.TZ;
  let errSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    process.env.TZ = 'UTC';
    Object.defineProperty(globalThis, 'localStorage', {
      value: criarMemoryStorage(),
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: criarMemoryStorage(),
      configurable: true,
      writable: true,
    });
    limparDadosLocais();
    limparAgendamentosLocais();
    limparProfissionaisLocais();
    errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env.TZ = tzOriginal;
    errSpy.mockRestore();
    warnSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  it('(a) executa CRUD, reordenação, alternância ativo/inativo e isolamento absoluto entre Site A e Site B', async () => {
    const siteA = await criarSiteSalaoTeste({ slug: 'studio-a' });
    const siteB = await criarSiteSalaoTeste({ slug: 'studio-b' });

    const ana = await adicionarProf(siteA, { nome: 'Ana Clara', ordem: 0, comissao_percent: 30 });
    const bia = await adicionarProf(siteA, { nome: 'Beatriz Lima', ordem: 1, comissao_percent: 25 });
    const carla = await adicionarProf(siteB, { nome: 'Carla Souza', ordem: 0, comissao_percent: 40 });

    const equipeA = await listarProfissionaisPorSite(siteA.id);
    const equipeB = await listarProfissionaisPorSite(siteB.id);
    expect(equipeA.map((p) => p.nome)).toEqual(['Ana Clara', 'Beatriz Lima']);
    expect(equipeB.map((p) => p.nome)).toEqual(['Carla Souza']);

    // Reordenação só afeta o siteA
    const reordenadaA = await reordenarProfissionais(siteA.id, [bia.id, ana.id]);
    expect(reordenadaA.map((p) => p.nome)).toEqual(['Beatriz Lima', 'Ana Clara']);
    expect((await listarProfissionaisPorSite(siteB.id)).map((p) => p.id)).toEqual([carla.id]);

    // Alternar ativo/inativo reflete na listagem pública
    await alternarAtivoProfissional(ana.id, siteA.id, false);
    const publicoA = await listarProfissionaisPublico({ siteId: siteA.id });
    expect(publicoA.map((p) => p.nome)).toEqual(['Beatriz Lima']);
    expect((await listarProfissionaisPublico({ siteId: siteB.id })).map((p) => p.nome)).toEqual([
      'Carla Souza',
    ]);
  });

  it('(b) aplica overrides por serviço (duração e preço) e bloqueia agendamento de serviço não vinculado', async () => {
    const site = await criarSiteSalaoTeste({ slug: 'overrides-salao' });

    const camila = await adicionarProf(site, {
      nome: 'Camila Costa',
      servicos: [
        {
          servico_id: 'corte',
          duracao_min: 60, // padrão do site era 40 min
          preco: 120, // padrão do site era 80
          comissao_percent: 35,
        },
      ],
    });

    // Agendar corte com Camila -> usa 60 min e R$ 120
    const res = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: spParaUtcDate(DATA_QUA, '10:00').toISOString(),
      nomeCliente: 'Mariana',
      telefone: '11991234567',
      profissionalId: camila.codigo_publico,
      agora: AGORA_MANHA,
    });

    expect(res.agendamento.duracao_total_min).toBe(60);
    expect(res.agendamento.preco_total).toBe(120);
    expect(res.agendamento.fim).toBe(spParaUtcDate(DATA_QUA, '11:00').toISOString());

    // Tentar agendar escova (não vinculada a Camila) -> deve recusar
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['escova'],
        inicioIso: spParaUtcDate(DATA_QUA, '13:00').toISOString(),
        nomeCliente: 'Fernanda',
        telefone: '11991234568',
        profissionalId: camila.codigo_publico,
        agora: AGORA_MANHA,
      }),
    ).rejects.toThrow();
  });

  it('(c) calcula interseção de 2 turnos individuais + pausas + dias bloqueados + expediente noturno de virada', async () => {
    const site = await criarSiteSalaoTeste({ slug: 'escala-turnos', passo_min: 30 });
    const horariosPersonalizados = criarHorariosProfissionalPadrao(site.config.horarios);
    horariosPersonalizados.usar_horario_salao = false;
    horariosPersonalizados.pausas = [{ inicio: '10:30', fim: '11:00' }];
    horariosPersonalizados.dias_bloqueados = [DATA_QUI];
    horariosPersonalizados.dias = horariosPersonalizados.dias.map((d) =>
      d.dia === 'Quarta'
        ? {
            dia: 'Quarta',
            aberto: true,
            turnos: [
              { inicio: '09:00', fim: '12:00' },
              { inicio: '14:00', fim: '17:00' },
            ],
          }
        : d,
    );

    const juliana = await adicionarProf(site, {
      nome: 'Juliana Dias',
      horarios: horariosPersonalizados,
      servicos: [{ servico_id: 'escova', duracao_min: 30 }],
    });

    // Quarta: apenas slots dentro de 09:00-12:00 (sem 10:30 por causa da pausa) e 14:00-17:00
    const resQua = gerarHorariosLivresEquipe({
      data: DATA_QUA,
      horariosSalao: site.config.horarios,
      agendaCfg: site.config.agenda!,
      servicosSite: site.config.servicos,
      servicoIds: ['escova'],
      agendamentos: [],
      equipe: [juliana],
      profissionalIdSelecionado: juliana.id,
      agora: AGORA_MANHA,
    });
    const horasQua = resQua.slots.map((s) => s.hora);
    expect(horasQua).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '11:00',
      '11:30',
      '14:00',
      '14:30',
      '15:00',
      '15:30',
      '16:00',
      '16:30',
    ]);

    // Quinta: data bloqueada para férias/folga -> vazio
    const resQui = gerarHorariosLivresEquipe({
      data: DATA_QUI,
      horariosSalao: site.config.horarios,
      agendaCfg: site.config.agenda!,
      servicosSite: site.config.servicos,
      servicoIds: ['escova'],
      agendamentos: [],
      equipe: [juliana],
      profissionalIdSelecionado: juliana.id,
      agora: AGORA_MANHA,
    });
    expect(resQui.slots).toEqual([]);

    // Estabelecimento com virada de meia-noite (18:00 -> 02:00) + profissional com usar_horario_salao = true
    const siteVirada = await criarSiteSalaoTeste({
      slug: 'virada-salao',
      viradaNoturna: true,
      passo_min: 30,
    });
    const horVirada = criarHorariosProfissionalPadrao(siteVirada.config.horarios);
    horVirada.usar_horario_salao = true;
    const luna = await adicionarProf(siteVirada, {
      nome: 'Luna Noturna',
      horarios: horVirada,
      servicos: [{ servico_id: 'escova', duracao_min: 30 }],
    });

    // Conflito na madrugada do dia seguinte (00:30 - 01:00 de quinta)
    const conflitoMadrugada = {
      inicio: spParaUtcDate(DATA_QUI, '00:30'),
      fim: spParaUtcDate(DATA_QUI, '01:00'),
      status: 'confirmado' as const,
      profissional_id: luna.id,
    };

    const resVirada = gerarHorariosLivresEquipe({
      data: DATA_QUA,
      horariosSalao: siteVirada.config.horarios,
      agendaCfg: siteVirada.config.agenda!,
      servicosSite: siteVirada.config.servicos,
      servicoIds: ['escova'],
      agendamentos: [conflitoMadrugada],
      equipe: [luna],
      profissionalIdSelecionado: luna.id,
      agora: AGORA_MANHA,
    });

    const horasVirada = resVirada.slots.map((s) => s.hora);
    expect(horasVirada).toContain('23:30');
    expect(horasVirada).toContain('00:00');
    expect(horasVirada).not.toContain('00:30');
    expect(horasVirada).toContain('01:00');
    expect(horasVirada).toContain('01:30');

    // Valida diretamente o intervalo da madrugada dentro da escala
    expect(
      validarEscalaIntervaloProfissional({
        horariosSalao: siteVirada.config.horarios,
        agendaCfg: siteVirada.config.agenda!,
        profissional: luna,
        inicio: spParaUtcDate(DATA_QUI, '01:00'),
        fim: spParaUtcDate(DATA_QUI, '01:30'),
      }),
    ).toBeNull();
  });

  it('(d) "Qualquer profissional" filtra quem realiza todos os serviços juntos e sinaliza ausência de compatibilidade', async () => {
    const site = await criarSiteSalaoTeste({ slug: 'qualquer-prof', passo_min: 30 });

    // Prof A (ordem 0) só faz corte; Prof B (ordem 1) faz corte + escova
    const profA = await adicionarProf(site, {
      nome: 'Prof A Corte',
      ordem: 0,
      servicos: [{ servico_id: 'corte' }],
    });
    const profB = await adicionarProf(site, {
      nome: 'Prof B Completa',
      ordem: 1,
      servicos: [{ servico_id: 'corte' }, { servico_id: 'escova' }],
    });

    // Solicita Corte + Escova em modo 'qualquer' -> escolhe Prof B (única compatível)
    const horarios = await listarHorariosLivresPublicoDetalhado({
      slug: site.slug,
      data: DATA_QUA,
      servicoIds: ['corte', 'escova'],
      profissionalId: 'qualquer',
      agora: AGORA_MANHA,
    });
    expect(horarios.semProfissionalCompativel).toBe(false);
    expect(horarios.slots.length).toBeGreaterThan(0);

    const ag = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte', 'escova'],
      inicioIso: spParaUtcDate(DATA_QUA, '09:00').toISOString(),
      nomeCliente: 'Helena',
      telefone: '11988881111',
      profissionalId: 'qualquer',
      agora: AGORA_MANHA,
    });
    expect(ag.agendamento.profissional_id).toBe(profB.codigo_publico);
    expect(ag.agendamento.profissional_nome).toBe('Prof B Completa');

    // Solicita Corte + Coloração (ninguém realiza os dois juntos) -> semProfissionalCompativel = true
    const semCompat = await listarHorariosLivresPublicoDetalhado({
      slug: site.slug,
      data: DATA_QUA,
      servicoIds: ['corte', 'coloracao'],
      profissionalId: 'qualquer',
      agora: AGORA_MANHA,
    });
    expect(semCompat.slots).toEqual([]);
    expect(semCompat.semProfissionalCompativel).toBe(true);
    expect(profA.id).not.toBe(profB.id);
  });

  it('(e) permite atendimentos simultâneos entre profissionais diferentes, bloqueia colisão na mesma e libera vaga ao remarcar', async () => {
    const site = await criarSiteSalaoTeste({ slug: 'concorrencia-pro' });
    const maria = await adicionarProf(site, { nome: 'Maria', ordem: 0 });
    const paula = await adicionarProf(site, { nome: 'Paula', ordem: 1 });

    const inicio09 = spParaUtcDate(DATA_QUA, '09:00').toISOString();
    const inicio11 = spParaUtcDate(DATA_QUA, '11:00').toISOString();

    // 09:00 Maria OK
    const r1 = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['escova'],
      inicioIso: inicio09,
      nomeCliente: 'Cliente 1',
      telefone: '11990000001',
      profissionalId: maria.codigo_publico,
      agora: AGORA_MANHA,
    });

    // 09:00 Paula simultâneo OK!
    const r2 = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['escova'],
      inicioIso: inicio09,
      nomeCliente: 'Cliente 2',
      telefone: '11990000002',
      profissionalId: paula.codigo_publico,
      agora: AGORA_MANHA,
    });
    expect(r1.agendamento.profissional_id).toBe(maria.codigo_publico);
    expect(r2.agendamento.profissional_id).toBe(paula.codigo_publico);

    // 09:00 Maria duplicado -> falha
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['escova'],
        inicioIso: inicio09,
        nomeCliente: 'Cliente 3',
        telefone: '11990000003',
        profissionalId: maria.codigo_publico,
        agora: AGORA_MANHA,
      }),
    ).rejects.toThrow();

    // Remarcação pública via código de Cliente 1 (Maria 09:00 -> Maria 11:00) libera 09:00 para Maria
    await remarcarAgendamentoPorCodigo({
      slug: site.slug,
      codigo: r1.codigo_cancelamento,
      novoInicioIso: inicio11,
      agora: AGORA_MANHA,
    });

    // Agora 09:00 na Maria está livre novamente
    const r3 = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['escova'],
      inicioIso: inicio09,
      nomeCliente: 'Cliente 3',
      telefone: '11990000003',
      profissionalId: maria.codigo_publico,
      agora: AGORA_MANHA,
    });
    expect(r3.agendamento.inicio).toBe(inicio09);

    // Remarcação admin transferindo para outra profissional
    const remAdmin = await remarcarAgendamentoAdmin(r2.agendamento.id, spParaUtcDate(DATA_QUA, '14:00').toISOString(), maria.id);
    expect(remAdmin.profissional_id).toBe(maria.id);
  });

  it('(f) bloqueia exclusão com agendamentos futuros, permite após cancelar e preserva histórico na agenda', async () => {
    const site = await criarSiteSalaoTeste({ slug: 'soft-delete' });
    const clara = await adicionarProf(site, { nome: 'Clara', comissao_percent: 15 });

    const agFuturo = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['coloracao'],
      inicioIso: spParaUtcDate(DATA_QUA, '15:00').toISOString(),
      nomeCliente: 'Luiza',
      telefone: '11993334444',
      profissionalId: clara.codigo_publico,
      agora: AGORA_MANHA,
    });

    // Tentar excluir com agendamento futuro confirmado -> erro exato
    await expect(excluirProfissional(clara.id, site.id, AGORA_MANHA)).rejects.toThrow(
      ERRO_EXCLUSAO_COM_FUTUROS,
    );

    // Cancelar o agendamento e excluir novamente -> soft delete ok
    await cancelarAgendamentoPorCodigo({
      slug: site.slug,
      codigo: agFuturo.codigo_cancelamento,
    });

    const excluida = await excluirProfissional(clara.id, site.id, AGORA_MANHA);
    expect(excluida.excluido_em).toBeTruthy();
    expect(excluida.ativo).toBe(false);

    // Não aparece mais na lista ativa nem no site público
    expect(await listarProfissionaisPorSite(site.id)).toHaveLength(0);
    expect(await listarProfissionaisPublico({ siteId: site.id })).toHaveLength(0);

    // Mas aparece em incluirExcluidos e mantém histórico na agenda
    const comExcluidas = await listarProfissionaisPorSite(site.id, { incluirExcluidos: true });
    expect(comExcluidas).toHaveLength(1);
    const historico = await listarAgendamentosPorSite(site.id);
    expect(historico).toHaveLength(1);
    expect(historico[0].profissional_nome).toBe('Clara');

    // Não pode mais receber novos agendamentos ou remarcações
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['corte'],
        inicioIso: spParaUtcDate(DATA_QUA, '16:00').toISOString(),
        nomeCliente: 'Nova',
        telefone: '11993335555',
        profissionalId: clara.codigo_publico,
        agora: AGORA_MANHA,
      }),
    ).rejects.toThrow();
  });

  it('(g) congela snapshot exato de comissão em centavos no status concluído, respeita override e limpa ao cancelar/reverter', async () => {
    // Arredondamento half-away-from-zero: R$ 33,33 * 15% = 4,9995 -> R$ 5,00 (500 centavos)
    expect(calcularComissaoCentavos(3333, 15)).toBe(500);
    expect(
      calcularSnapshotComissao({
        agendamento: {
          servicos: [{ id: 'coloracao', nome: 'Coloração', duracao_min: 60, intervalo_min: 0, preco: 33.33 }],
          preco_total: 33.33,
        },
        profissional: {
          comissao_percent: 15,
          servicos: [],
        },
      }).comissao_valor,
    ).toBe(5);

    const site = await criarSiteSalaoTeste({ slug: 'comissao-snapshot' });
    const sofia = await adicionarProf(site, {
      nome: 'Sofia',
      comissao_percent: 15,
      servicos: [
        { servico_id: 'coloracao', comissao_percent: null },
        { servico_id: 'corte', comissao_percent: 30 }, // override por serviço
      ],
    });

    const ag1 = await criarAgendamentoAdmin({
      siteId: site.id,
      servicoIds: ['coloracao'],
      inicioIso: spParaUtcDate(DATA_QUA, '09:00').toISOString(),
      nomeCliente: 'Cliente Coloração',
      telefone: '11991112222',
      profissionalId: sofia.id,
    });

    const ag2 = await criarAgendamentoAdmin({
      siteId: site.id,
      servicoIds: ['corte'],
      inicioIso: spParaUtcDate(DATA_QUA, '11:00').toISOString(),
      nomeCliente: 'Cliente Corte',
      telefone: '11991113333',
      profissionalId: sofia.id,
    });

    const ag1Concluido = await alterarStatusAgendamento(ag1.id, 'concluido');
    expect(ag1Concluido.valor_servico).toBe(33.33);
    expect(ag1Concluido.comissao_percent).toBe(15);
    expect(ag1Concluido.comissao_valor).toBe(5);
    expect(ag1Concluido.comissao_paga).toBe(false);

    const ag2Concluido = await alterarStatusAgendamento(ag2.id, 'concluido');
    expect(ag2Concluido.valor_servico).toBe(80);
    expect(ag2Concluido.comissao_percent).toBe(30); // override por serviço
    expect(ag2Concluido.comissao_valor).toBe(24);

    // Alterar comissao_percent da profissional depois NÃO altera snapshots já concluídos
    await atualizarProfissional(sofia.id, site.id, { comissao_percent: 50 });
    const aposEdicao = await listarAgendamentosPorSite(site.id);
    const ag1Apos = aposEdicao.find((a) => a.id === ag1.id)!;
    expect(ag1Apos.comissao_valor).toBe(5);
    expect(ag1Apos.comissao_percent).toBe(15);

    // Marcar ag1 como faltou/cancelado/confirmado limpa comissão
    const ag1Faltou = await alterarStatusAgendamento(ag1.id, 'faltou');
    expect(ag1Faltou.comissao_valor).toBeNull();
    expect(ag1Faltou.valor_servico).toBeNull();
    expect(ag1Faltou.comissao_percent).toBeNull();
    expect(ag1Faltou.comissao_paga).toBe(false);
  });

  it('(h) gera relatório mensal de comissões, marca como paga por site e neutraliza formula injection no CSV', async () => {
    const site = await criarSiteSalaoTeste({ slug: 'csv-seguro' });
    const prof = await adicionarProf(site, {
      nome: '=cmd|calc',
      comissao_percent: 25,
    });

    const ag = await criarAgendamentoAdmin({
      siteId: site.id,
      servicoIds: ['corte'],
      inicioIso: spParaUtcDate(DATA_QUA, '10:00').toISOString(),
      nomeCliente: '+1+1@SUM(A1)',
      telefone: '11994445555',
      profissionalId: prof.id,
    });
    await alterarStatusAgendamento(ag.id, 'concluido');

    await marcarComissaoPaga([ag.id], site.id, true);
    const ags = await listarAgendamentosPorSite(site.id);
    const profs = await listarProfissionaisPorSite(site.id);

    const rel = gerarRelatorioComissoesMensal({
      mesIso: '2026-12',
      agendamentos: ags,
      profissionais: profs,
    });
    expect(rel.total_concluidos).toBe(1);
    expect(rel.faturamento_total).toBe(80);
    expect(rel.comissao_total).toBe(20);
    expect(rel.comissao_paga_valor).toBe(20);
    expect(rel.comissao_pendente_valor).toBe(0);

    const csv = gerarCsvComissoes(rel);
    expect(csv).toContain("'=cmd|calc");
    expect(csv).toContain("'+1+1@SUM(A1)");
    expect(csv).not.toMatch(/^=cmd/m);
    expect(csv).not.toMatch(/,\+1\+1/);
  });

  it('(i) página pública /s/:slug oculta inativas/excluídas e não vaza UUID interno, comissões nem token_hash', async () => {
    const site = await criarSiteSalaoTeste({ slug: 'publico-seguro' });
    const ativa = await adicionarProf(site, {
      nome: 'Laura Ativa',
      especialidade: 'Colorista',
      comissao_percent: 42.5,
      ordem: 0,
    });
    const inativa = await adicionarProf(site, {
      nome: 'Oculta Inativa',
      ativo: false,
      comissao_percent: 33,
      ordem: 1,
    });

    const pubSite = await obterSitePublico(site.slug);
    expect(pubSite.encontrado).toBe(true);
    expect(pubSite.suspenso).toBe(false);
    if (!pubSite.encontrado || pubSite.suspenso || !pubSite.template_id || !pubSite.config) return;

    expect(pubSite.profissionais).toHaveLength(1);
    expect(pubSite.profissionais?.[0].nome).toBe('Laura Ativa');
    expect(pubSite.profissionais?.[0].codigo).toBe(ativa.codigo_publico);

    const jsonEquipe = JSON.stringify(pubSite.profissionais);
    expect(jsonEquipe).not.toContain(ativa.id);
    expect(jsonEquipe).not.toContain(inativa.id);
    expect(jsonEquipe).not.toContain('comissao');
    expect(jsonEquipe).not.toContain('42.5');
    expect(jsonEquipe).not.toContain('Oculta Inativa');

    const html = renderToStaticMarkup(
      <SiteRenderer
        siteId={pubSite.site_id!}
        siteSlug={site.slug}
        templateId={pubSite.template_id}
        config={pubSite.config}
        profissionais={pubSite.profissionais}
      />,
    );

    expect(html).toContain('Laura Ativa');
    expect(html).not.toContain('Oculta Inativa');
    expect(html).not.toContain(ativa.id);
    expect(html).not.toContain('comissao_percent');

    const htmlFluxo = renderToStaticMarkup(
      <SiteAgendamentoFluxo
        siteId={pubSite.site_id!}
        siteSlug={site.slug}
        config={pubSite.config}
        profissionais={pubSite.profissionais}
        modelo="salao"
      />,
    );
    expect(htmlFluxo).toContain('Agende seu horário');
    expect(htmlFluxo).not.toContain(ativa.id);

    const booked = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['corte'],
      inicioIso: spParaUtcDate(DATA_QUA, '10:00').toISOString(),
      nomeCliente: 'Renata',
      telefone: '11995556666',
      profissionalId: ativa.codigo_publico,
      agora: AGORA_MANHA,
    });
    expect(booked.agendamento.profissional_id).toBe(ativa.codigo_publico);
    expect(booked.agendamento.profissional_id).not.toBe(ativa.id);
    expect(booked.agendamento.token_hash).toBeUndefined();
    expect(booked.agendamento.comissao_valor).toBeUndefined();
  });

  it('(j) bloqueia acesso/agendamento cruzado (IDOR) entre sites distintos', async () => {
    const siteA = await criarSiteSalaoTeste({ slug: 'idor-a' });
    const siteB = await criarSiteSalaoTeste({ slug: 'idor-b' });
    const profA = await adicionarProf(siteA, { nome: 'Profissional Site A' });

    await expect(
      atualizarProfissional(profA.id, siteB.id, { nome: 'Invadida' }),
    ).rejects.toThrow();

    await expect(excluirProfissional(profA.id, siteB.id, AGORA_MANHA)).rejects.toThrow();

    await expect(
      criarAgendamentoPublico({
        slug: siteB.slug,
        servicoIds: ['corte'],
        inicioIso: spParaUtcDate(DATA_QUA, '10:00').toISOString(),
        nomeCliente: 'Teste IDOR',
        telefone: '11997778888',
        profissionalId: profA.codigo_publico,
        agora: AGORA_MANHA,
      }),
    ).rejects.toThrow();

    await expect(
      criarAgendamentoAdmin({
        siteId: siteB.id,
        servicoIds: ['corte'],
        inicioIso: spParaUtcDate(DATA_QUA, '10:00').toISOString(),
        nomeCliente: 'Teste IDOR Admin',
        telefone: '11997778889',
        profissionalId: profA.id,
      }),
    ).rejects.toThrow();
  });

  it('(k) valida segurança de mídia (bloqueia SVG disfarçado, contabiliza fotos da equipe nos 2 MB) e escapa XSS', async () => {
    // 1. SVG disfarçado de PNG é rejeitado pela inspeção de magic bytes
    const svgFake = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(identificarFormatoImagemPorBytes(svgFake)).toBeNull();

    // 2. Fotos da equipe contam para o limite de 2 MB do site
    const site = await criarSiteSalaoTeste({ slug: 'midia-xss' });
    const fotoGrandeFake = `data:image/png;base64,${'A'.repeat(2_000_000)}`;
    const resLimite = validarLimiteTotalSiteImagens(
      site.config,
      MAX_TOTAL_SITE_IMAGENS_BYTES - 500_000,
      null,
      undefined,
      [fotoGrandeFake],
    );
    expect(resLimite.valido).toBe(false);
    expect(resLimite.erro).toContain('2 MB');

    // 3. Payload XSS em nome e especialidade da profissional é escapado na renderização
    const xssNome = '<script>alert("xss")</script>';
    const xssEsp = '<img src=x onerror=alert(1)>';
    const profXss = await adicionarProf(site, {
      nome: xssNome,
      especialidade: xssEsp,
      foto_path: PNG_1X1_DATA_URL,
      foto_alt: 'Foto teste',
    });

    const pub = await obterSitePublico(site.slug);
    expect(pub.encontrado && !pub.suspenso).toBe(true);
    if (!pub.encontrado || pub.suspenso || !pub.template_id || !pub.config) return;

    const html = renderToStaticMarkup(
      <SiteRenderer
        siteId={pub.site_id!}
        siteSlug={site.slug}
        templateId={pub.template_id}
        config={pub.config}
        profissionais={pub.profissionais}
      />,
    );

    expect(html).not.toContain('<script>alert("xss")</script>');
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(profXss.nome).toBe(xssNome);
  });
});
