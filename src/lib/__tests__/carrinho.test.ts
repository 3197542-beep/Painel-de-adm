import { beforeEach, describe, expect, it } from 'vitest';
import {
  calcularTotaisCarrinho,
  chaveLinhaCarrinho,
  lerCarrinhoSite,
  montarMensagemPedidoWhatsapp,
  salvarCarrinhoSite,
} from '../carrinho';
import { SiteConfigSchema, clonarConfig } from '../../sites/schema';
import { clonarDefaultConfig } from '../../sites/templates';

describe('carrinho da lanchonete — adicionais liga/desliga', () => {
  const cfg = clonarDefaultConfig('restaurante');

  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, String(v)),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
      },
      configurable: true,
      writable: true,
    });
  });

  it('soma adicionais ao preço unitário usando só valores do config', () => {
    const resumo = calcularTotaisCarrinho(
      [{ id: 'lanche-smash', quantidade: 2, adicionais: ['adic-bacon', 'adic-queijo'] }],
      cfg.servicos,
      8,
      'entrega',
    );
    // Smash 24,90 + bacon 4,00 + queijo 3,00 = 31,90 por unidade
    expect(resumo.itens[0].precoUnitario).toBe(31.9);
    expect(resumo.subtotal).toBe(63.8);
    expect(resumo.taxaEntrega).toBe(8);
    expect(resumo.total).toBe(71.8);
    expect(resumo.itens[0].adicionais.map((a) => a.nome)).toEqual([
      'Queijo extra',
      'Bacon crocante',
    ]);
  });

  it('mesmo item com adicionais diferentes vira linhas separadas; retirada não cobra taxa', () => {
    const resumo = calcularTotaisCarrinho(
      [
        { id: 'lanche-smash', quantidade: 1, adicionais: ['adic-bacon'] },
        { id: 'lanche-smash', quantidade: 1 },
        { id: 'bebida-refri', quantidade: 1 },
      ],
      cfg.servicos,
      8,
      'retirada',
    );
    expect(resumo.itens).toHaveLength(3);
    expect(resumo.taxaEntrega).toBe(0);
    expect(resumo.total).toBe(28.9 + 24.9 + 7);
    expect(chaveLinhaCarrinho('lanche-smash', ['adic-bacon'])).not.toBe(
      chaveLinhaCarrinho('lanche-smash'),
    );
  });

  it('ignora adicional inexistente ou de outro item (sem preço adulterado)', () => {
    const resumo = calcularTotaisCarrinho(
      [
        {
          id: 'lanche-smash',
          quantidade: 1,
          adicionais: ['adic-fantasma', 'adic-borda'],
        },
      ],
      cfg.servicos,
      8,
      'retirada',
    );
    expect(resumo.itens[0].adicionais).toHaveLength(0);
    expect(resumo.itens[0].precoUnitario).toBe(24.9);
  });

  it('persiste e consolida linhas iguais no sessionStorage', () => {
    salvarCarrinhoSite('lanche-teste', [
      { id: 'lanche-bacon', quantidade: 1, adicionais: ['adic-ovo', 'adic-queijo'] },
      { id: 'lanche-bacon', quantidade: 2, adicionais: ['adic-queijo', 'adic-ovo'] },
      { id: 'lanche-bacon', quantidade: 1 },
    ]);
    const lidos = lerCarrinhoSite('lanche-teste');
    expect(lidos).toHaveLength(2);
    expect(lidos[0].quantidade).toBe(3);
    expect(lidos[0].adicionais).toEqual(['adic-ovo', 'adic-queijo']);
    expect(lidos[1].quantidade).toBe(1);
  });

  it('monta mensagem de pedido organizada para entrega e retirada', () => {
    const resumo = calcularTotaisCarrinho(
      [
        { id: 'pizza-calabresa', quantidade: 1, adicionais: ['adic-borda'] },
        { id: 'bebida-milkshake', quantidade: 2 },
      ],
      cfg.servicos,
      8,
      'entrega',
    );
    const msgEntrega = montarMensagemPedidoWhatsapp({
      nomeRestaurante: 'Brasa Burger',
      resumo,
      nomeCliente: 'Maria',
      tipo: 'entrega',
      endereco: 'Rua A, 123 — Centro',
      formaPagamento: 'Pix',
      observacao: 'Sem cebola',
    });
    expect(msgEntrega).toContain('Novo pedido — Brasa Burger');
    expect(msgEntrega).toContain('Modalidade: Entrega (Rua A, 123 — Centro)');
    expect(msgEntrega).toContain('1x Pizza Calabresa — R$ 57,90');
    expect(msgEntrega).toContain('+ Borda recheada de catupiry (R$ 8,00 cada)');
    expect(msgEntrega).toContain('2x Milkshake de Chocolate — R$ 36,00');
    expect(msgEntrega).toContain('Taxa de entrega: R$ 8,00');
    expect(msgEntrega).toContain('Total: R$ 101,90');
    expect(msgEntrega).toContain('Obs.: Sem cebola');

    const resumoRetirada = calcularTotaisCarrinho(
      [{ id: 'lanche-frango', quantidade: 1 }],
      cfg.servicos,
      8,
      'retirada',
    );
    const msgRetirada = montarMensagemPedidoWhatsapp({
      nomeRestaurante: 'Brasa Burger',
      resumo: resumoRetirada,
      nomeCliente: 'João',
      tipo: 'retirada',
      endereco: '',
      formaPagamento: 'Dinheiro',
    });
    expect(msgRetirada).toContain('Modalidade: Retirada no balcão');
    expect(msgRetirada).not.toContain('Taxa de entrega');
    expect(msgRetirada).toContain('Total: R$ 27,90');
  });

  it('schema preserva adicionais e clone é independente; config antigo sem adicionais continua válido', () => {
    const parsed = SiteConfigSchema.parse(clonarDefaultConfig('restaurante'));
    const smash = parsed.servicos.find((s) => s.id === 'lanche-smash');
    expect(smash?.adicionais?.map((a) => a.id)).toContain('adic-bacon');

    const clone = clonarConfig(cfg);
    clone.servicos[0].adicionais![0].preco = 999;
    expect(cfg.servicos[0].adicionais![0].preco).not.toBe(999);

    const antigo = clonarDefaultConfig('barbearia');
    expect(SiteConfigSchema.safeParse(antigo).success).toBe(true);
  });
});
