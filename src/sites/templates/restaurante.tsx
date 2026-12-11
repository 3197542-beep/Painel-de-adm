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

export const RESTAURANTE_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Sabor Premium',
  heroSelo: 'Bem-vindo ao Sabor Premium',
  heroPalavraDestaque: 'única!',
  fraseDestaque:
    'Pratos preparados na hora, ambiente acolhedor e pedido prático direto para a cozinha.',
  sobre:
    'Cozinha autoral com receitas artesanais, carnes nobres, massas frescas e pizzas assadas na hora. Escolha seus pratos pelo cardápio online ou reserve sua mesa para momentos especiais.',
  corPrincipal: '#0D0909',
  corDestaque: '#E11D2A',
  tema: 'escuro',
  logo: null,
  heroFoto: null,
  galeria: [],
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
      titulo: 'Entrega na Região',
      subtitulo: 'Embalagem térmica para chegar quentinho',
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
    categorias: ['Carnes', 'Massas', 'Pizzas', 'Bebidas', 'Sobremesas'],
    formasPagamento: ['Pix', 'Cartão na entrega', 'Dinheiro'],
    tempoEstimado: '30 a 45 min',
    permitirReservaMesa: true,
  },
  servicos: [
    {
      id: 'rest-1',
      nome: 'Picanha Premium',
      descricao: 'Corte grelhado na brasa com arroz biro-biro e farofa artesanal.',
      preco: 89.9,
      duracao_min: 30,
      categoria: 'Carnes',
      destaque: true,
      esgotado: false,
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
  whatsapp: '5531966665555',
  mensagemWhatsapp: 'Olá! Gostaria de reservar uma mesa ou consultar o cardápio de hoje.',
  endereco: 'Rua Marília de Dirceu, 226 — Lourdes, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Rua+Marilia+de+Dirceu,+226,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/saborpremiumgrill',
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
          subtitulo="Escolhas da casa preparadas na hora para você."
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
          subtitulo="Nossos pratos, ambiente e momentos à mesa."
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
          <stop offset="0%" stopColor="#0d0909" />
          <stop offset="100%" stopColor="#260c0e" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#thumbRestBg)" />
      <circle cx="256" cy="84" r="68" fill="#e11d2a" opacity="0.22" />
      <rect x="14" y="14" width="292" height="20" rx="5" fill="#090606" opacity="0.82" />
      <rect x="24" y="21" width="52" height="6" rx="3" fill="#fecaca" />
      <rect x="246" y="18" width="50" height="12" rx="4" fill="#e11d2a" />

      <rect x="22" y="44" width="84" height="10" rx="5" fill="#e11d2a" opacity="0.35" />
      <rect x="22" y="60" width="124" height="11" rx="4" fill="#ffffff" />
      <rect x="22" y="76" width="86" height="11" rx="4" fill="#f87171" />
      <rect x="22" y="95" width="132" height="5" rx="2.5" fill="#a8a29e" opacity="0.7" />
      <rect x="22" y="110" width="66" height="18" rx="6" fill="#e11d2a" />
      <rect x="94" y="110" width="66" height="18" rx="6" fill="#271919" stroke="#ffffff" strokeOpacity="0.2" />

      <g transform="translate(212, 54)">
        <circle cx="42" cy="40" r="34" fill="#2a1616" stroke="#e11d2a" strokeWidth="3" />
        <circle cx="42" cy="40" r="22" fill="#180d0d" stroke="#fca5a5" strokeWidth="1.5" />
        <circle cx="42" cy="40" r="8" fill="#e11d2a" />
      </g>

      <rect x="22" y="140" width="64" height="24" rx="6" fill="#1b1111" stroke="#e11d2a" strokeOpacity="0.35" />
      <rect x="92" y="140" width="64" height="24" rx="6" fill="#1b1111" stroke="#e11d2a" strokeOpacity="0.35" />
      <rect x="162" y="140" width="64" height="24" rx="6" fill="#1b1111" stroke="#e11d2a" strokeOpacity="0.35" />
      <rect x="232" y="140" width="64" height="24" rx="6" fill="#1b1111" stroke="#e11d2a" strokeOpacity="0.35" />
    </svg>
  );
}
