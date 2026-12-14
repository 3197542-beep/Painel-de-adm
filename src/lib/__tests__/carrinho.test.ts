import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  calcularTotaisCarrinho,
  chaveLinhaCarrinho,
  dataMinimaEntregaPedido,
  formatarDataEntregaPedido,
  lerCarrinhoSite,
  montarMensagemPedidoWhatsapp,
  salvarCarrinhoSite,
  validarDataEntregaPedido,
} from '../carrinho';
import { SiteCardapioCarrinho } from '../../sites/sections/SiteCardapioCarrinho';
import { SiteConfigSchema, clonarConfig } from '../../sites/schema';
import { clonarDefaultConfig } from '../../sites/templates';

describe('carrinho da lanchonete — adicionais com quantidade', () => {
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
    // Legado liga/desliga é convertido para adicionais com quantidade
    expect(lidos[0].adicionaisQtd).toEqual({ 'adic-ovo': 1, 'adic-queijo': 1 });
    expect(lidos[1].quantidade).toBe(1);
  });

  it('monta mensagem de pedido organizada para entrega e retirada', () => {
    const resumo = calcularTotaisCarrinho(
      [
        {
          id: 'pizza-calabresa',
          quantidade: 1,
          adicionais: ['adic-borda'],
          escolhas: { 'grupo-tamanho': ['tamanho-grande'] },
        },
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

describe('carrinho da lanchonete — combos, obrigatórios, desconto e mínimo', () => {
  const cfg = clonarDefaultConfig('restaurante');
  const comboCompleto = {
    id: 'combo-smash',
    quantidade: 1,
    adicionaisQtd: { 'adic-bacon': 2 },
    escolhas: {
      'grupo-batata': ['batata-200'],
      'grupo-bebida': ['suco-laranja'],
    },
    observacao: 'Sem cebola',
  };

  it('cobra preço promocional, soma escolhas/adicionais com quantidade e calcula desconto', () => {
    const resumo = calcularTotaisCarrinho([comboCompleto], cfg.servicos, 8, 'entrega', {
      pedidoMinimo: 20,
    });
    // Promo 29,90 + batata 200g 6,00 + suco 3,00 + 2x bacon 4,00 = 46,90
    expect(resumo.itens).toHaveLength(1);
    expect(resumo.itens[0].precoUnitario).toBe(46.9);
    expect(resumo.itens[0].desconto).toBe(10);
    expect(resumo.descontoTotal).toBe(10);
    expect(resumo.subtotal).toBe(46.9);
    expect(resumo.total).toBe(54.9);
    expect(resumo.abaixoDoMinimo).toBe(false);
    expect(resumo.itens[0].adicionais[0]).toMatchObject({ id: 'adic-bacon', quantidade: 2 });
    expect(resumo.itens[0].escolhas.map((e) => e.grupoTitulo)).toEqual([
      'Escolha sua batata frita',
      'Escolha seu refrigerante',
    ]);
  });

  it('grupo obrigatório sem escolha bloqueia a linha (não vende item incompleto)', () => {
    const semBebida = {
      ...comboCompleto,
      escolhas: { 'grupo-batata': ['batata-100'] },
    };
    const resumo = calcularTotaisCarrinho([semBebida], cfg.servicos, 8, 'entrega');
    expect(resumo.itens).toHaveLength(0);
    expect(resumo.total).toBe(0);

    const escolhaFantasma = {
      ...comboCompleto,
      escolhas: { 'grupo-batata': ['batata-100'], 'grupo-bebida': ['refri-fantasma'] },
    };
    expect(calcularTotaisCarrinho([escolhaFantasma], cfg.servicos, 8, 'entrega').itens).toHaveLength(0);
  });

  it('limita adicionais pelo máximo de cada um e pelo limite do item', () => {
    const resumo = calcularTotaisCarrinho(
      [
        {
          id: 'lanche-smash',
          quantidade: 1,
          adicionaisQtd: { 'adic-queijo': 10, 'adic-bacon': 10, 'adic-ovo': 10, 'adic-molho': 10 },
        },
      ],
      cfg.servicos,
      8,
      'retirada',
    );
    // Limite do item = 6 unidades, na ordem do config: queijo 3 + bacon 3
    const porId = Object.fromEntries(resumo.itens[0].adicionais.map((a) => [a.id, a.quantidade]));
    expect(porId).toEqual({ 'adic-queijo': 3, 'adic-bacon': 3 });
    expect(resumo.itens[0].precoUnitario).toBe(24.9 + 3 * 3 + 3 * 4);
  });

  it('pedido mínimo bloqueia entrega abaixo do valor e libera na retirada', () => {
    const soRefri = [{ id: 'bebida-refri', quantidade: 1 }];
    const entrega = calcularTotaisCarrinho(soRefri, cfg.servicos, 8, 'entrega', {
      pedidoMinimo: 20,
    });
    expect(entrega.abaixoDoMinimo).toBe(true);
    expect(entrega.faltaParaMinimo).toBe(13);

    const retirada = calcularTotaisCarrinho(soRefri, cfg.servicos, 8, 'retirada', {
      pedidoMinimo: 20,
    });
    expect(retirada.abaixoDoMinimo).toBe(false);
    expect(retirada.faltaParaMinimo).toBe(0);
  });

  it('monta mensagem completa: escolhas, adicionais com qtd, observação e economia', () => {
    const resumo = calcularTotaisCarrinho([comboCompleto], cfg.servicos, 8, 'entrega', {
      pedidoMinimo: 20,
    });
    const msg = montarMensagemPedidoWhatsapp({
      nomeRestaurante: 'Brasa Burger',
      resumo,
      nomeCliente: 'Maria',
      tipo: 'entrega',
      endereco: 'Rua A, 123 — Centro',
      formaPagamento: 'Pix',
    });
    expect(msg).toContain('1x Combo Smash da Casa — R$ 46,90');
    expect(msg).toContain('- Escolha sua batata frita: Batata frita 200g (+ R$ 6,00)');
    expect(msg).toContain('- Escolha seu refrigerante: Suco natural de laranja 400ml (+ R$ 3,00)');
    expect(msg).toContain('+ 2x Bacon crocante (R$ 4,00 cada)');
    expect(msg).toContain('Obs.: Sem cebola');
    expect(msg).toContain('Você economizou: R$ 10,00');
    expect(msg).toContain('Total: R$ 54,90');
  });

  it('schema preserva grupos/promoção/limites e clone é independente', () => {
    const parsed = SiteConfigSchema.parse(clonarDefaultConfig('restaurante'));
    const combo = parsed.servicos.find((s) => s.id === 'combo-smash');
    expect(combo?.precoPromocional).toBe(29.9);
    expect(combo?.adicionaisLimite).toBe(6);
    expect(combo?.gruposEscolha?.map((g) => g.id)).toEqual(['grupo-batata', 'grupo-bebida']);
    expect(combo?.gruposEscolha?.[0].opcoes[1].precoExtra).toBe(6);
    expect(parsed.restaurante?.pedidoMinimo).toBe(20);
    expect(parsed.servicos.length).toBeGreaterThan(12);

    const clone = clonarConfig(cfg);
    const comboClone = clone.servicos.find((s) => s.id === 'combo-smash');
    comboClone!.gruposEscolha![0].opcoes[0].nome = 'Mudou';
    expect(cfg.servicos.find((s) => s.id === 'combo-smash')?.gruposEscolha?.[0].opcoes[0].nome).not.toBe('Mudou');
  });
});

describe('data de entrega/retirada — confeitaria e floricultura', () => {
  const cfg = clonarDefaultConfig('restaurante');
  // 15:00 UTC = 12:00 em America/Sao_Paulo
  const agora = new Date('2026-12-14T15:00:00Z');
  const resumo = calcularTotaisCarrinho(
    [{ id: 'lanche-smash', quantidade: 1 }],
    cfg.servicos,
    8,
    'entrega',
  );
  const base = {
    nomeRestaurante: 'Doce Amor Confeitaria',
    resumo,
    nomeCliente: 'Maria',
    tipo: 'entrega' as const,
    endereco: 'Rua A, 123 — Centro',
    formaPagamento: 'Pix',
  };

  it('mensagem inclui data e hora com o rótulo do nicho; sem data, nada muda', () => {
    const comData = montarMensagemPedidoWhatsapp({
      ...base,
      dataEntrega: '2026-12-20',
      horaEntrega: '15:00',
      rotuloDataEntrega: 'Data da festa/entrega',
    });
    expect(comData).toContain('Data da festa/entrega: 20/12/2026 às 15:00');

    const soData = montarMensagemPedidoWhatsapp({ ...base, dataEntrega: '2026-12-20' });
    expect(soData).toContain('Data de entrega/retirada: 20/12/2026');
    expect(soData).not.toContain('às');

    const semData = montarMensagemPedidoWhatsapp(base);
    expect(semData).not.toContain('Data de entrega');
    expect(semData).toContain('Modalidade: Entrega (Rua A, 123 — Centro)');

    // Data impossível é omitida, nunca vai quebrada para o WhatsApp
    const invalida = montarMensagemPedidoWhatsapp({ ...base, dataEntrega: '2026-02-30' });
    expect(invalida).not.toContain('30/02');
    expect(formatarDataEntregaPedido('2026-02-30')).toBeNull();
    expect(formatarDataEntregaPedido('2026-12-20', '9:05')).toBe('20/12/2026 às 09:05');
  });

  it('validação leve: opcional, mas não aceita passado nem hora sem data', () => {
    expect(validarDataEntregaPedido('', '', agora).valido).toBe(true);
    expect(validarDataEntregaPedido(undefined, undefined, agora).valido).toBe(true);
    expect(validarDataEntregaPedido('2026-12-20', '15:00', agora).valido).toBe(true);
    expect(validarDataEntregaPedido('2026-12-14', '13:00', agora).valido).toBe(true);

    const passada = validarDataEntregaPedido('2026-12-13', '', agora);
    expect(passada.valido).toBe(false);
    expect(passada.erro).toContain('já passou');

    const horaPassada = validarDataEntregaPedido('2026-12-14', '11:00', agora);
    expect(horaPassada.valido).toBe(false);
    expect(horaPassada.erro).toContain('horário');

    expect(validarDataEntregaPedido('', '15:00', agora).valido).toBe(false);
    expect(validarDataEntregaPedido('2026-02-30', '', agora).valido).toBe(false);
    expect(dataMinimaEntregaPedido(agora)).toBe('2026-12-14');
  });
});

describe('SiteCardapioCarrinho — modalidade Mesa e padrões do restaurante', () => {
  const render = (permitirReservaMesa: boolean) => {
    const config = clonarDefaultConfig('restaurante');
    config.restaurante = { ...config.restaurante!, permitirReservaMesa };
    return renderToStaticMarkup(
      createElement(SiteCardapioCarrinho, {
        siteId: 'teste-mesa',
        config,
        itensCarrinho: [{ id: 'lanche-smash', quantidade: 1 }],
        onAlterarCarrinho: () => {},
      }),
    );
  };

  it('sem reserva de mesa: sem botão Mesa, sem seção de reserva, sem campo de data', () => {
    const html = render(false);
    expect(html).not.toContain('>Mesa<');
    expect(html).not.toContain('Reservar Mesa');
    expect(html).not.toContain('type="date"');
    // Padrões atuais do restaurante intactos
    expect(html).toContain('>Cardápio<');
    expect(html).toContain('Escolha seus pratos favoritos e monte seu pedido.');
    expect(html).toContain('placeholder="Buscar no cardápio..."');
    expect(html).toContain('placeholder="Troco, referência do endereço..."');
    expect(html).toContain('>Entrega<');
    expect(html).toContain('>Retirada<');
  });

  it('com reserva de mesa: botão Mesa e seção de reserva aparecem', () => {
    const html = render(true);
    expect(html).toContain('>Mesa<');
    expect(html).toContain('Reservar Mesa');
  });
});
