import { describe, expect, it } from 'vitest';
import {
  filtrarItensCardapio,
  percentualDescontoItem,
  precoEfetivoItem,
  precoUnitarioMontado,
  statusLoja,
  validarMontagemItem,
} from '../cardapio';
import { clonarDefaultConfig } from '../../sites/templates';
import type { SiteHorarioItem } from '../../sites/types';

describe('cardápio — busca, desconto, aberto/fechado e montagem', () => {
  const cfg = clonarDefaultConfig('restaurante');

  it('busca filtra por nome/descrição/categoria sem acento e com vários termos', () => {
    expect(filtrarItensCardapio(cfg.servicos, 'smash').map((i) => i.id)).toContain('combo-smash');
    expect(filtrarItensCardapio(cfg.servicos, 'PIZZA calabresa').map((i) => i.id)).toEqual([
      'pizza-calabresa',
    ]);
    expect(filtrarItensCardapio(cfg.servicos, 'porcoes').length).toBeGreaterThan(0);
    expect(filtrarItensCardapio(cfg.servicos, 'sushi')).toHaveLength(0);
    expect(filtrarItensCardapio(cfg.servicos, '')).toHaveLength(cfg.servicos.length);
  });

  it('preço efetivo usa promoção válida e percentual de desconto', () => {
    const combo = cfg.servicos.find((s) => s.id === 'combo-smash')!;
    expect(precoEfetivoItem(combo)).toBe(29.9);
    expect(percentualDescontoItem(combo)).toBe(25);

    const semPromo = cfg.servicos.find((s) => s.id === 'lanche-smash')!;
    expect(precoEfetivoItem(semPromo)).toBe(24.9);
    expect(percentualDescontoItem(semPromo)).toBe(0);

    // Promoção inválida (maior ou igual ao cheio) é ignorada
    expect(precoEfetivoItem({ ...combo, precoPromocional: 99 })).toBe(39.9);
    expect(precoEfetivoItem({ ...combo, preco: null })).toBeNull();
  });

  it('status aberto/fechado pelos horários em America/Sao_Paulo', () => {
    const horarios: SiteHorarioItem[] = [
      { dia: 'Segunda-feira', aberto: false, abre: '', fecha: '' },
      { dia: 'Terça-feira', aberto: true, abre: '18:00', fecha: '23:00' },
      { dia: 'Quarta-feira', aberto: true, abre: '18:00', fecha: '23:00' },
      { dia: 'Quinta-feira', aberto: true, abre: '18:00', fecha: '23:00' },
      { dia: 'Sexta-feira', aberto: true, abre: '18:00', fecha: '02:00' },
      { dia: 'Sábado', aberto: true, abre: '18:00', fecha: '23:30' },
      { dia: 'Domingo', aberto: true, abre: '18:00', fecha: '23:00' },
    ];
    // Terça 2026-12-15 19:00 em SP = 22:00 UTC
    expect(statusLoja(horarios, new Date('2026-12-15T22:00:00Z'))).toEqual({
      aberto: true,
      rotulo: 'Aberto · fecha às 23:00',
    });
    // Terça 12:00 em SP = 15:00 UTC
    expect(statusLoja(horarios, new Date('2026-12-15T15:00:00Z'))).toEqual({
      aberto: false,
      rotulo: 'Fechado · abre hoje às 18:00',
    });
    // Segunda 19:00 em SP (fechado) = 22:00 UTC
    expect(statusLoja(horarios, new Date('2026-12-14T22:00:00Z'))).toEqual({
      aberto: false,
      rotulo: 'Fechado · abre amanhã às 18:00',
    });
    // Sábado 01:00 em SP, ainda no expediente de sexta (fecha 02:00) = 04:00 UTC
    expect(statusLoja(horarios, new Date('2026-12-19T04:00:00Z'))).toEqual({
      aberto: true,
      rotulo: 'Aberto · fecha às 02:00',
    });
  });

  it('validarMontagemItem bloqueia obrigatório, limite de adicionais e observação longa', () => {
    const combo = cfg.servicos.find((s) => s.id === 'combo-smash')!;
    const incompleta = validarMontagemItem(combo, { adicionaisQtd: {}, escolhas: {} });
    expect(incompleta.valido).toBe(false);
    expect(incompleta.gruposPendentes).toEqual([
      'Escolha sua batata frita',
      'Escolha seu refrigerante',
    ]);

    const completa = validarMontagemItem(combo, {
      adicionaisQtd: { 'adic-bacon': 2 },
      escolhas: { 'grupo-batata': ['batata-100'], 'grupo-bebida': ['refri-cola'] },
      observacao: 'Sem cebola',
    });
    expect(completa.valido).toBe(true);

    const estourada = validarMontagemItem(combo, {
      adicionaisQtd: { 'adic-bacon': 3, 'adic-queijo': 3, 'adic-ovo': 2 },
      escolhas: { 'grupo-batata': ['batata-100'], 'grupo-bebida': ['refri-cola'] },
      observacao: 'x'.repeat(141),
    });
    expect(estourada.valido).toBe(false);
    expect(estourada.erros.length).toBeGreaterThanOrEqual(2);
  });

  it('preço unitário montado soma promoção + extras e ignora o que não está no config', () => {
    const combo = cfg.servicos.find((s) => s.id === 'combo-bacon')!;
    const preco = precoUnitarioMontado(combo, {
      adicionaisQtd: { 'adic-queijo': 2, 'adic-fantasma': 5 },
      escolhas: {
        'grupo-batata': ['batata-200'],
        'grupo-bebida': ['refri-guarana', 'refri-cola'],
      },
    });
    // Promo 34,90 + batata 200g 6,00 + bebida inclusa (só 1 escolha) + 2x queijo 3,00
    expect(preco).toBe(46.9);
  });
});
