import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  calcularTotaisCarrinho,
  chaveLinhaCarrinho,
  lerCarrinhoSite,
  limparCarrinhoSite,
  montarMensagemPedidoWhatsapp,
  salvarCarrinhoSite,
} from '../../lib/carrinho';
import { resolverSrcImagemSite } from '../../lib/midia';
import { aplicarMascaraWhatsApp, extrairDigitos } from '../../lib/metricas';
import { linkWhatsappSite } from '../schema';
import type { CarrinhoItemArmazenado, SiteConfig, SiteServicoItem } from '../types';
import { formatarPrecoSite } from '../templates/shared';

export function SiteCardapioCarrinho({
  siteId,
  config,
  itensCarrinho,
  onAlterarCarrinho,
}: {
  siteId: string;
  config: SiteConfig;
  itensCarrinho: CarrinhoItemArmazenado[];
  onAlterarCarrinho: (proximos: CarrinhoItemArmazenado[]) => void;
}) {
  const restCfg = config.restaurante ?? {
    taxaEntrega: 10,
    categorias: ['Lanches', 'Pizzas', 'Porções', 'Bebidas', 'Sobremesas'],
    formasPagamento: ['Pix', 'Cartão na entrega', 'Dinheiro'],
    tempoEstimado: '30 a 45 min',
    permitirReservaMesa: true,
  };

  const categoriasDisponiveis = useMemo(() => {
    const set = new Set<string>(['Todos']);
    for (const c of restCfg.categorias ?? []) {
      if (c.trim()) set.add(c.trim());
    }
    for (const s of config.servicos) {
      if (s.categoria?.trim()) set.add(s.categoria.trim());
    }
    return Array.from(set);
  }, [config.servicos, restCfg.categorias]);

  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('Todos');
  const [tipoPedido, setTipoPedido] = useState<'entrega' | 'retirada' | 'mesa'>('entrega');
  const [nomeCliente, setNomeCliente] = useState('');
  const [enderecoEntrega, setEnderecoEntrega] = useState('');
  const [formaPagamento, setFormaPagamento] = useState(
    restCfg.formasPagamento?.[0] ?? 'Pix',
  );
  const [observacaoPedido, setObservacaoPedido] = useState('');
  const [erroPedido, setErroPedido] = useState<string | null>(null);
  const [produtoAberto, setProdutoAberto] = useState<SiteServicoItem | null>(null);
  const [adicionaisSel, setAdicionaisSel] = useState<string[]>([]);
  const [qtdModal, setQtdModal] = useState(1);

  useEffect(() => {
    if (!produtoAberto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProdutoAberto(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [produtoAberto]);

  const abrirProduto = (item: SiteServicoItem) => {
    setProdutoAberto(item);
    setAdicionaisSel([]);
    setQtdModal(1);
  };
  const [pedidoGeradoUrl, setPedidoGeradoUrl] = useState<string | null>(null);

  // Formulário de Reserva de Mesa
  const [resNome, setResNome] = useState('');
  const [resTelefone, setResTelefone] = useState('');
  const [resData, setResData] = useState('');
  const [resHora, setResHora] = useState('20:00');
  const [resPessoas, setResPessoas] = useState('2');
  const [resErro, setResErro] = useState<string | null>(null);

  useEffect(() => {
    if (!categoriasDisponiveis.includes(categoriaAtiva)) {
      setCategoriaAtiva('Todos');
    }
  }, [categoriaAtiva, categoriasDisponiveis]);

  const itensFiltrados = useMemo(() => {
    if (categoriaAtiva === 'Todos') return config.servicos;
    return config.servicos.filter(
      (s) => (s.categoria ?? '').trim().toLowerCase() === categoriaAtiva.toLowerCase(),
    );
  }, [categoriaAtiva, config.servicos]);

  const resumo = useMemo(
    () =>
      calcularTotaisCarrinho(
        itensCarrinho,
        config.servicos,
        restCfg.taxaEntrega ?? 0,
        tipoPedido,
      ),
    [config.servicos, itensCarrinho, restCfg.taxaEntrega, tipoPedido],
  );

  const adicionarItem = (id: string, adicionais: string[] = [], qtd = 1) => {
    setErroPedido(null);
    setPedidoGeradoUrl(null);
    const chave = chaveLinhaCarrinho(id, adicionais);
    const existente = itensCarrinho.find(
      (i) => chaveLinhaCarrinho(i.id, i.adicionais ?? []) === chave,
    );
    const proximos = existente
      ? itensCarrinho.map((i) =>
          chaveLinhaCarrinho(i.id, i.adicionais ?? []) === chave
            ? { ...i, quantidade: Math.min(99, i.quantidade + qtd) }
            : i,
        )
      : [
          ...itensCarrinho,
          { id, quantidade: Math.min(99, qtd), ...(adicionais.length ? { adicionais } : {}) },
        ];
    salvarCarrinhoSite(siteId, proximos);
    onAlterarCarrinho(proximos);
  };

  const alterarQuantidade = (chave: string, delta: number) => {
    setErroPedido(null);
    setPedidoGeradoUrl(null);
    const proximos = itensCarrinho
      .map((i) =>
        chaveLinhaCarrinho(i.id, i.adicionais ?? []) === chave
          ? { ...i, quantidade: Math.min(99, i.quantidade + delta) }
          : i,
      )
      .filter((i) => i.quantidade > 0);
    salvarCarrinhoSite(siteId, proximos);
    onAlterarCarrinho(proximos);
  };

  const removerItem = (chave: string) => {
    setPedidoGeradoUrl(null);
    const proximos = itensCarrinho.filter(
      (i) => chaveLinhaCarrinho(i.id, i.adicionais ?? []) !== chave,
    );
    salvarCarrinhoSite(siteId, proximos);
    onAlterarCarrinho(proximos);
  };

  const limparTudo = () => {
    setPedidoGeradoUrl(null);
    limparCarrinhoSite(siteId);
    onAlterarCarrinho([]);
  };

  const urlPedidoWhatsapp = useMemo(() => {
    if (resumo.itens.length === 0) return null;
    if (!nomeCliente.trim()) return null;
    if (tipoPedido === 'entrega' && !enderecoEntrega.trim()) return null;

    const msg = montarMensagemPedidoWhatsapp({
      nomeRestaurante: config.nomeNegocio,
      resumo,
      nomeCliente,
      tipo: tipoPedido,
      endereco: enderecoEntrega,
      formaPagamento,
      observacao: observacaoPedido,
    });
    return linkWhatsappSite(config.whatsapp, msg);
  }, [
    config.nomeNegocio,
    config.whatsapp,
    enderecoEntrega,
    formaPagamento,
    nomeCliente,
    observacaoPedido,
    resumo,
    tipoPedido,
  ]);

  const handleValidarPedido = (e: React.FormEvent) => {
    e.preventDefault();
    setErroPedido(null);

    if (resumo.itens.length === 0) {
      setErroPedido('Adicione pelo menos um item do cardápio antes de finalizar.');
      return;
    }
    if (!nomeCliente.trim()) {
      setErroPedido('Informe seu nome para o pedido.');
      return;
    }
    if (tipoPedido === 'entrega' && !enderecoEntrega.trim()) {
      setErroPedido('Informe o endereço completo para entrega.');
      return;
    }
    if (!urlPedidoWhatsapp) {
      setErroPedido('Número de WhatsApp do restaurante não configurado.');
      return;
    }
    setPedidoGeradoUrl(urlPedidoWhatsapp);
  };

  const urlReservaWhatsapp = useMemo(() => {
    if (!resNome.trim() || !resData) return null;
    const msg = [
      `Reserva de Mesa — ${config.nomeNegocio}`,
      `Nome: ${resNome.trim()}`,
      resTelefone ? `Telefone: ${aplicarMascaraWhatsApp(resTelefone)}` : '',
      `Data: ${resData}`,
      `Horário: ${resHora}`,
      `Pessoas: ${resPessoas}`,
    ]
      .filter(Boolean)
      .join('\n');
    return linkWhatsappSite(config.whatsapp, msg);
  }, [config.nomeNegocio, config.whatsapp, resData, resHora, resNome, resPessoas, resTelefone]);

  if (config.secoes?.cardapio === false) {
    return null;
  }

  return (
    <>
      <section id="cardapio" className="vw-site-section">
        <div className="vw-site-container">
          <div className="vw-site-sec-head">
            <h2 className="vw-site-sec-title">Cardápio</h2>
            <p className="vw-site-sec-sub">Escolha seus pratos favoritos e monte seu pedido.</p>
          </div>

          {categoriasDisponiveis.length > 1 && (
            <div className="vw-site-cat-tabs" role="tablist" aria-label="Categorias do cardápio">
              {categoriasDisponiveis.map((cat) => {
                const ativa = categoriaAtiva === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={ativa}
                    onClick={() => setCategoriaAtiva(cat)}
                    className={`vw-site-cat-tab ${ativa ? 'vw-site-cat-tab-active' : ''}`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          <div className="vw-site-cardapio-layout">
            {/* Lista de pratos */}
            <div className="vw-site-cardapio-grid">
              {itensFiltrados.length === 0 ? (
                <div className="vw-site-card vw-site-empty-card">
                  Nenhum item disponível nesta categoria.
                </div>
              ) : (
                itensFiltrados.map((item, idx) => {
                  const fotoSrc = resolverSrcImagemSite(item.foto);
                  const esgotado = item.esgotado === true;
                  const qtdNoCarrinho = itensCarrinho
                    .filter((c) => c.id === item.id)
                    .reduce((acc, c) => acc + c.quantidade, 0);
                  const temAdicionais = (item.adicionais?.length ?? 0) > 0;

                  return (
                    <article
                      key={`${item.id}-${idx}`}
                      className={`vw-site-card vw-site-dish-card ${
                        esgotado ? 'vw-site-dish-esgotado' : ''
                      }`}
                    >
                      <div className="vw-site-srv-media">
                        {fotoSrc ? (
                          <img
                            src={fotoSrc}
                            alt={item.fotoAlt || item.nome}
                            width={400}
                            height={250}
                            loading="lazy"
                            decoding="async"
                            className="vw-site-srv-img"
                          />
                        ) : (
                          <div className="vw-site-srv-fallback" aria-hidden="true">
                            <UtensilsCrossed className="vw-site-icon-lg vw-site-accent-icon" />
                          </div>
                        )}
                        {item.categoria && (
                          <span className="vw-site-srv-cat-tag">{item.categoria}</span>
                        )}
                        {esgotado && (
                          <span className="vw-site-esgotado-badge">Esgotado</span>
                        )}
                      </div>

                      <div className="vw-site-dish-body">
                        <h3 className="vw-site-service-title">{item.nome}</h3>
                        {item.descricao && <p className="vw-site-service-desc">{item.descricao}</p>}
                        <p className="vw-site-dish-price vw-site-tabular">
                          {formatarPrecoSite(item.preco)}
                          {temAdicionais && (
                            <span className="vw-site-dish-adicionais-hint"> · monte do seu jeito</span>
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={esgotado || item.preco === null}
                        onClick={() =>
                          temAdicionais ? abrirProduto(item) : adicionarItem(item.id)
                        }
                        className="vw-site-btn vw-site-btn-accent vw-site-btn-full"
                        aria-label={
                          temAdicionais
                            ? `Montar ${item.nome} com adicionais`
                            : `Adicionar ${item.nome} ao pedido`
                        }
                      >
                        {esgotado
                          ? 'Indisponível'
                          : temAdicionais
                            ? qtdNoCarrinho > 0
                              ? `Montar + (${qtdNoCarrinho} no pedido)`
                              : 'Montar do meu jeito +'
                            : qtdNoCarrinho > 0
                              ? `Adicionar + (${qtdNoCarrinho})`
                              : 'Adicionar +'}
                      </button>
                    </article>
                  );
                })
              )}
            </div>

            {/* Painel lateral / inferior "Seu Pedido" */}
            <aside id="seu-pedido" className="vw-site-card vw-site-cart-panel" aria-label="Seu Pedido">
              <div className="vw-site-cart-head">
                <h3 className="vw-site-cart-title">
                  <ShoppingBag className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                  <span>Seu Pedido</span>
                </h3>
                {resumo.itens.length > 0 && (
                  <button type="button" onClick={limparTudo} className="vw-site-cart-clear">
                    Limpar
                  </button>
                )}
              </div>

              {resumo.itens.length === 0 ? (
                <p className="vw-site-sec-sub">
                  Seu pedido está vazio. Clique em “Adicionar +” nos pratos do cardápio.
                </p>
              ) : (
                <>
                  <ul className="vw-site-cart-list">
                    {resumo.itens.map((entry) => {
                      const fotoSrc = resolverSrcImagemSite(entry.servico.foto);
                      return (
                        <li key={entry.chave} className="vw-site-cart-item">
                          <div className="vw-site-cart-thumb">
                            {fotoSrc ? (
                              <img
                                src={fotoSrc}
                                alt={entry.servico.fotoAlt || entry.servico.nome}
                                width={48}
                                height={48}
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <UtensilsCrossed className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                            )}
                          </div>

                          <div className="vw-site-cart-info">
                            <strong>{entry.servico.nome}</strong>
                            {entry.adicionais.length > 0 && (
                              <span className="vw-site-cart-adicionais">
                                {entry.adicionais.map((a) => `+ ${a.nome}`).join(' · ')}
                              </span>
                            )}
                            <span className="vw-site-tabular">
                              {formatarPrecoSite(entry.subtotal)}
                            </span>

                            <div className="vw-site-cart-qty">
                              <button
                                type="button"
                                onClick={() => alterarQuantidade(entry.chave, -1)}
                                aria-label={`Diminuir quantidade de ${entry.servico.nome}`}
                                className="vw-site-qty-btn"
                              >
                                <Minus className="vw-site-icon-xs" aria-hidden="true" />
                              </button>
                              <span className="vw-site-tabular">{entry.quantidade}</span>
                              <button
                                type="button"
                                onClick={() => alterarQuantidade(entry.chave, 1)}
                                aria-label={`Aumentar quantidade de ${entry.servico.nome}`}
                                className="vw-site-qty-btn"
                              >
                                <Plus className="vw-site-icon-xs" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removerItem(entry.chave)}
                                aria-label={`Remover ${entry.servico.nome}`}
                                className="vw-site-qty-remove"
                              >
                                <Trash2 className="vw-site-icon-xs" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <dl className="vw-site-cart-totals vw-site-tabular">
                    <div>
                      <dt>Subtotal</dt>
                      <dd>{formatarPrecoSite(resumo.subtotal)}</dd>
                    </div>
                    {tipoPedido === 'entrega' && (
                      <div>
                        <dt>Entrega</dt>
                        <dd>{formatarPrecoSite(resumo.taxaEntrega)}</dd>
                      </div>
                    )}
                    <div className="vw-site-cart-total-row">
                      <dt>Total</dt>
                      <dd>{formatarPrecoSite(resumo.total)}</dd>
                    </div>
                  </dl>

                  {restCfg.tempoEstimado && (
                    <p className="vw-site-cart-eta">
                      <Clock className="vw-site-icon" aria-hidden="true" />
                      <span>Entrega estimada: {restCfg.tempoEstimado}</span>
                    </p>
                  )}

                  <form onSubmit={handleValidarPedido} className="vw-site-cart-checkout">
                    <div>
                      <label className="vw-site-agenda-label" htmlFor={`ped-nome-${siteId}`}>
                        Seu Nome *
                      </label>
                      <input
                        id={`ped-nome-${siteId}`}
                        type="text"
                        maxLength={80}
                        value={nomeCliente}
                        onChange={(e) => setNomeCliente(e.target.value)}
                        placeholder="Nome completo"
                        className="vw-site-input"
                      />
                    </div>

                    <div className="vw-site-pedido-tipos">
                      {(['entrega', 'retirada', 'mesa'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTipoPedido(t)}
                          className={`vw-site-cat-tab ${tipoPedido === t ? 'vw-site-cat-tab-active' : ''}`}
                        >
                          {t === 'entrega' ? 'Entrega' : t === 'retirada' ? 'Retirada' : 'Mesa'}
                        </button>
                      ))}
                    </div>

                    {tipoPedido === 'entrega' && (
                      <div>
                        <label className="vw-site-agenda-label" htmlFor={`ped-end-${siteId}`}>
                          Endereço de Entrega *
                        </label>
                        <input
                          id={`ped-end-${siteId}`}
                          type="text"
                          maxLength={220}
                          value={enderecoEntrega}
                          onChange={(e) => setEnderecoEntrega(e.target.value)}
                          placeholder="Rua, número, bairro e complemento"
                          className="vw-site-input"
                        />
                      </div>
                    )}

                    <div>
                      <label className="vw-site-agenda-label" htmlFor={`ped-pag-${siteId}`}>
                        Forma de Pagamento
                      </label>
                      <select
                        id={`ped-pag-${siteId}`}
                        value={formaPagamento}
                        onChange={(e) => setFormaPagamento(e.target.value)}
                        className="vw-site-input"
                      >
                        {(restCfg.formasPagamento.length > 0
                          ? restCfg.formasPagamento
                          : ['Pix', 'Cartão na entrega', 'Dinheiro']
                        ).map((fp) => (
                          <option key={fp} value={fp}>
                            {fp}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="vw-site-agenda-label" htmlFor={`ped-obs-${siteId}`}>
                        Observação (opcional)
                      </label>
                      <input
                        id={`ped-obs-${siteId}`}
                        type="text"
                        maxLength={180}
                        value={observacaoPedido}
                        onChange={(e) => setObservacaoPedido(e.target.value)}
                        placeholder="Ponto da carne, sem cebola..."
                        className="vw-site-input"
                      />
                    </div>

                    {erroPedido && <p className="vw-site-agenda-error">{erroPedido}</p>}

                    {urlPedidoWhatsapp ? (
                      <a
                        href={urlPedidoWhatsapp}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="vw-site-btn vw-site-btn-accent vw-site-btn-lg"
                      >
                        <MessageCircle className="vw-site-icon" aria-hidden="true" />
                        <span>Finalizar Pedido →</span>
                      </a>
                    ) : (
                      <button
                        type="submit"
                        className="vw-site-btn vw-site-btn-accent vw-site-btn-lg"
                      >
                        <span>Finalizar Pedido →</span>
                      </button>
                    )}

                    {pedidoGeradoUrl && (
                      <a
                        href={pedidoGeradoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="vw-site-btn vw-site-btn-secondary vw-site-btn-lg"
                      >
                        Abrir pedido no WhatsApp
                      </a>
                    )}
                  </form>
                </>
              )}
            </aside>
          </div>
        </div>
      </section>

      {resumo.itens.length > 0 && (
        <a href="#seu-pedido" className="vw-site-cart-bar" aria-label="Ver seu pedido">
          <span className="vw-site-cart-bar-info">
            <ShoppingBag className="vw-site-icon" aria-hidden="true" />
            {resumo.quantidadeTotal} {resumo.quantidadeTotal === 1 ? 'item' : 'itens'}
          </span>
          <strong className="vw-site-tabular">{formatarPrecoSite(resumo.total)}</strong>
          <span>Ver pedido</span>
        </a>
      )}

      {produtoAberto && (
        <div
          className="vw-site-produto-overlay"
          role="presentation"
          onClick={() => setProdutoAberto(null)}
        >
          <div
            className="vw-site-produto-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Montar ${produtoAberto.nome}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="vw-site-produto-fechar"
              aria-label="Fechar"
              onClick={() => setProdutoAberto(null)}
              autoFocus
            >
              <X className="vw-site-icon" aria-hidden="true" />
            </button>
            {resolverSrcImagemSite(produtoAberto.foto) && (
              <img
                src={resolverSrcImagemSite(produtoAberto.foto) as string}
                alt={produtoAberto.fotoAlt || produtoAberto.nome}
                width={800}
                height={500}
                className="vw-site-produto-foto"
              />
            )}
            <div className="vw-site-produto-corpo">
              <h3 className="vw-site-produto-nome">{produtoAberto.nome}</h3>
              {produtoAberto.descricao && (
                <p className="vw-site-service-desc">{produtoAberto.descricao}</p>
              )}
              <p className="vw-site-dish-price vw-site-tabular">
                {formatarPrecoSite(produtoAberto.preco)}
              </p>

              {(produtoAberto.adicionais?.length ?? 0) > 0 && (
                <fieldset className="vw-site-adicionais">
                  <legend>Adicionais</legend>
                  {produtoAberto.adicionais!.map((adic) => {
                    const ligado = adicionaisSel.includes(adic.id);
                    return (
                      <button
                        key={adic.id}
                        type="button"
                        role="switch"
                        aria-checked={ligado}
                        aria-label={`${adic.nome}, mais ${formatarPrecoSite(adic.preco)}`}
                        className={`vw-site-adicional ${ligado ? 'vw-site-adicional-on' : ''}`}
                        onClick={() =>
                          setAdicionaisSel((atual) =>
                            ligado
                              ? atual.filter((x) => x !== adic.id)
                              : [...atual, adic.id],
                          )
                        }
                      >
                        <span className="vw-site-adicional-nome">{adic.nome}</span>
                        <span className="vw-site-tabular">+ {formatarPrecoSite(adic.preco)}</span>
                        <span className="vw-site-switch" aria-hidden="true">
                          <span className="vw-site-switch-bola" />
                        </span>
                      </button>
                    );
                  })}
                </fieldset>
              )}

              <div className="vw-site-produto-acoes">
                <div className="vw-site-cart-qty vw-site-produto-qty">
                  <button
                    type="button"
                    className="vw-site-qty-btn"
                    aria-label="Diminuir quantidade"
                    onClick={() => setQtdModal((q) => Math.max(1, q - 1))}
                  >
                    <Minus className="vw-site-icon-xs" aria-hidden="true" />
                  </button>
                  <span className="vw-site-tabular" aria-live="polite">{qtdModal}</span>
                  <button
                    type="button"
                    className="vw-site-qty-btn"
                    aria-label="Aumentar quantidade"
                    onClick={() => setQtdModal((q) => Math.min(99, q + 1))}
                  >
                    <Plus className="vw-site-icon-xs" aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  className="vw-site-btn vw-site-btn-accent vw-site-produto-add"
                  onClick={() => {
                    adicionarItem(produtoAberto.id, adicionaisSel, qtdModal);
                    setProdutoAberto(null);
                  }}
                >
                  Adicionar ·{' '}
                  <span className="vw-site-tabular">
                    {formatarPrecoSite(
                      ((produtoAberto.preco ?? 0) +
                        (produtoAberto.adicionais ?? [])
                          .filter((a) => adicionaisSel.includes(a.id))
                          .reduce((acc, a) => acc + a.preco, 0)) *
                        qtdModal,
                    )}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {restCfg.permitirReservaMesa !== false && (
        <section id="reserva-mesa" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-card vw-site-agenda-box">
              <div className="vw-site-sec-head">
                <h2 className="vw-site-sec-title vw-site-sec-title-flex">
                  <Calendar className="vw-site-icon-lg vw-site-accent-icon" aria-hidden="true" />
                  <span>Reservar Mesa</span>
                </h2>
                <p className="vw-site-sec-sub">
                  Garanta seu lugar com confirmação rápida pelo WhatsApp do restaurante.
                </p>
              </div>

              <div className="vw-site-reserva-grid">
                <div>
                  <label className="vw-site-agenda-label" htmlFor={`res-nome-${siteId}`}>
                    Seu Nome *
                  </label>
                  <input
                    id={`res-nome-${siteId}`}
                    type="text"
                    maxLength={80}
                    value={resNome}
                    onChange={(e) => setResNome(e.target.value)}
                    placeholder="Ex.: Mariana Souza"
                    className="vw-site-input"
                  />
                </div>
                <div>
                  <label className="vw-site-agenda-label" htmlFor={`res-tel-${siteId}`}>
                    WhatsApp
                  </label>
                  <input
                    id={`res-tel-${siteId}`}
                    type="tel"
                    maxLength={20}
                    value={aplicarMascaraWhatsApp(resTelefone)}
                    onChange={(e) => setResTelefone(extrairDigitos(e.target.value))}
                    placeholder="(31) 99999-9999"
                    className="vw-site-input vw-site-tabular"
                  />
                </div>
                <div>
                  <label className="vw-site-agenda-label" htmlFor={`res-data-${siteId}`}>
                    Data *
                  </label>
                  <input
                    id={`res-data-${siteId}`}
                    type="date"
                    value={resData}
                    onChange={(e) => setResData(e.target.value)}
                    className="vw-site-input vw-site-tabular"
                  />
                </div>
                <div>
                  <label className="vw-site-agenda-label" htmlFor={`res-hora-${siteId}`}>
                    Horário
                  </label>
                  <input
                    id={`res-hora-${siteId}`}
                    type="time"
                    value={resHora}
                    onChange={(e) => setResHora(e.target.value)}
                    className="vw-site-input vw-site-tabular"
                  />
                </div>
                <div>
                  <label className="vw-site-agenda-label" htmlFor={`res-pes-${siteId}`}>
                    Pessoas
                  </label>
                  <select
                    id={`res-pes-${siteId}`}
                    value={resPessoas}
                    onChange={(e) => setResPessoas(e.target.value)}
                    className="vw-site-input"
                  >
                    {['1', '2', '3', '4', '5', '6', '8', '10+'].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === '1' ? 'pessoa' : 'pessoas'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {resErro && <p className="vw-site-agenda-error">{resErro}</p>}

              <div className="vw-site-contact-actions">
                {urlReservaWhatsapp ? (
                  <a
                    href={urlReservaWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vw-site-btn vw-site-btn-accent"
                  >
                    <MessageCircle className="vw-site-icon" aria-hidden="true" />
                    <span>Solicitar Reserva no WhatsApp →</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setResErro('Informe seu nome e a data desejada para reservar.')}
                    className="vw-site-btn vw-site-btn-accent"
                  >
                    <MessageCircle className="vw-site-icon" aria-hidden="true" />
                    <span>Solicitar Reserva no WhatsApp →</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

export function usarCarrinhoRestaurante(siteId: string) {
  const [itens, setItens] = useState<CarrinhoItemArmazenado[]>(() => lerCarrinhoSite(siteId));

  useEffect(() => {
    setItens(lerCarrinhoSite(siteId));
  }, [siteId]);

  const quantidadeTotal = useMemo(
    () => itens.reduce((acc, i) => acc + i.quantidade, 0),
    [itens],
  );

  return { itens, setItens, quantidadeTotal };
}
