import { AGENDA_CONFIG_PADRAO } from '../../lib/agenda';
import {
  SiteAgendamentoFluxo,
  SiteDepoimentos,
  SiteDestaques,
  SiteFaixaInfoRapida,
  SiteGaleriaCarousel,
  SiteHeader,
  SiteHero,
  SiteNumeros,
  SiteServicosGrid,
  SiteSobreHorariosContatoRodape,
} from '../sections';
import type { SiteConfig } from '../types';
import { construirVariaveisSite, type SiteTemplateProps } from './shared';

/**
 * Template Loja Virtual — nível premium (vitrine clara + índigo).
 * Catálogo com fotos, preços e categorias; pedido e retirada pelo WhatsApp.
 * Fotos de demonstração servidas do próprio app em
 * /assets/templates/loja-virtual/, sem imagem externa. Números e
 * depoimentos nascem desligados/vazios de propósito.
 */
export const LOJA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'TechPrime Store',
  slogan: 'Tecnologia com garantia local',
  heroSelo: 'Loja de tecnologia · Pronta entrega',
  heroPalavraDestaque: 'rotina.',
  fraseDestaque:
    'Áudio, setup, wearables e acessórios selecionados com garantia local, pronta entrega e atendimento rápido pelo WhatsApp.',
  sobre:
    'A TechPrime Store seleciona tecnologia para o dia a dia com curadoria de verdade: produtos testados, garantia local e suporte de quem entende do assunto. Compre pelo catálogo, tire dúvidas no WhatsApp e escolha entre retirada na loja ou entrega rápida na região, com pagamento facilitado e troca assistida.',
  corPrincipal: '#0F172A',
  corDestaque: '#4F46E5',
  tema: 'claro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/loja-virtual/hero.webp',
    alt: 'Produtos de tecnologia organizados em mesa clara: celular, fone e relógio',
  },
  galeria: [
    {
      id: 'loja-g1',
      url: '/assets/templates/loja-virtual/galeria-1.webp',
      alt: 'Mesa de trabalho com notebook, monitor e acessórios de tecnologia',
    },
    {
      id: 'loja-g2',
      url: '/assets/templates/loja-virtual/galeria-2.webp',
      alt: 'Equipe trabalhando com notebooks e acessórios em mesa compartilhada',
    },
    {
      id: 'loja-g3',
      url: '/assets/templates/loja-virtual/galeria-3.webp',
      alt: 'Caixas de produtos organizadas no estoque para envio',
    },
    {
      id: 'loja-g4',
      url: '/assets/templates/loja-virtual/galeria-4.webp',
      alt: 'Fone de ouvido premium em close sobre mesa de madeira',
    },
    {
      id: 'loja-g5',
      url: '/assets/templates/loja-virtual/galeria-5.webp',
      alt: 'Atendimento ao cliente no balcão da loja de tecnologia',
    },
    {
      id: 'loja-g6',
      url: '/assets/templates/loja-virtual/galeria-6.webp',
      alt: 'Clientes conversando com notebooks em ambiente acolhedor',
    },
  ],
  secoes: {
    destaques: true,
    servicos: true,
    especialistas: false,
    agendamento: false,
    sobre: true,
    galeria: true,
    horarios: true,
    localizacao: true,
    contato: true,
    depoimentos: false,
    numeros: false,
    cardapio: false,
  },
  destaques: [
    {
      id: 'loja-d1',
      ativo: true,
      titulo: 'Entrega e Retirada',
      subtitulo: 'Retire na loja ou receba rápido na região',
      icone: 'truck',
    },
    {
      id: 'loja-d2',
      ativo: true,
      titulo: 'Garantia Local',
      subtitulo: 'Suporte e troca assistida sem burocracia',
      icone: 'shield',
    },
    {
      id: 'loja-d3',
      ativo: true,
      titulo: 'Produtos Testados',
      subtitulo: 'Curadoria de áudio, setup e acessórios',
      icone: 'star',
    },
    {
      id: 'loja-d4',
      ativo: true,
      titulo: 'Atendimento no WhatsApp',
      subtitulo: 'Tire dúvidas e reserve seu produto em minutos',
      icone: 'headphones',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'loja-1',
      nome: 'Headphone Bluetooth ANC',
      descricao: 'Cancelamento ativo de ruído, bateria de longa duração e carregamento rápido USB-C.',
      preco: 349.9,
      duracao_min: 30,
      categoria: 'Áudio',
      destaque: true,
      foto: '/assets/templates/loja-virtual/produto-1.webp',
      fotoAlt: 'Headphone bluetooth preto sobre mesa clara com teclado e mouse',
    },
    {
      id: 'loja-2',
      nome: 'Teclado Mecânico Compacto',
      descricao: 'Switches silenciosos, layout compacto e estrutura reforçada para trabalho e jogos.',
      preco: 289,
      duracao_min: 30,
      categoria: 'Setup',
      foto: '/assets/templates/loja-virtual/produto-2.webp',
      fotoAlt: 'Teclado mecânico compacto preto sobre superfície de mármore',
    },
    {
      id: 'loja-3',
      nome: 'Carregador Turbo GaN 65W',
      descricao: 'Carregamento rápido USB-C para smartphone, tablet e notebook em um só carregador.',
      preco: 159,
      duracao_min: 30,
      categoria: 'Acessórios',
      foto: '/assets/templates/loja-virtual/produto-3.webp',
      fotoAlt: 'Carregador rápido branco com cabo USB-C enrolado',
    },
    {
      id: 'loja-4',
      nome: 'Smartwatch Esportivo',
      descricao: 'Tela brilhante, monitoramento de atividades e resistência à água para o dia a dia.',
      preco: 429,
      duracao_min: 30,
      categoria: 'Wearables',
      destaque: true,
      foto: '/assets/templates/loja-virtual/produto-4.webp',
      fotoAlt: 'Smartwatch no pulso exibindo aplicativos na tela',
    },
    {
      id: 'loja-5',
      nome: 'Suporte Elevado para Setup',
      descricao: 'Eleva monitor ou notebook, organiza a mesa e melhora a postura no home office.',
      preco: 149.9,
      duracao_min: 30,
      categoria: 'Setup',
      foto: '/assets/templates/loja-virtual/produto-5.webp',
      fotoAlt: 'Setup de trabalho com monitor elevado, teclado e iluminação ambiente',
    },
    {
      id: 'loja-6',
      nome: 'Mouse Sem Fio Silencioso',
      descricao: 'Sensor de alta precisão, clique silencioso e conexão sem fio para máxima produtividade.',
      preco: 119,
      duracao_min: 30,
      categoria: 'Setup',
      foto: '/assets/templates/loja-virtual/produto-6.webp',
      fotoAlt: 'Mouse sem fio ergonômico sobre fundo claro',
    },
    {
      id: 'loja-7',
      nome: 'Caixa de Som Bluetooth',
      descricao: 'Som potente e portátil, resistente a respingos e com bateria para o dia inteiro.',
      preco: 249.9,
      duracao_min: 30,
      categoria: 'Áudio',
      destaque: true,
      foto: '/assets/templates/loja-virtual/produto-7.webp',
      fotoAlt: 'Caixa de som bluetooth portátil preta sobre mesa de madeira',
    },
    {
      id: 'loja-8',
      nome: 'Mochila Tech',
      descricao: 'Compartimento acolchoado para notebook, bolsos organizadores e tecido resistente.',
      preco: 199.9,
      duracao_min: 30,
      categoria: 'Acessórios',
      foto: '/assets/templates/loja-virtual/produto-8.webp',
      fotoAlt: 'Mochila tech preta apoiada em parede clara',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Terça-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Quarta-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Quinta-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Sexta-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Sábado', aberto: true, abre: '09:00', fecha: '14:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Vi o catálogo da loja e gostaria de consultar disponibilidade.',
  endereco: 'Av. Afonso Pena, 2150 — Centro, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Av.+Afonso+Pena,+2150,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/techprimestorebh',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
  },
};

export function LojaVirtualTemplate({
  siteId,
  siteSlug,
  config,
  profissionais,
  modoPreview = false,
}: SiteTemplateProps) {
  const agendaAtiva = config.agenda?.ativa === true && config.secoes?.agendamento !== false;
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Catálogo' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Agendar' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'A Loja' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Pedidos' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === LOJA_DEFAULT_CONFIG.nomeNegocio
      ? 'Tecnologia que cabe na sua rotina.'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="loja-virtual"
      className="vw-site-root vw-site-modelo-loja-virtual"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="loja-virtual"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Agendar' : 'Pedir agora'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="loja-virtual"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar atendimento' : 'Pedir no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Explorar catálogo"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="loja-virtual"
          titulo="Catálogo da Loja"
          subtitulo="Produtos em destaque com preço na vitrine. Consulte disponibilidade e reserve pelo WhatsApp."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Pedir'}
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="loja-virtual"
          titulo="Agende seu atendimento"
          subtitulo="Escolha o produto ou serviço, a data e o melhor horário para retirar ou receber orientação."
          modoPreview={modoPreview}
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Por dentro da loja"
          subtitulo="Produtos, atendimento e bastidores da TechPrime."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />
        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a loja"
          tituloContato="Fazer pedido"
          subtituloContato="Envie o item escolhido pelo WhatsApp para combinar entrega ou retirada na loja."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function LojaVirtualThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbLojaBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#eef2ff" />
          <stop offset="100%" stopColor="#e0e7ff" />
        </linearGradient>
        <linearGradient id="thumbIndigo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="55%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#3730a3" />
        </linearGradient>
        <radialGradient id="thumbLojaGlow" cx="0.8" cy="0.22" r="0.55">
          <stop offset="0%" stopColor="#818cf8" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbLojaBg)" />
      <rect width="320" height="180" fill="url(#thumbLojaGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#4f46e5" strokeOpacity="0.36" />

      <g transform="translate(16, 14)" stroke="#4f46e5" strokeWidth="2.4" fill="none" strokeLinejoin="round">
        <path d="M7 12 H27 L25.5 29 H8.5 Z" />
        <path d="M13 15 V10 a4 4 0 0 1 8 0 v5" strokeLinecap="round" />
      </g>
      <rect x="54" y="22" width="72" height="7" rx="3.5" fill="#0f172a" opacity="0.94" />
      <rect x="54" y="33" width="46" height="4" rx="2" fill="#64748b" opacity="0.72" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbIndigo)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#ffffff" opacity="0.92" />

      <rect x="22" y="58" width="142" height="13" rx="4" fill="#0f172a" />
      <rect x="22" y="77" width="98" height="13" rx="4" fill="url(#thumbIndigo)" />
      <rect x="22" y="99" width="140" height="5" rx="2.5" fill="#64748b" opacity="0.72" />
      <rect x="22" y="109" width="112" height="5" rx="2.5" fill="#64748b" opacity="0.52" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbIndigo)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="#ffffff" stroke="#c7d2fe" />

      <g transform="translate(208, 52)">
        <rect x="4" y="4" width="82" height="78" rx="14" fill="#ffffff" stroke="#c7d2fe" />
        <g transform="translate(20, 14)" stroke="#4f46e5" strokeWidth="3" fill="none" strokeLinejoin="round">
          <path d="M8 18 H42 L39.5 48 H10.5 Z" />
          <path d="M18 21 V14 a7 7 0 0 1 14 0 v7" strokeLinecap="round" />
        </g>
        <rect x="22" y="88" width="46" height="7" rx="3.5" fill="url(#thumbIndigo)" opacity="0.92" />
      </g>

      <rect x="22" y="154" width="84" height="14" rx="5" fill="#ffffff" stroke="#c7d2fe" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#ffffff" stroke="#c7d2fe" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#ffffff" stroke="#c7d2fe" />
    </svg>
  );
}
