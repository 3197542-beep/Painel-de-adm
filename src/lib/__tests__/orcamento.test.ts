import { describe, expect, it } from 'vitest';
import {
  formatarDataPreferencia,
  montarMensagemOrcamento,
  validarOrcamento,
} from '../orcamento';

describe('orçamento — mensagem de WhatsApp', () => {
  it('monta a mensagem completa só com os campos preenchidos', () => {
    const msg = montarMensagemOrcamento({
      nomeNegocio: 'Oficina do Zé',
      dados: {
        nome: 'Lucas Almeida',
        whatsapp: '(31) 99999-8888',
        servico: 'Freios: pastilhas e discos (a partir de R$ 220,00)',
        detalhe: 'Barulho ao frear e pedal baixo',
        camposExtras: [
          { rotulo: 'Veículo', valor: 'Gol 1.0 2018' },
          { rotulo: 'Placa', valor: '' },
        ],
        dataPreferencia: '2026-12-18',
        observacao: 'Só consigo deixar o carro de manhã',
      },
    });

    expect(msg).toContain('Olá! Quero pedir um orçamento na Oficina do Zé.');
    expect(msg).toContain('Nome: Lucas Almeida');
    expect(msg).toContain('Meu WhatsApp: (31) 99999-8888');
    expect(msg).toContain('Serviço/problema: Freios: pastilhas e discos');
    expect(msg).toContain('Detalhe: Barulho ao frear e pedal baixo');
    expect(msg).toContain('Veículo: Gol 1.0 2018');
    expect(msg).not.toContain('Placa');
    expect(msg).toContain('Data de preferência: 18/12/2026');
    expect(msg).toContain('Observação: Só consigo deixar o carro de manhã');
  });

  it('sem campos opcionais, não deixa linha vazia nem rótulo órfão', () => {
    const msg = montarMensagemOrcamento({
      nomeNegocio: 'Oficina do Zé',
      dados: { nome: 'Maria', servico: 'Outro problema / não sei o que é' },
    });

    expect(msg).not.toContain('Meu WhatsApp');
    expect(msg).not.toContain('Detalhe');
    expect(msg).not.toContain('Data de preferência');
    expect(msg).not.toContain('Observação');
    expect(msg).not.toMatch(/\n{3,}/);
  });

  it('limpa espaços repetidos e quebras de linha dos campos', () => {
    const msg = montarMensagemOrcamento({
      nomeNegocio: '  Oficina   do Zé ',
      dados: { nome: '  João\n  Silva ', servico: ' Troca   de óleo ' },
    });
    expect(msg).toContain('na Oficina do Zé.');
    expect(msg).toContain('Nome: João Silva');
    expect(msg).toContain('Serviço/problema: Troca de óleo');
  });
});

describe('orçamento — validação leve', () => {
  it('exige nome e serviço', () => {
    const erros = validarOrcamento({ nome: '', servico: '' });
    expect(erros.nome).toBeTruthy();
    expect(erros.servico).toBeTruthy();
  });

  it('aceita sem WhatsApp, mas rejeita WhatsApp incompleto', () => {
    expect(validarOrcamento({ nome: 'Ana', servico: 'Revisão' })).toEqual({});
    expect(
      validarOrcamento({ nome: 'Ana', servico: 'Revisão', whatsapp: '9999' }).whatsapp,
    ).toBeTruthy();
    expect(
      validarOrcamento({ nome: 'Ana', servico: 'Revisão', whatsapp: '(31) 99999-8888' }),
    ).toEqual({});
  });
});

describe('orçamento — data de preferência', () => {
  it('converte ISO para dd/mm/aaaa e preserva texto livre', () => {
    expect(formatarDataPreferencia('2026-01-05')).toBe('05/01/2026');
    expect(formatarDataPreferencia('semana que vem')).toBe('semana que vem');
    expect(formatarDataPreferencia('')).toBe('');
    expect(formatarDataPreferencia(undefined)).toBe('');
    expect(formatarDataPreferencia('2026-13-40')).toBe('2026-13-40');
  });
});
