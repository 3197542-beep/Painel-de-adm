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
import type { SiteConfig } from '../types';
import { construirVariaveisSite, type SiteTemplateProps } from './shared';

/**
 * Template Restaurante — nível premium (escuro quente + laranja brasa).
 * Cardápio por categorias com fotos, carrinho calculado na hora e reserva
 * de mesa no WhatsApp. Fotos de demonstração servidas do próprio app em
 * /assets/templates/restaurante/, sem imagem externa. Números e depoimentos
 * nascem desligados/vazios de propósito.
 */
export const RESTAURANTE_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Casa Brasa',
  slogan: 'Cozinha contemporânea · Brasa e massas',
  heroSelo: 'Cozinha contemporânea · Delivery e reservas',
  heroPalavraDestaque: 'única!',
  fraseDestaque:
    'Carnes na brasa, massas frescas e pizzas de fermentação lenta, preparadas na hora. Peça pelo cardápio online ou reserve sua mesa.',
  sobre:
    'A Casa Brasa une o ritual da brasa com a delicadeza da cozinha contemporânea: cortes nobres grelhados no ponto certo, massas artesanais feitas na casa e pizzas assadas em forno quente. Ingredientes selecionados de fornecedores locais, ambiente acolhedor e um cardápio pensado para compartilhar bons momentos — no salão ou em casa, com delivery rápido e embalagem térmica.',
  corPrincipal: '#121110',
  corDestaque: '#C98A4B',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/restaurante/hero.webp',
    alt: 'Salão elegante do restaurante com mesas postas e iluminação quente',
  },
  galeria: [
    {
      id: 'rest-g1',
      url: '/assets/templates/restaurante/galeria-1.webp',
      alt: 'Salão amplo do restaurante com mesas e cozinha ao fundo',
    },
    {
      id: 'rest-g2',
      url: '/assets/templates/restaurante/galeria-2.webp',
      alt: 'Chef flambando prato na cozinha profissional',
    },
    {
      id: 'rest-g3',
      url: '/assets/templates/restaurante/galeria-3.webp',
      alt: 'Mesa posta com prato servido e taças de vinho',
    },
    {
      id: 'rest-g4',
      url: '/assets/templates/restaurante/galeria-4.webp',
      alt: 'Taça de vinho tinto ao lado de uvas frescas',
    },
    {
      id: 'rest-g5',
      url: '/assets/templates/restaurante/galeria-5.webp',
      alt: 'Pizza artesanal saindo do forno a lenha',
    },
    {
      id: 'rest-g6',
      url: '/assets/templates/restaurante/galeria-6.webp',
      alt: 'Especiarias e ingredientes frescos selecionados pela cozinha',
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
      subtitulo: 'Embalagem térmica para chegar quentinho e no ponto',
      icone: 'truck',
    },
    {
      id: 'rest-d2',
      ativo: true,
      titulo: 'Pagamento Facilitado',
      subtitulo: 'Pix, cartões e pagamento na entrega',
      icone: 'shield',
    },
    {
      id: 'rest-d3',
      ativo: true,
      titulo: 'Ingredientes Selecionados',
      subtitulo: 'Preparo diário com fornecedores locais',
      icone: 'star',
    },
    {
      id: 'rest-d4',
      ativo: true,
      titulo: 'Atendimento Direto',
      subtitulo: 'Acompanhe seu pedido pelo WhatsApp',
      icone: 'headphones',
    },
  ],
  numeros: [],
  depoimentos: [],
  restaurante: {
    taxaEntrega: 10,
    categorias: ['Entradas', 'Carnes', 'Massas', 'Pizzas', 'Bebidas', 'Sobremesas'],
    formasPagamento: ['Pix', 'Cartão na entrega', 'Dinheiro'],
    tempoEstimado: '30 a 45 min',
    permitirReservaMesa: true,
  },
  servicos: [
    {
      id: 'rest-9',
      nome: 'Bruschetta da Casa',
      descricao: 'Pão artesanal tostado com tomates confitados, manjericão fresco e azeite trufado.',
      preco: 34.9,
      duracao_min: 15,
      categoria: 'Entradas',
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-7.webp',
      fotoAlt: 'Bruschettas com tomates e ervas frescas em tábua de madeira',
    },
    {
      id: 'rest-1',
      nome: 'Picanha Premium',
      descricao: 'Corte grelhado na brasa com arroz biro-biro e farofa artesanal.',
      preco: 89.9,
      duracao_min: 30,
      categoria: 'Carnes',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-1.webp',
      fotoAlt: 'Picanha grelhada fatiada servida em tábua de madeira',
    },
    {
      id: 'rest-2',
      nome: 'Salmão Grelhado',
      descricao: 'Posta selada na manteiga de ervas com legumes tostados.',
      preco: 74.9,
      duracao_min: 30,
      categoria: 'Carnes',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-2.webp',
      fotoAlt: 'Salmão grelhado empratado com legumes e limão',
    },
    {
      id: 'rest-3',
      nome: 'Parmegiana da Casa',
      descricao: 'Filé empanado coberto com molho rústico de tomates e queijo gratinado.',
      preco: 69.9,
      duracao_min: 30,
      categoria: 'Massas',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-3.webp',
      fotoAlt: 'Parmegiana gratinada com molho de tomates em prato rústico',
    },
    {
      id: 'rest-4',
      nome: 'Risoto de Camarão',
      descricao: 'Arroz arbóreo cremoso com camarões salteados e toque de limão siciliano.',
      preco: 79.9,
      duracao_min: 30,
      categoria: 'Massas',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-4.webp',
      fotoAlt: 'Risoto cremoso servido com torradas douradas',
    },
    {
      id: 'rest-8',
      nome: 'Tagliatelle ao Mar',
      descricao: 'Massa fresca da casa com frutos do mar, tomates cereja e ervas frescas.',
      preco: 72.9,
      duracao_min: 30,
      categoria: 'Massas',
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-6.webp',
      fotoAlt: 'Tagliatelle com frutos do mar e limão em prato artesanal',
    },
    {
      id: 'rest-5',
      nome: 'Pizza Portuguesa',
      descricao: 'Massa de longa fermentação com presunto, ovos, cebola e azeitonas.',
      preco: 59.9,
      duracao_min: 30,
      categoria: 'Pizzas',
      destaque: false,
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-5.webp',
      fotoAlt: 'Fatia de pizza sendo levantada com queijo derretido',
    },
    {
      id: 'rest-6',
      nome: 'Refrigerante 350ml',
      descricao: 'Lata gelada para acompanhar seu prato.',
      preco: 8,
      duracao_min: 10,
      categoria: 'Bebidas',
      destaque: false,
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-9.webp',
      fotoAlt: 'Bebida gelada servida em copo com gelo e ervas',
    },
    {
      id: 'rest-7',
      nome: 'Torta Morna de Chocolate',
      descricao: 'Servida com calda de cacau e sorvete de creme.',
      preco: 28,
      duracao_min: 15,
      categoria: 'Sobremesas',
      destaque: false,
      esgotado: false,
      foto: '/assets/templates/restaurante/prato-8.webp',
      fotoAlt: 'Sobremesa de chocolate com sorvete e calda dourada',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: false, abre: '', fecha: '' },
    { dia: 'Terça-feira', aberto: true, abre: '11:30', fecha: '22:30' },
    { dia: 'Quarta-feira', aberto: true, abre: '11:30', fecha: '22:30' },
    { dia: 'Quinta-feira', aberto: true, abre: '11:30', fecha: '23:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '11:30', fecha: '23:30' },
    { dia: 'Sábado', aberto: true, abre: '12:00', fecha: '23:30' },
    { dia: 'Domingo', aberto: true, abre: '12:00', fecha: '17:00' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Gostaria de reservar uma mesa ou consultar o cardápio de hoje.',
  endereco: 'Rua Marília de Dirceu, 226 — Lourdes, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Rua+Marilia+de+Dirceu,+226,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/casabrasa.cozinha',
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
      ? 'Uma experiência gastronômica única!'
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
        ctaLabel="Fazer Pedido"
        ctaHref="#cardapio"
        cartCount={config.secoes?.cardapio !== false ? quantidadeTotal : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="restaurante"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel="Ver Cardápio"
          ctaPrimarioHref="#cardapio"
          ctaSecundarioLabel="Reservar Mesa"
          ctaSecundarioHref={
            config.restaurante?.permitirReservaMesa !== false ? '#reserva-mesa' : '#contato'
          }
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="restaurante"
          sectionId="destaques-cardapio"
          titulo="Pratos em Destaque"
          subtitulo="As escolhas da casa, preparadas na hora para você."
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
          titulo="Galeria da Casa"
          subtitulo="Nossos pratos, o ambiente e os momentos à mesa."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Nossa Cozinha"
          tituloContato="Reservas e Delivery"
          subtituloContato="Reserve sua mesa ou finalize seu pedido diretamente pelo WhatsApp."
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
          <stop offset="0%" stopColor="#140b06" />
          <stop offset="55%" stopColor="#241209" />
          <stop offset="100%" stopColor="#3a1c0a" />
        </linearGradient>
        <linearGradient id="thumbBrasa" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D9B36A" />
          <stop offset="55%" stopColor="#C98A4B" />
          <stop offset="100%" stopColor="#A66A35" />
        </linearGradient>
        <radialGradient id="thumbRestGlow" cx="0.78" cy="0.3" r="0.55">
          <stop offset="0%" stopColor="#C98A4B" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#C98A4B" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbRestBg)" />
      <rect width="320" height="180" fill="url(#thumbRestGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#C98A4B" strokeOpacity="0.38" />

      {/* topo / marca com cloche */}
      <g transform="translate(16, 14)" fill="none" stroke="#D9B36A" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M6 16 C3.5 16 2 13.5 3 11 C4 8.5 6.5 7.5 8.5 8.5 C10.5 4.5 19.5 4.5 21.5 8.5 C23.5 7.5 26 8.5 27 11 C28 13.5 26.5 16 24 16 V21 H6 Z" />
        <rect x="6" y="23" width="18" height="3" rx="1.5" fill="#D9B36A" stroke="none" />
      </g>
      <rect x="52" y="22" width="66" height="7" rx="3.5" fill="#FAF6F0" opacity="0.94" />
      <rect x="52" y="33" width="44" height="4" rx="2" fill="#DFD2BE" opacity="0.7" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbBrasa)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#1B1713" opacity="0.82" />

      {/* título editorial */}
      <rect x="22" y="58" width="152" height="13" rx="4" fill="#FAF6F0" />
      <rect x="22" y="77" width="92" height="13" rx="4" fill="url(#thumbBrasa)" />
      <rect x="22" y="99" width="140" height="5" rx="2.5" fill="#DFD2BE" opacity="0.72" />
      <rect x="22" y="109" width="112" height="5" rx="2.5" fill="#DFD2BE" opacity="0.52" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbBrasa)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="none" stroke="#C98A4B" strokeOpacity="0.6" />

      {/* prato à direita */}
      <g transform="translate(214, 50)">
        <circle cx="42" cy="42" r="38" fill="#151311" stroke="#C98A4B" strokeOpacity="0.55" strokeWidth="2" />
        <circle cx="42" cy="42" r="27" fill="#1E1A16" stroke="#D9B36A" strokeOpacity="0.5" strokeWidth="1.6" />
        <path d="M30 48 C34 38 50 38 54 48 C50 54 34 54 30 48 Z" fill="url(#thumbBrasa)" opacity="0.9" />
        <circle cx="42" cy="34" r="3.4" fill="#D9B36A" />
        <path d="M8 18 V66 M76 18 V66" stroke="#DFD2BE" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
      </g>

      {/* cartões de prato */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#151311" stroke="#C98A4B" strokeOpacity="0.36" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#151311" stroke="#C98A4B" strokeOpacity="0.36" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#151311" stroke="#C98A4B" strokeOpacity="0.36" />
    </svg>
  );
}
