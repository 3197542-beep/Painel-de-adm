import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  OBSERVACAO_ITEM_MAX,
  filtrarItensCardapio,
  limiteQuantidadeAdicional,
  maximoEscolhasGrupo,
  minimoEscolhasGrupo,
  percentualDescontoItem,
  precoEfetivoItem,
  precoUnitarioMontado,
  statusLoja,
  totalUnidadesAdicionais,
  validarMontagemItem,
} from '../../lib/cardapio';
import {
  calcularTotaisCarrinho,
  chaveLinhaCarrinho,
  dataMinimaEntregaPedido,
  formatarDataEntregaPedido,
  lerCarrinhoSite,
  limparCarrinhoSite,
  montarMensagemPedidoWhatsapp,
  normalizarLinhaCarrinho,
  salvarCarrinhoSite,
  validarDataEntregaPedido,
} from '../../lib/carrinho';
import { resolverSrcImagemSite } from '../../lib/midia';
import { aplicarMascaraWhatsApp, extrairDigitos } from '../../lib/metricas';
import { linkWhatsappSite } from '../schema';
import type { CarrinhoItemArmazenado, SiteConfig, SiteServicoItem } from '../types';
import { formatarPrecoSite } from '../templates/shared';

function categoriaDoItem(item: SiteServicoItem, semNome = 'Cardápio'): string {
  return item.categoria?.trim() || semNome;
}

export function SiteCardapioCarrinho({
  siteId,
  config,
  itensCarrinho,
  onAlterarCarrinho,
  titulo = 'Cardápio',
  subtitulo = 'Escolha seus pratos favoritos e monte seu pedido.',
  placeholderBusca = 'Buscar no cardápio...',
  pedirDataEntrega = false,
  rotuloDataEntrega = 'Data de entrega/retirada',
  placeholderObservacaoItem = 'Sem cebola, ponto da carne...',
  placeholderObservacaoPedido = 'Troco, referência do endereço...',
}: {
  siteId: string;
  config: SiteConfig;
  itensCarrinho: CarrinhoItemArmazenado[];
  onAlterarCarrinho: (proximos: CarrinhoItemArmazenado[]) => void;
  /** Textos da seção — padrões são os da lanchonete/restaurante. */
  titulo?: string;
  subtitulo?: string;
  placeholderBusca?: string;
  /** Mostra data (e hora opcional) desejada no checkout — confeitaria/floricultura. */
  pedirDataEntrega?: boolean;
  rotuloDataEntrega?: string;
  placeholderObservacaoItem?: string;
  placeholderObservacaoPedido?: string;
}) {
  const restCfg = config.restaurante ?? {
    taxaEntrega: 10,
    categorias: ['Combos', 'Lanches', 'Pizzas', 'Porções', 'Bebidas', 'Sobremesas'],
    formasPagamento: ['Pix', 'Cartão na entrega', 'Dinheiro'],
    tempoEstimado: '30 a 45 min',
    permitirReservaMesa: true,
    pedidoMinimo: 0,
  };
  const pedidoMinimo = restCfg.pedidoMinimo ?? 0;
  // "Mesa" (modalidade do pedido e seção de reserva) só existe quando o
  // negócio permite reserva de mesa — confeitaria/floricultura/lanchonete
  // sem salão usam permitirReservaMesa: false e não veem a opção.
  const permitirMesa = restCfg.permitirReservaMesa === true;

  // Categorias na ordem do config, só as que têm item; extras do cardápio no fim.
  const categorias = useMemo(() => {
    const comItens = new Set(config.servicos.map((i) => categoriaDoItem(i, titulo)));
    const ordenadas: string[] = [];
    for (const c of restCfg.categorias ?? []) {
      const nome = c.trim();
      if (nome && comItens.has(nome) && !ordenadas.includes(nome)) ordenadas.push(nome);
    }
    for (const item of config.servicos) {
      const nome = categoriaDoItem(item, titulo);
      if (!ordenadas.includes(nome)) ordenadas.push(nome);
    }
    return ordenadas;
  }, [config.servicos, restCfg.categorias, titulo]);

  const [busca, setBusca] = useState('');
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('');
  const secoesRef = useRef(new Map<string, HTMLElement>());
  const clicouAbaRef = useRef(0);

  useEffect(() => {
    if (!categorias.includes(categoriaAtiva)) {
      setCategoriaAtiva(categorias[0] ?? '');
    }
  }, [categoriaAtiva, categorias]);

  const itensVisiveis = useMemo(
    () => filtrarItensCardapio(config.servicos, busca),
    [busca, config.servicos],
  );

  const gruposVisiveis = useMemo(
    () =>
      categorias
        .map((categoria) => ({
          categoria,
          itens: itensVisiveis.filter((i) => categoriaDoItem(i, titulo) === categoria),
        }))
        .filter((g) => g.itens.length > 0),
    [categorias, itensVisiveis, titulo],
  );

  // Scrollspy leve: destaca a categoria da seção visível na rolagem.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() - clicouAbaRef.current < 700) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const categoria = (entry.target as HTMLElement).dataset.categoria;
            if (categoria) setCategoriaAtiva(categoria);
          }
        }
      },
      { rootMargin: '-25% 0px -65% 0px' },
    );
    for (const el of secoesRef.current.values()) observer.observe(el);
    return () => observer.disconnect();
  }, [gruposVisiveis]);

  const irParaCategoria = (categoria: string) => {
    setCategoriaAtiva(categoria);
    clicouAbaRef.current = Date.now();
    secoesRef.current
      .get(categoria)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Aberto/fechado recalculado a cada minuto.
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setAgora(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const status = useMemo(() => statusLoja(config.horarios, agora), [agora, config.horarios]);

  const [tipoPedido, setTipoPedido] = useState<'entrega' | 'retirada' | 'mesa'>('entrega');
  const [nomeCliente, setNomeCliente] = useState('');
  const [enderecoEntrega, setEnderecoEntrega] = useState('');
  const [formaPagamento, setFormaPagamento] = useState(restCfg.formasPagamento?.[0] ?? 'Pix');
  const [observacaoPedido, setObservacaoPedido] = useState('');
  const [dataEntrega, setDataEntrega] = useState('');
  const [horaEntrega, setHoraEntrega] = useState('');
  const [erroPedido, setErroPedido] = useState<string | null>(null);
  const [pedidoGeradoUrl, setPedidoGeradoUrl] = useState<string | null>(null);

  // Se a mesa deixar de ser permitida com "mesa" selecionada, volta p/ entrega.
  useEffect(() => {
    if (!permitirMesa && tipoPedido === 'mesa') setTipoPedido('entrega');
  }, [permitirMesa, tipoPedido]);

  const validacaoDataEntrega = useMemo(
    () =>
      pedirDataEntrega
        ? validarDataEntregaPedido(dataEntrega, horaEntrega)
        : { valido: true, erro: null },
    [dataEntrega, horaEntrega, pedirDataEntrega],
  );
  const dataEntregaFormatada = pedirDataEntrega
    ? formatarDataEntregaPedido(dataEntrega, horaEntrega)
    : null;

  // Montagem do item no modal
  const [produtoAberto, setProdutoAberto] = useState<SiteServicoItem | null>(null);
  const [adicionaisQtd, setAdicionaisQtd] = useState<Record<string, number>>({});
  const [escolhas, setEscolhas] = useState<Record<string, string[]>>({});
  const [observacaoItem, setObservacaoItem] = useState('');
  const [qtdModal, setQtdModal] = useState(1);
  const [tentouAdicionar, setTentouAdicionar] = useState(false);

  useEffect(() => {
    if (!produtoAberto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProdutoAberto(null);
    };
    window.addEventListener('keydown', onKey);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflowAnterior;
    };
  }, [produtoAberto]);

  const abrirProduto = (item: SiteServicoItem) => {
    setProdutoAberto(item);
    setAdicionaisQtd({});
    setEscolhas({});
    setObservacaoItem('');
    setQtdModal(1);
    setTentouAdicionar(false);
  };

  const montagemAtual = useMemo(
    () => ({ adicionaisQtd, escolhas, observacao: observacaoItem }),
    [adicionaisQtd, escolhas, observacaoItem],
  );
  const validacaoModal = produtoAberto
    ? validarMontagemItem(produtoAberto, montagemAtual)
    : null;
  const totalModal = produtoAberto
    ? precoUnitarioMontado(produtoAberto, montagemAtual) * qtdModal
    : 0;
  const unidadesAdicionais = totalUnidadesAdicionais(adicionaisQtd);
  const limiteAdicionais = produtoAberto?.adicionaisLimite;

  const alterarAdicional = (adicionalId: string, delta: number) => {
    if (!produtoAberto) return;
    const adicional = produtoAberto.adicionais?.find((a) => a.id === adicionalId);
    if (!adicional) return;
    setAdicionaisQtd((atual) => {
      const atualQtd = atual[adicionalId] ?? 0;
      let proxima = Math.max(
        0,
        Math.min(limiteQuantidadeAdicional(adicional), atualQtd + delta),
      );
      if (delta > 0 && typeof limiteAdicionais === 'number') {
        const totalAtual = totalUnidadesAdicionais(atual);
        proxima = Math.min(proxima, atualQtd + Math.max(0, limiteAdicionais - totalAtual));
      }
      const copia = { ...atual };
      if (proxima > 0) copia[adicionalId] = proxima;
      else delete copia[adicionalId];
      return copia;
    });
  };

  const alternarEscolha = (grupoId: string, opcaoId: string) => {
    if (!produtoAberto) return;
    const grupo = produtoAberto.gruposEscolha?.find((g) => g.id === grupoId);
    if (!grupo) return;
    const maximo = maximoEscolhasGrupo(grupo);
    setEscolhas((atual) => {
      const selecionadas = atual[grupoId] ?? [];
      let proximas: string[];
      if (selecionadas.includes(opcaoId)) {
        proximas = selecionadas.filter((id) => id !== opcaoId);
      } else if (maximo === 1) {
        proximas = [opcaoId];
      } else if (selecionadas.length >= maximo) {
        proximas = selecionadas;
      } else {
        proximas = [...selecionadas, opcaoId];
      }
      return { ...atual, [grupoId]: proximas };
    });
  };

  // Formulário de Reserva de Mesa
  const [resNome, setResNome] = useState('');
  const [resTelefone, setResTelefone] = useState('');
  const [resData, setResData] = useState('');
  const [resHora, setResHora] = useState('20:00');
  const [resPessoas, setResPessoas] = useState('2');
  const [resErro, setResErro] = useState<string | null>(null);

  const resumo = useMemo(
    () =>
      calcularTotaisCarrinho(itensCarrinho, config.servicos, restCfg.taxaEntrega ?? 0, tipoPedido, {
        pedidoMinimo,
      }),
    [config.servicos, itensCarrinho, pedidoMinimo, restCfg.taxaEntrega, tipoPedido],
  );

  const chaveDaLinhaArmazenada = (linha: CarrinhoItemArmazenado) => {
    const normalizada = normalizarLinhaCarrinho(linha);
    return chaveLinhaCarrinho(
      normalizada.id,
      normalizada.adicionaisQtd ?? {},
      normalizada.escolhas ?? {},
      normalizada.observacao ?? '',
    );
  };

  const adicionarLinha = (linhaNova: CarrinhoItemArmazenado) => {
    setErroPedido(null);
    setPedidoGeradoUrl(null);
    const normalizada = normalizarLinhaCarrinho(linhaNova);
    const chave = chaveDaLinhaArmazenada(normalizada);
    const existente = itensCarrinho.find((i) => chaveDaLinhaArmazenada(i) === chave);
    const proximos = existente
      ? itensCarrinho.map((i) =>
          chaveDaLinhaArmazenada(i) === chave
            ? { ...normalizarLinhaCarrinho(i), quantidade: Math.min(99, i.quantidade + normalizada.quantidade) }
            : i,
        )
      : [...itensCarrinho, normalizada];
    salvarCarrinhoSite(siteId, proximos);
    onAlterarCarrinho(proximos);
  };

  const confirmarMontagem = () => {
    if (!produtoAberto) return;
    if (!validacaoModal?.valido) {
      setTentouAdicionar(true);
      return;
    }
    adicionarLinha({
      id: produtoAberto.id,
      quantidade: qtdModal,
      adicionaisQtd,
      escolhas,
      observacao: observacaoItem.trim() || undefined,
    });
    setProdutoAberto(null);
  };

  const alterarQuantidade = (chave: string, delta: number) => {
    setErroPedido(null);
    setPedidoGeradoUrl(null);
    const proximos = itensCarrinho
      .map((i) =>
        chaveDaLinhaArmazenada(i) === chave
          ? { ...normalizarLinhaCarrinho(i), quantidade: Math.min(99, i.quantidade + delta) }
          : i,
      )
      .filter((i) => i.quantidade > 0);
    salvarCarrinhoSite(siteId, proximos);
    onAlterarCarrinho(proximos);
  };

  const removerItem = (chave: string) => {
    setPedidoGeradoUrl(null);
    const proximos = itensCarrinho.filter((i) => chaveDaLinhaArmazenada(i) !== chave);
    salvarCarrinhoSite(siteId, proximos);
    onAlterarCarrinho(proximos);
  };

  const limparTudo = () => {
    setPedidoGeradoUrl(null);
    limparCarrinhoSite(siteId);
    onAlterarCarrinho([]);
  };

  const urlPedidoWhatsapp = useMemo(() => {
    if (resumo.itens.length === 0 || resumo.abaixoDoMinimo) return null;
    if (!nomeCliente.trim()) return null;
    if (tipoPedido === 'entrega' && !enderecoEntrega.trim()) return null;
    if (!validacaoDataEntrega.valido) return null;

    const msg = montarMensagemPedidoWhatsapp({
      nomeRestaurante: config.nomeNegocio,
      resumo,
      nomeCliente,
      tipo: tipoPedido,
      endereco: enderecoEntrega,
      formaPagamento,
      observacao: observacaoPedido,
      ...(pedirDataEntrega
        ? { dataEntrega, horaEntrega, rotuloDataEntrega }
        : {}),
    });
    return linkWhatsappSite(config.whatsapp, msg);
  }, [
    config.nomeNegocio,
    config.whatsapp,
    dataEntrega,
    enderecoEntrega,
    formaPagamento,
    horaEntrega,
    nomeCliente,
    observacaoPedido,
    pedirDataEntrega,
    resumo,
    rotuloDataEntrega,
    tipoPedido,
    validacaoDataEntrega.valido,
  ]);

  const handleValidarPedido = (e: React.FormEvent) => {
    e.preventDefault();
    setErroPedido(null);

    if (resumo.itens.length === 0) {
      setErroPedido('Adicione pelo menos um item antes de finalizar.');
      return;
    }
    if (resumo.abaixoDoMinimo) {
      setErroPedido(
        `Pedido mínimo para entrega é ${formatarPrecoSite(resumo.pedidoMinimo)}. Faltam ${formatarPrecoSite(resumo.faltaParaMinimo)} em itens.`,
      );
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
    if (!validacaoDataEntrega.valido) {
      setErroPedido(validacaoDataEntrega.erro);
      return;
    }
    if (!urlPedidoWhatsapp) {
      setErroPedido('Número de WhatsApp da loja não configurado.');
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

  const precoItem = (item: SiteServicoItem) => {
    const efetivo = precoEfetivoItem(item);
    const desconto = percentualDescontoItem(item);
    return (
      <span className="vw-site-item-precos vw-site-tabular">
        <strong className="vw-site-dish-price">{formatarPrecoSite(efetivo)}</strong>
        {desconto > 0 && (
          <>
            <s className="vw-site-preco-riscado">{formatarPrecoSite(item.preco)}</s>
            <span className="vw-site-desconto-badge">-{desconto}%</span>
          </>
        )}
      </span>
    );
  };

  return (
    <>
      <section id="cardapio" className="vw-site-section">
        <div className="vw-site-container">
          <div className="vw-site-sec-head">
            <h2 className="vw-site-sec-title">{titulo}</h2>
            <p className="vw-site-sec-sub">{subtitulo}</p>
          </div>

          {/* Informações resumidas da loja */}
          <div className="vw-site-loja-info" aria-label="Informações da loja">
            <span
              className={`vw-site-loja-status ${status.aberto ? 'vw-site-loja-aberta' : 'vw-site-loja-fechada'}`}
            >
              <span className="vw-site-loja-ponto" aria-hidden="true" />
              {status.rotulo}
            </span>
            {restCfg.tempoEstimado && (
              <span className="vw-site-loja-chip">
                <Clock className="vw-site-icon-xs" aria-hidden="true" />
                {restCfg.tempoEstimado}
              </span>
            )}
            <span className="vw-site-loja-chip vw-site-tabular">
              Entrega {formatarPrecoSite(restCfg.taxaEntrega ?? 0)}
            </span>
            {pedidoMinimo > 0 && (
              <span className="vw-site-loja-chip vw-site-tabular">
                Mín. {formatarPrecoSite(pedidoMinimo)}
              </span>
            )}
          </div>

          {/* Busca rápida */}
          <div className="vw-site-busca">
            <Search className="vw-site-busca-icone" aria-hidden="true" />
            <label className="vw-site-sr-only" htmlFor={`busca-cardapio-${siteId}`}>
              {placeholderBusca.replace(/\.+$/, '')}
            </label>
            <input
              id={`busca-cardapio-${siteId}`}
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={placeholderBusca}
              className="vw-site-busca-input"
              autoComplete="off"
            />
            {busca && (
              <button
                type="button"
                className="vw-site-busca-limpar"
                aria-label="Limpar busca"
                onClick={() => setBusca('')}
              >
                <X className="vw-site-icon-xs" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Abas fixas por categoria */}
          {categorias.length > 1 && (
            <div className="vw-site-cat-tabs vw-site-cat-tabs-fixas" role="tablist" aria-label="Categorias">
              {categorias.map((cat) => {
                const ativa = categoriaAtiva === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={ativa}
                    onClick={() => irParaCategoria(cat)}
                    className={`vw-site-cat-tab ${ativa ? 'vw-site-cat-tab-active' : ''}`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          <div className="vw-site-cardapio-layout">
            {/* Lista compacta de itens, agrupada por categoria */}
            <div className="vw-site-cardapio-lista">
              {gruposVisiveis.length === 0 ? (
                <div className="vw-site-card vw-site-empty-card">
                  {busca
                    ? `Nada encontrado para "${busca}". Tente outro nome.`
                    : 'Nenhum item disponível no momento.'}
                </div>
              ) : (
                gruposVisiveis.map(({ categoria, itens }) => (
                  <section
                    key={categoria}
                    data-categoria={categoria}
                    ref={(el) => {
                      if (el) secoesRef.current.set(categoria, el);
                      else secoesRef.current.delete(categoria);
                    }}
                    className="vw-site-cat-secao"
                    aria-label={categoria}
                  >
                    <h3 className="vw-site-cat-titulo">{categoria}</h3>
                    <div className="vw-site-itens-lista">
                      {itens.map((item) => {
                        const fotoSrc = resolverSrcImagemSite(item.foto);
                        const esgotado = item.esgotado === true;
                        const qtdNoCarrinho = itensCarrinho
                          .filter((c) => c.id === item.id)
                          .reduce((acc, c) => acc + c.quantidade, 0);
                        const temMontagem =
                          (item.adicionais?.length ?? 0) > 0 ||
                          (item.gruposEscolha?.length ?? 0) > 0;

                        return (
                          <article
                            key={item.id}
                            className={`vw-site-card vw-site-item-lista ${esgotado ? 'vw-site-dish-esgotado' : ''}`}
                          >
                            <div className="vw-site-item-texto">
                              <h4 className="vw-site-service-title">{item.nome}</h4>
                              {item.descricao && (
                                <p className="vw-site-service-desc vw-site-desc-2linhas">
                                  {item.descricao}
                                </p>
                              )}
                              {precoItem(item)}
                              <button
                                type="button"
                                disabled={esgotado || item.preco === null}
                                onClick={() => abrirProduto(item)}
                                className="vw-site-btn vw-site-btn-accent vw-site-item-btn"
                                aria-label={
                                  temMontagem
                                    ? `Montar ${item.nome} do seu jeito`
                                    : `Adicionar ${item.nome} ao pedido`
                                }
                              >
                                {esgotado
                                  ? 'Indisponível'
                                  : temMontagem
                                    ? qtdNoCarrinho > 0
                                      ? `Montar + (${qtdNoCarrinho} no pedido)`
                                      : 'Montar do meu jeito +'
                                    : qtdNoCarrinho > 0
                                      ? `Adicionar + (${qtdNoCarrinho})`
                                      : 'Adicionar +'}
                              </button>
                            </div>
                            <div className="vw-site-item-foto">
                              {fotoSrc ? (
                                <img
                                  src={fotoSrc}
                                  alt={item.fotoAlt || item.nome}
                                  width={112}
                                  height={112}
                                  loading="lazy"
                                  decoding="async"
                                  className="vw-site-item-img"
                                />
                              ) : (
                                <div className="vw-site-item-fallback" aria-hidden="true">
                                  <UtensilsCrossed className="vw-site-icon-lg vw-site-accent-icon" />
                                </div>
                              )}
                              {esgotado && <span className="vw-site-esgotado-badge">Esgotado</span>}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))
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
                  Seu pedido está vazio. Toque em “Adicionar +” nos itens.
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
                            {entry.escolhas.map((escolha) => (
                              <span key={escolha.grupoId} className="vw-site-cart-adicionais">
                                {escolha.opcoes.map((o) => o.nome).join(' · ')}
                              </span>
                            ))}
                            {entry.adicionais.length > 0 && (
                              <span className="vw-site-cart-adicionais">
                                {entry.adicionais
                                  .map((a) => `+ ${a.quantidade > 1 ? `${a.quantidade}x ` : ''}${a.nome}`)
                                  .join(' · ')}
                              </span>
                            )}
                            {entry.observacao && (
                              <span className="vw-site-cart-adicionais">Obs.: {entry.observacao}</span>
                            )}
                            <span className="vw-site-tabular">{formatarPrecoSite(entry.subtotal)}</span>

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
                    {resumo.descontoTotal > 0 && (
                      <div className="vw-site-cart-desconto">
                        <dt>Economia (promoção)</dt>
                        <dd>-{formatarPrecoSite(resumo.descontoTotal)}</dd>
                      </div>
                    )}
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

                  {resumo.abaixoDoMinimo && (
                    <p className="vw-site-minimo-aviso" role="status">
                      Pedido mínimo para entrega: {formatarPrecoSite(resumo.pedidoMinimo)}.
                      Faltam {formatarPrecoSite(resumo.faltaParaMinimo)} em itens — ou escolha
                      Retirada.
                    </p>
                  )}

                  {restCfg.tempoEstimado && (
                    <p className="vw-site-cart-eta">
                      <Clock className="vw-site-icon" aria-hidden="true" />
                      <span>Entrega estimada: {restCfg.tempoEstimado}</span>
                    </p>
                  )}

                  {dataEntregaFormatada && validacaoDataEntrega.valido && (
                    <p className="vw-site-cart-eta">
                      <Calendar className="vw-site-icon" aria-hidden="true" />
                      <span>
                        {rotuloDataEntrega}: {dataEntregaFormatada}
                      </span>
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

                    <div className="vw-site-pedido-tipos" role="group" aria-label="Tipo de pedido">
                      {(permitirMesa
                        ? (['entrega', 'retirada', 'mesa'] as const)
                        : (['entrega', 'retirada'] as const)
                      ).map((t) => (
                        <button
                          key={t}
                          type="button"
                          aria-pressed={tipoPedido === t}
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

                    {pedirDataEntrega && (
                      <>
                        <div>
                          <label className="vw-site-agenda-label" htmlFor={`ped-data-${siteId}`}>
                            {rotuloDataEntrega} (opcional)
                          </label>
                          <input
                            id={`ped-data-${siteId}`}
                            type="date"
                            min={dataMinimaEntregaPedido()}
                            value={dataEntrega}
                            onChange={(e) => setDataEntrega(e.target.value)}
                            className="vw-site-input vw-site-tabular"
                          />
                          <p className="vw-site-grupo-dica">
                            Se já souber o dia, informe aqui — ajuda a gente a se programar.
                          </p>
                        </div>
                        <div>
                          <label className="vw-site-agenda-label" htmlFor={`ped-hora-${siteId}`}>
                            Horário (opcional)
                          </label>
                          <input
                            id={`ped-hora-${siteId}`}
                            type="time"
                            value={horaEntrega}
                            onChange={(e) => setHoraEntrega(e.target.value)}
                            className="vw-site-input vw-site-tabular"
                          />
                        </div>
                      </>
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
                        Observação do pedido (opcional)
                      </label>
                      <input
                        id={`ped-obs-${siteId}`}
                        type="text"
                        maxLength={180}
                        value={observacaoPedido}
                        onChange={(e) => setObservacaoPedido(e.target.value)}
                        placeholder={placeholderObservacaoPedido}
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
                      <button type="submit" className="vw-site-btn vw-site-btn-accent vw-site-btn-lg">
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
              {precoItem(produtoAberto)}

              {(produtoAberto.gruposEscolha ?? []).map((grupo) => {
                const maximo = maximoEscolhasGrupo(grupo);
                const minimo = minimoEscolhasGrupo(grupo);
                const selecionadas = escolhas[grupo.id] ?? [];
                const pendente = selecionadas.length < minimo;
                return (
                  <fieldset
                    key={grupo.id}
                    className={`vw-site-grupo-escolha ${tentouAdicionar && pendente ? 'vw-site-grupo-pendente' : ''}`}
                  >
                    <legend>
                      {grupo.titulo}
                      {minimo > 0 && <span className="vw-site-obrigatorio-badge">Obrigatório</span>}
                    </legend>
                    <p className="vw-site-grupo-dica">
                      {maximo === 1
                        ? 'Escolha 1 opção'
                        : `Escolha ${minimo > 0 ? `de ${minimo} a ` : 'até '}${maximo} opções`}
                    </p>
                    <div role={maximo === 1 ? 'radiogroup' : 'group'} aria-label={grupo.titulo}>
                      {grupo.opcoes.map((opcao) => {
                        const selecionada = selecionadas.includes(opcao.id);
                        return (
                          <button
                            key={opcao.id}
                            type="button"
                            role={maximo === 1 ? 'radio' : 'checkbox'}
                            aria-checked={selecionada}
                            aria-label={
                              opcao.precoExtra && opcao.precoExtra > 0
                                ? `${opcao.nome}, mais ${formatarPrecoSite(opcao.precoExtra)}`
                                : opcao.nome
                            }
                            className={`vw-site-opcao ${selecionada ? 'vw-site-opcao-on' : ''}`}
                            onClick={() => alternarEscolha(grupo.id, opcao.id)}
                          >
                            <span
                              className={`vw-site-opcao-marca ${maximo === 1 ? 'vw-site-opcao-radio' : ''}`}
                              aria-hidden="true"
                            />
                            <span className="vw-site-adicional-nome">{opcao.nome}</span>
                            <span className="vw-site-tabular">
                              {opcao.precoExtra && opcao.precoExtra > 0
                                ? `+ ${formatarPrecoSite(opcao.precoExtra)}`
                                : 'Incluso'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}

              {(produtoAberto.adicionais?.length ?? 0) > 0 && (
                <fieldset className="vw-site-adicionais">
                  <legend>
                    Adicionais
                    {typeof limiteAdicionais === 'number' && (
                      <span className="vw-site-grupo-dica">
                        {' '}
                        · escolha até {limiteAdicionais} ({unidadesAdicionais}/{limiteAdicionais})
                      </span>
                    )}
                  </legend>
                  {produtoAberto.adicionais!.map((adic) => {
                    const qtd = adicionaisQtd[adic.id] ?? 0;
                    const noLimiteItem =
                      typeof limiteAdicionais === 'number' &&
                      unidadesAdicionais >= limiteAdicionais;
                    return (
                      <div
                        key={adic.id}
                        className={`vw-site-adicional ${qtd > 0 ? 'vw-site-adicional-on' : ''}`}
                      >
                        <span className="vw-site-adicional-nome">{adic.nome}</span>
                        <span className="vw-site-tabular">+ {formatarPrecoSite(adic.preco)}</span>
                        <span className="vw-site-contador">
                          <button
                            type="button"
                            className="vw-site-qty-btn"
                            aria-label={`Diminuir ${adic.nome}`}
                            disabled={qtd === 0}
                            onClick={() => alterarAdicional(adic.id, -1)}
                          >
                            <Minus className="vw-site-icon-xs" aria-hidden="true" />
                          </button>
                          <span className="vw-site-tabular" aria-live="polite" aria-label={`Quantidade de ${adic.nome}: ${qtd}`}>
                            {qtd}
                          </span>
                          <button
                            type="button"
                            className="vw-site-qty-btn"
                            aria-label={`Aumentar ${adic.nome}`}
                            disabled={qtd >= limiteQuantidadeAdicional(adic) || noLimiteItem}
                            onClick={() => alterarAdicional(adic.id, 1)}
                          >
                            <Plus className="vw-site-icon-xs" aria-hidden="true" />
                          </button>
                        </span>
                      </div>
                    );
                  })}
                </fieldset>
              )}

              <div className="vw-site-obs-item">
                <label className="vw-site-agenda-label" htmlFor={`obs-item-${siteId}`}>
                  Alguma observação?
                </label>
                <textarea
                  id={`obs-item-${siteId}`}
                  value={observacaoItem}
                  maxLength={OBSERVACAO_ITEM_MAX}
                  onChange={(e) => setObservacaoItem(e.target.value.slice(0, OBSERVACAO_ITEM_MAX))}
                  placeholder={placeholderObservacaoItem}
                  className="vw-site-input vw-site-obs-textarea"
                  rows={2}
                />
                <span className="vw-site-obs-contador vw-site-tabular" aria-live="polite">
                  {observacaoItem.length}/{OBSERVACAO_ITEM_MAX}
                </span>
              </div>

              {tentouAdicionar && validacaoModal && !validacaoModal.valido && (
                <p className="vw-site-agenda-error" role="alert">
                  {validacaoModal.gruposPendentes.length > 0
                    ? `Escolha: ${validacaoModal.gruposPendentes.join(', ')}.`
                    : validacaoModal.erros[0]}
                </p>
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
                  <span className="vw-site-tabular" aria-live="polite">
                    {qtdModal}
                  </span>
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
                  aria-disabled={!validacaoModal?.valido}
                  onClick={confirmarMontagem}
                >
                  Adicionar ·{' '}
                  <span className="vw-site-tabular">{formatarPrecoSite(totalModal)}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {permitirMesa && (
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
