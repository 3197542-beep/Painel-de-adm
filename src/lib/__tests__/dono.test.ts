import { describe, expect, it } from 'vitest';
import {
  AGENDA_CONFIG_PADRAO,
  gerarHorariosLivresEquipe,
  spParaUtcDate,
  validarEscalaIntervaloProfissional,
} from '../agenda';
import {
  agruparPorDia,
  calcularFinanceiroDono,
  linkPainelDono,
  linkSitePublico,
  linkWhatsAppCliente,
  sessaoDonoValida,
  validarSenhaDono,
} from '../dono';
import type { SiteHorarioItem } from '../../sites/types';

const HORARIOS: SiteHorarioItem[] = [
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
  'Domingo',
].map((dia) => ({ dia, aberto: true, abre: '08:00', fecha: '19:00' }));

describe('painel do dono — senha, sessão e links', () => {
  it('valida senha mínima e limite do bcrypt', () => {
    expect(validarSenhaDono('123456789')).toMatch(/pelo menos 10/);
    expect(validarSenhaDono('1234567890')).toBeNull();
    expect(validarSenhaDono('a'.repeat(73))).toMatch(/longa demais/);
  });

  it('sessão só vale com token opaco e dentro da validade', () => {
    const agora = new Date('2026-12-16T15:00:00.000Z');
    const token = 'a'.repeat(64);
    expect(sessaoDonoValida(token, '2026-12-17T03:00:00.000Z', agora)).toBe(true);
    expect(sessaoDonoValida(token, '2026-12-16T14:00:00.000Z', agora)).toBe(false);
    expect(sessaoDonoValida('token-curto', '2026-12-17T03:00:00.000Z', agora)).toBe(false);
    expect(sessaoDonoValida(null, null, agora)).toBe(false);
  });

  it('monta links do dono e do site público', () => {
    expect(linkPainelDono('https://painel-de-adm.vercel.app/', 'barbearia-imperial')).toBe(
      'https://painel-de-adm.vercel.app/dono/barbearia-imperial',
    );
    expect(linkSitePublico('https://painel-de-adm.vercel.app', 'barbearia-imperial')).toBe(
      'https://painel-de-adm.vercel.app/s/barbearia-imperial',
    );
  });

  it('monta WhatsApp do cliente com e sem DDI', () => {
    expect(linkWhatsAppCliente('(31) 99999-8888')).toBe('https://wa.me/5531999998888');
    expect(linkWhatsAppCliente('5531999998888', 'Olá!')).toBe(
      'https://wa.me/5531999998888?text=Ol%C3%A1!',
    );
    expect(linkWhatsAppCliente('123')).toBeNull();
  });
});

describe('painel do dono — financeiro real', () => {
  it('separa recebido/previsto de hoje, semana e mês sem contar falta/cancelado', () => {
    const agora = spParaUtcDate('2026-12-16', '12:00'); // quarta-feira
    const financeiro = calcularFinanceiroDono(
      [
        {
          inicio: spParaUtcDate('2026-12-16', '09:00').toISOString(),
          status: 'concluido',
          preco_total: 55,
          valor_servico: 50,
        },
        {
          inicio: spParaUtcDate('2026-12-16', '14:00').toISOString(),
          status: 'confirmado',
          preco_total: 40,
        },
        {
          inicio: spParaUtcDate('2026-12-16', '15:00').toISOString(),
          status: 'faltou',
          preco_total: 90,
        },
        {
          inicio: spParaUtcDate('2026-12-14', '10:00').toISOString(), // segunda
          status: 'concluido',
          preco_total: 30,
          valor_servico: null,
        },
        {
          inicio: spParaUtcDate('2026-12-01', '10:00').toISOString(),
          status: 'confirmado',
          preco_total: 20,
        },
        {
          inicio: spParaUtcDate('2026-11-30', '10:00').toISOString(),
          status: 'concluido',
          preco_total: 999,
        },
      ],
      agora,
    );

    expect(financeiro.hoje).toEqual({
      recebido: 50,
      previsto: 40,
      concluidos: 1,
      confirmados: 1,
      ticket_medio: 50,
    });
    expect(financeiro.semana.recebido).toBe(80);
    expect(financeiro.semana.previsto).toBe(40);
    expect(financeiro.semana.ticket_medio).toBe(40);
    expect(financeiro.mes.recebido).toBe(80);
    expect(financeiro.mes.previsto).toBe(60);
  });

  it('agrupa agendamentos por dia em São Paulo', () => {
    const grupos = agruparPorDia([
      { id: 'b', inicio: spParaUtcDate('2026-12-17', '09:00').toISOString() },
      { id: 'a', inicio: spParaUtcDate('2026-12-16', '10:00').toISOString() },
      { id: 'c', inicio: spParaUtcDate('2026-12-16', '09:00').toISOString() },
    ]);
    expect(grupos.map((g) => g.dataIso)).toEqual(['2026-12-16', '2026-12-17']);
    expect(grupos[0].itens.map((i) => i.id)).toEqual(['c', 'a']);
  });
});

describe('painel do dono — bloqueio de horário/folga', () => {
  const bloqueioGeral = {
    id: 'folga-1',
    inicio: spParaUtcDate('2026-12-16', '10:00').toISOString(),
    fim: spParaUtcDate('2026-12-16', '11:00').toISOString(),
    profissional_codigo: null,
    motivo: 'Folga',
  };

  it('bloqueio do estabelecimento barra qualquer agendamento no intervalo', () => {
    const erro = validarEscalaIntervaloProfissional({
      horariosSalao: HORARIOS,
      agendaCfg: { pausas: [], dias_bloqueados: [], bloqueios_intervalos: [bloqueioGeral] },
      profissional: null,
      inicio: spParaUtcDate('2026-12-16', '10:30'),
      fim: spParaUtcDate('2026-12-16', '11:00'),
    });
    expect(erro).toMatch(/bloqueado pelo estabelecimento/);

    const livre = validarEscalaIntervaloProfissional({
      horariosSalao: HORARIOS,
      agendaCfg: { pausas: [], dias_bloqueados: [], bloqueios_intervalos: [bloqueioGeral] },
      profissional: null,
      inicio: spParaUtcDate('2026-12-16', '11:00'),
      fim: spParaUtcDate('2026-12-16', '11:30'),
    });
    expect(livre).toBeNull();
  });

  it('bloqueio de um profissional não barra outro', () => {
    const horariosProf = {
      usar_horario_salao: true,
      dias: [],
      pausas: [],
      dias_bloqueados: [],
    };
    const agendaCfg = {
      pausas: [],
      dias_bloqueados: [],
      bloqueios_intervalos: [{ ...bloqueioGeral, profissional_codigo: 'rafael' }],
    };
    const inicio = spParaUtcDate('2026-12-16', '10:00');
    const fim = spParaUtcDate('2026-12-16', '10:30');

    expect(
      validarEscalaIntervaloProfissional({
        horariosSalao: HORARIOS,
        agendaCfg,
        profissional: {
          id: 'prof-1',
          codigo_publico: 'rafael',
          ativo: true,
          excluido_em: null,
          horarios: horariosProf,
        },
        inicio,
        fim,
      }),
    ).toMatch(/bloqueado para este profissional/);

    expect(
      validarEscalaIntervaloProfissional({
        horariosSalao: HORARIOS,
        agendaCfg,
        profissional: {
          id: 'prof-2',
          codigo_publico: 'joao',
          ativo: true,
          excluido_em: null,
          horarios: horariosProf,
        },
        inicio,
        fim,
      }),
    ).toBeNull();
  });

  it('horários livres sem equipe somem dentro do bloqueio', () => {
    const resultado = gerarHorariosLivresEquipe({
      data: '2026-12-16',
      horariosSalao: HORARIOS,
      agendaCfg: {
        ...AGENDA_CONFIG_PADRAO,
        ativa: true,
        passo_min: 30,
        antecedencia_min: 0,
        limite_dias: 30,
        bloqueios_intervalos: [bloqueioGeral],
      },
      servicosSite: [
        {
          id: 'corte',
          nome: 'Corte',
          descricao: '',
          preco: 30,
          duracao_min: 30,
          intervalo_min: 0,
        },
      ],
      servicoIds: ['corte'],
      agendamentos: [],
      equipe: [],
      agora: spParaUtcDate('2026-12-16', '07:00'),
    });
    const horas = resultado.slots.map((s) => s.hora);
    expect(horas).toContain('09:30');
    expect(horas).not.toContain('10:00');
    expect(horas).not.toContain('10:30');
    expect(horas).toContain('11:00');
  });
});
