import { AGENDA_CONFIG_PADRAO } from '../../lib/agenda';
import {
  SiteCardapioCarrinho,
  SiteDepoimentos,
  SiteDestaques,
  SiteGaleriaCarousel,
  SiteHeader,
  SiteHero,
  SiteNumeros,
  SiteServicosGrid,
  SiteSobreHorariosContatoRodape,
  usarCarrinhoRestaurante,
} from '../sections';
import type { SiteAdicionalItem, SiteConfig, SiteGrupoEscolha } from '../types';
import { construirVariaveisSite, type SiteTemplateProps } from './shared';

/**
 * Template Restaurante/Lanchonete — escuro neutro + laranja contido.
 * Cardápio estilo app de delivery: busca, infos da loja (aberto/fechado,
 * tempo, taxa, pedido mínimo), abas fixas por categoria com scrollspy,
 * lista compacta com promoção, montagem do item (escolhas obrigatórias,
 * adicionais com contador e limite, observação) e pedido no WhatsApp. Fotos de demonstração servidas do próprio app em
 * /assets/templates/restaurante/, sem imagem externa. Números e depoimentos
 * nascem desligados/vazios de propósito.
 */
const ADICIONAIS_LANCHE: SiteAdicionalItem[] = [
  { id: 'adic-queijo', nome: 'Queijo extra', preco: 3, maxQuantidade: 3 },
  { id: 'adic-bacon', nome: 'Bacon crocante', preco: 4, maxQuantidade: 3 },
  { id: 'adic-ovo', nome: 'Ovo', preco: 2.5, maxQuantidade: 2 },
  { id: 'adic-molho', nome: 'Molho da casa', preco: 2, maxQuantidade: 2 },
];

const ADICIONAIS_PIZZA: SiteAdicionalItem[] = [
  { id: 'adic-borda', nome: 'Borda recheada de catupiry', preco: 8, maxQuantidade: 1 },
  { id: 'adic-queijo-pizza', nome: 'Queijo extra', preco: 6, maxQuantidade: 2 },
];

const ADICIONAIS_PORCAO: SiteAdicionalItem[] = [
  { id: 'adic-cheddar', nome: 'Cheddar extra', preco: 5, maxQuantidade: 2 },
  { id: 'adic-bacon-porcao', nome: 'Bacon extra', preco: 5, maxQuantidade: 2 },
  { id: 'adic-molho-porcao', nome: 'Molho da casa', preco: 2, maxQuantidade: 2 },
];

/** Escolhas obrigatórias dos combos: batata e bebida inclusas. */
const GRUPOS_COMBO: SiteGrupoEscolha[] = [
  {
    id: 'grupo-batata',
    titulo: 'Escolha sua batata frita',
    obrigatorio: true,
    minEscolhas: 1,
    maxEscolhas: 1,
    opcoes: [
      { id: 'batata-100', nome: 'Batata frita 100g', precoExtra: 0 },
      { id: 'batata-200', nome: 'Batata frita 200g', precoExtra: 6 },
    ],
  },
  {
    id: 'grupo-bebida',
    titulo: 'Escolha seu refrigerante',
    obrigatorio: true,
    minEscolhas: 1,
    maxEscolhas: 1,
    opcoes: [
      { id: 'refri-cola', nome: 'Refrigerante de cola lata 350ml', precoExtra: 0 },
      { id: 'refri-guarana', nome: 'Refrigerante de guaraná lata 350ml', precoExtra: 0 },
      { id: 'suco-laranja', nome: 'Suco natural de laranja 400ml', precoExtra: 3 },
    ],
  },
];

const GRUPO_TAMANHO_PIZZA: SiteGrupoEscolha[] = [
  {
    id: 'grupo-tamanho',
    titulo: 'Escolha o tamanho',
    obrigatorio: true,
    minEscolhas: 1,
    maxEscolhas: 1,
    opcoes: [
      { id: 'tamanho-grande', nome: 'Grande (8 fatias)', precoExtra: 0 },
      { id: 'tamanho-familia', nome: 'Família (12 fatias)', precoExtra: 15 },
    ],
  },
];

export const RESTAURANTE_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Brasa Burger',
  slogan: 'Lanches artesanais · Delivery e retirada',
  heroSelo: 'Delivery e retirada · Peça pelo cardápio',
  heroPalavraDestaque: 'do seu jeito!',
  fraseDestaque:
    'Burger suculento na chapa, pizza saindo do forno e porção caprichada. Monte seu pedido aqui, com os adicionais que você quiser, e finalize no WhatsApp.',
  sobre:
    'A Brasa Burger nasceu para matar a fome de verdade: blend fresco selado na chapa, pão macio, molho da casa e ingredientes selecionados todo dia. Além dos lanches, tem pizza de massa leve, porções para dividir e aquele milkshake gelado para fechar. Peça pelo cardápio online para entrega ou retirada, sem fila e sem espera no telefone.',
  corPrincipal: '#14100E',
  corDestaque: '#E87722',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/restaurante/hero-burger.webp',
    alt: 'Burger artesanal alto com queijo derretido e bacon em fundo escuro',
  },
  galeria: [
    {
      id: 'rest-g1',
      url: '/assets/templates/restaurante/lanche-bacon.webp',
      alt: 'Burger com bacon e fritas em fundo escuro',
    },
    {
      id: 'rest-g2',
      url: '/assets/templates/restaurante/pizza-calabresa.webp',
      alt: 'Pizza de calabresa com queijo derretido',
    },
    {
      id: 'rest-g3',
      url: '/assets/templates/restaurante/porcao-batata.webp',
      alt: 'Porção de batata rústica com cheddar e bacon',
    },
    {
      id: 'rest-g4',
      url: '/assets/templates/restaurante/lanche-frango.webp',
      alt: 'Lanche de frango crocante com alface e molho',
    },
    {
      id: 'rest-g5',
      url: '/assets/templates/restaurante/pizza-marguerita.webp',
      alt: 'Pizza marguerita com manjericão fresco',
    },
    {
      id: 'rest-g6',
      url: '/assets/templates/restaurante/bebida-milkshake.webp',
      alt: 'Milkshake de chocolate com chantilly',
    },
  ],
  secoes: {
    destaques: true,
    servicos: true,
    cardapio: true,
    sobre: true,
    galeria: true,
    horarios: true,
    localizacao: true,
    contato: true,
    agendamento: false,
    especialistas: false,
    depoimentos: false,
    numeros: false,
  },
  destaques: [
    {
      id: 'rest-d1',
      ativo: true,
      titulo: 'Delivery na Região',
      subtitulo: 'Embalagem térmica para chegar quentinho',
      icone: 'truck',
    },
    {
      id: 'rest-d2',
      ativo: true,
      titulo: 'Monte do Seu Jeito',
      subtitulo: 'Adicionais de queijo, bacon, ovo e molho da casa',
      icone: 'sparkles',
    },
    {
      id: 'rest-d3',
      ativo: true,
      titulo: 'Pagamento Facilitado',
      subtitulo: 'Pix, cartões e pagamento na entrega',
      icone: 'shield',
    },
    {
      id: 'rest-d4',
      ativo: true,
      titulo: 'Pedido pelo WhatsApp',
      subtitulo: 'Você monta aqui e confirma direto com a gente',
      icone: 'headphones',
    },
  ],
  numeros: [],
  depoimentos: [],
  restaurante: {
    taxaEntrega: 8,
    categorias: ['Combos', 'Lanches', 'Pizzas', 'Porções', 'Bebidas', 'Sobremesas'],
    formasPagamento: ['Pix', 'Cartão na entrega', 'Dinheiro'],
    tempoEstimado: '30 a 50 min',
    permitirReservaMesa: false,
    pedidoMinimo: 20,
  },
  servicos: [
    {
      id: 'lanche-smash',
      nome: 'Smash da Casa',
      descricao: 'Dois blends smash na chapa, queijo derretido, alface, tomate e molho da casa no pão brioche.',
      preco: 24.9,
      duracao_min: 20,
      categoria: 'Lanches',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/lanche-smash.webp',
      fotoAlt: 'Burger smash com queijo derretido e bacon em fundo escuro',
      adicionais: ADICIONAIS_LANCHE,
      adicionaisLimite: 6,
    },
    {
      id: 'lanche-bacon',
      nome: 'Brasa Bacon',
      descricao: 'Blend alto, bacon crocante, cheddar cremoso e cebola caramelizada. Acompanha fritas.',
      preco: 32.9,
      duracao_min: 20,
      categoria: 'Lanches',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/lanche-bacon.webp',
      fotoAlt: 'Burger com bacon, queijo e fritas em fundo escuro',
      adicionais: ADICIONAIS_LANCHE,
      adicionaisLimite: 6,
    },
    {
      id: 'lanche-frango',
      nome: 'Frango Crocante',
      descricao: 'Filé de frango empanado crocante, alface, tomate e maionese temperada.',
      preco: 27.9,
      duracao_min: 20,
      categoria: 'Lanches',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/lanche-frango.webp',
      fotoAlt: 'Lanche de frango crocante com alface e molho branco',
      adicionais: ADICIONAIS_LANCHE,
      adicionaisLimite: 6,
    },
    {
      id: 'pizza-calabresa',
      nome: 'Pizza Calabresa',
      descricao: 'Molho de tomate, mussarela, calabresa fatiada, cebola e orégano. Tamanho grande.',
      preco: 49.9,
      duracao_min: 35,
      categoria: 'Pizzas',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/pizza-calabresa.webp',
      fotoAlt: 'Pizza de calabresa com queijo derretido',
      adicionais: ADICIONAIS_PIZZA,
      adicionaisLimite: 3,
      gruposEscolha: GRUPO_TAMANHO_PIZZA,
    },
    {
      id: 'pizza-marguerita',
      nome: 'Pizza Marguerita',
      descricao: 'Molho de tomate, mussarela, tomate fresco e manjericão. Tamanho grande.',
      preco: 44.9,
      duracao_min: 35,
      categoria: 'Pizzas',
      esgotado: false,
      foto: '/assets/templates/restaurante/pizza-marguerita.webp',
      fotoAlt: 'Pizza marguerita com manjericão fresco',
      adicionais: ADICIONAIS_PIZZA,
      adicionaisLimite: 3,
      gruposEscolha: GRUPO_TAMANHO_PIZZA,
    },
    {
      id: 'porcao-batata',
      nome: 'Batata Cheddar e Bacon',
      descricao: 'Batata rústica crocante coberta com cheddar cremoso e bacon. Serve 2 pessoas.',
      preco: 29.9,
      duracao_min: 20,
      categoria: 'Porções',
      esgotado: false,
      foto: '/assets/templates/restaurante/porcao-batata.webp',
      fotoAlt: 'Porção de batata rústica com cheddar e bacon',
      adicionais: ADICIONAIS_PORCAO,
      adicionaisLimite: 4,
    },
    {
      id: 'porcao-frango',
      nome: 'Isca de Frango com Fritas',
      descricao: 'Tiras de frango empanadas com fritas e molhos para acompanhar.',
      preco: 34.9,
      duracao_min: 25,
      categoria: 'Porções',
      esgotado: false,
      foto: '/assets/templates/restaurante/porcao-frango.webp',
      fotoAlt: 'Isca de frango crocante com fritas e molhos',
      adicionais: ADICIONAIS_PORCAO,
      adicionaisLimite: 4,
    },
    {
      id: 'bebida-refri',
      nome: 'Refrigerante Lata 350ml',
      descricao: 'Geladinho, para acompanhar seu lanche.',
      preco: 7,
      duracao_min: 5,
      categoria: 'Bebidas',
      esgotado: false,
      foto: '/assets/templates/restaurante/bebida-refri.webp',
      fotoAlt: 'Refrigerante gelado servido em copo com gelo',
    },
    {
      id: 'bebida-suco',
      nome: 'Suco Natural de Laranja',
      descricao: 'Feito na hora, 400ml, sem conservantes.',
      preco: 10,
      duracao_min: 10,
      categoria: 'Bebidas',
      esgotado: false,
      foto: '/assets/templates/restaurante/bebida-suco.webp',
      fotoAlt: 'Copo de suco de laranja natural com fatias de laranja',
    },
    {
      id: 'bebida-milkshake',
      nome: 'Milkshake de Chocolate',
      descricao: 'Cremoso, com chantilly e calda de chocolate. 400ml.',
      preco: 18,
      duracao_min: 10,
      categoria: 'Bebidas',
      esgotado: false,
      foto: '/assets/templates/restaurante/bebida-milkshake.webp',
      fotoAlt: 'Milkshake de chocolate com chantilly',
    },
    {
      id: 'sobremesa-brownie',
      nome: 'Brownie com Sorvete',
      descricao: 'Brownie quentinho com sorvete de creme e calda de chocolate.',
      preco: 16.9,
      duracao_min: 10,
      categoria: 'Sobremesas',
      esgotado: false,
      foto: '/assets/templates/restaurante/sobremesa-brownie.webp',
      fotoAlt: 'Brownie com sorvete e calda de chocolate',
    },
    {
      id: 'combo-smash',
      nome: 'Combo Smash da Casa',
      descricao: 'Smash da Casa + batata frita + refrigerante lata. O clássico completo, com desconto.',
      preco: 39.9,
      precoPromocional: 29.9,
      duracao_min: 20,
      categoria: 'Combos',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/lanche-smash.webp',
      fotoAlt: 'Burger smash com queijo derretido e bacon em fundo escuro',
      adicionais: ADICIONAIS_LANCHE,
      adicionaisLimite: 6,
      gruposEscolha: GRUPOS_COMBO,
    },
    {
      id: 'combo-bacon',
      nome: 'Combo Brasa Bacon',
      descricao: 'Brasa Bacon + batata frita + refrigerante lata. Para quem quer o combo reforçado.',
      preco: 44.9,
      precoPromocional: 34.9,
      duracao_min: 20,
      categoria: 'Combos',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/lanche-bacon.webp',
      fotoAlt: 'Burger com bacon, queijo e fritas em fundo escuro',
      adicionais: ADICIONAIS_LANCHE,
      adicionaisLimite: 6,
      gruposEscolha: GRUPOS_COMBO,
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: false, abre: '', fecha: '' },
    { dia: 'Terça-feira', aberto: true, abre: '18:00', fecha: '23:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '18:00', fecha: '23:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '18:00', fecha: '23:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '18:00', fecha: '23:30' },
    { dia: 'Sábado', aberto: true, abre: '18:00', fecha: '23:30' },
    { dia: 'Domingo', aberto: true, abre: '18:00', fecha: '23:00' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Quero fazer um pedido.',
  endereco: 'Rua Marília de Dirceu, 226 — Lourdes, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Rua+Marilia+de+Dirceu,+226,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/brasaburger.demo',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
  },
};

export function RestauranteTemplate({
  siteId,
  config,
  modoPreview = false,
}: SiteTemplateProps) {
  const { itens, setItens, quantidadeTotal } = usarCarrinhoRestaurante(siteId);
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.cardapio !== false ? [{ href: '#cardapio', label: 'Cardápio' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === RESTAURANTE_DEFAULT_CONFIG.nomeNegocio
      ? 'Lanche bom, do seu jeito!'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="restaurante"
      className="vw-site-root vw-site-modelo-restaurante"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="restaurante"
        navLinks={navLinks}
        ctaLabel="Pedir Agora"
        ctaHref="#cardapio"
        cartCount={config.secoes?.cardapio !== false ? quantidadeTotal : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="restaurante"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel="Ver Cardápio e Pedir"
          ctaPrimarioHref="#cardapio"
          ctaSecundarioLabel="Horários e Local"
          ctaSecundarioHref="#contato"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="restaurante"
          sectionId="destaques-cardapio"
          titulo="Os Favoritos da Casa"
          subtitulo="Os mais pedidos, preparados na hora para você."
          apenasDestaques={true}
          acaoHref="#cardapio"
          acaoLabel="Ver Cardápio"
        />

        <SiteCardapioCarrinho
          siteId={siteId}
          config={config}
          itensCarrinho={itens}
          onAlterarCarrinho={setItens}
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Da Nossa Chapa"
          subtitulo="Lanches, pizzas e porções saindo quentinhos."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Nossa Lanchonete"
          tituloContato="Peça pelo WhatsApp"
          subtituloContato="Monte seu pedido no cardápio ou chame direto no WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function RestauranteThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbRestBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#17110D" />
          <stop offset="55%" stopColor="#211812" />
          <stop offset="100%" stopColor="#2C1C10" />
        </linearGradient>
        <linearGradient id="thumbBrasa" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F59E4C" />
          <stop offset="55%" stopColor="#E87722" />
          <stop offset="100%" stopColor="#C85F14" />
        </linearGradient>
        <radialGradient id="thumbRestGlow" cx="0.78" cy="0.3" r="0.55">
          <stop offset="0%" stopColor="#E87722" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#E87722" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbRestBg)" />
      <rect width="320" height="180" fill="url(#thumbRestGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#E87722" strokeOpacity="0.38" />

      {/* topo / marca */}
      <g transform="translate(16, 14)" fill="none" stroke="#F59E4C" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M4 12 C4 6 9 3 15 3 C21 3 26 6 26 12 Z" />
        <path d="M3 17 C7 14 11 19 15 16 C19 13 23 19 27 16" />
        <path d="M4 22 H26 C26 25 21 27 15 27 C9 27 4 25 4 22 Z" />
      </g>
      <rect x="52" y="22" width="66" height="7" rx="3.5" fill="#FAF6F0" opacity="0.94" />
      <rect x="52" y="33" width="44" height="4" rx="2" fill="#DFD2BE" opacity="0.7" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbBrasa)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#1B1713" opacity="0.82" />

      {/* título */}
      <rect x="22" y="58" width="152" height="13" rx="4" fill="#FAF6F0" />
      <rect x="22" y="77" width="92" height="13" rx="4" fill="url(#thumbBrasa)" />
      <rect x="22" y="99" width="140" height="5" rx="2.5" fill="#DFD2BE" opacity="0.72" />
      <rect x="22" y="109" width="112" height="5" rx="2.5" fill="#DFD2BE" opacity="0.52" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbBrasa)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="none" stroke="#E87722" strokeOpacity="0.6" />

      {/* burger à direita */}
      <g transform="translate(214, 50)">
        <path d="M8 34 C8 16 24 6 42 6 C60 6 76 16 76 34 Z" fill="url(#thumbBrasa)" opacity="0.95" />
        <path d="M6 42 C16 36 26 46 36 41 C46 36 56 46 66 41 C72 38 76 40 78 42 C74 48 64 50 42 50 C20 50 10 48 6 42 Z" fill="#F5C04E" />
        <rect x="10" y="52" width="64" height="10" rx="5" fill="#5A3620" />
        <path d="M10 66 H74 C74 74 60 78 42 78 C24 78 10 74 10 66 Z" fill="#D98E4A" />
      </g>

      {/* cartões de categoria */}
      <rect x="22" y="154" width="84" height="14" rx="7" fill="#1B1713" stroke="#E87722" strokeOpacity="0.36" />
      <rect x="114" y="154" width="84" height="14" rx="7" fill="#1B1713" stroke="#E87722" strokeOpacity="0.36" />
      <rect x="206" y="154" width="84" height="14" rx="7" fill="#1B1713" stroke="#E87722" strokeOpacity="0.36" />
    </svg>
  );
}
