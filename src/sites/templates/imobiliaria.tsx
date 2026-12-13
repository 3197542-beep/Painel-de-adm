import { AGENDA_CONFIG_PADRAO } from '../../lib/agenda';
import {
  SiteAgendamentoFluxo,
  SiteDepoimentos,
  SiteDestaques,
  SiteEspecialistas,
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
 * Template Imobiliária — nível premium (marfim claro + verde profundo/dourado).
 * Portfólio com fotos, preços e bairros; consultores e visita pelo WhatsApp.
 * Fotos de demonstração servidas do próprio app em
 * /assets/templates/imobiliaria/, sem imagem externa. Números e depoimentos
 * nascem desligados/vazios de propósito.
 */
export const IMOBILIARIA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Horizonte Imóveis',
  slogan: 'Compra, venda e locação premium',
  heroSelo: 'Imóveis selecionados · Visitas agendadas',
  heroPalavraDestaque: 'endereço',
  fraseDestaque:
    'Apartamentos, casas e salas comerciais selecionados com consultoria transparente e suporte completo na documentação.',
  sobre:
    'A Horizonte Imóveis atua na compra, venda e locação de imóveis residenciais e comerciais com curadoria, avaliação justa e clareza em cada etapa. Acompanhamos você da primeira visita à assinatura, com análise documental, orientação sobre financiamento e negociação conduzida por consultores especializados.',
  corPrincipal: '#0C2B26',
  corDestaque: '#C9A227',
  tema: 'claro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/imobiliaria/hero.webp',
    alt: 'Casa contemporânea iluminada ao entardecer com jardim amplo',
  },
  galeria: [
    {
      id: 'imob-g1',
      url: '/assets/templates/imobiliaria/galeria-1.webp',
      alt: 'Cozinha integrada clara com ilha central e bancadas de madeira',
    },
    {
      id: 'imob-g2',
      url: '/assets/templates/imobiliaria/galeria-2.webp',
      alt: 'Suíte elegante com cama ampla e iluminação natural',
    },
    {
      id: 'imob-g3',
      url: '/assets/templates/imobiliaria/galeria-3.webp',
      alt: 'Banheiro sofisticado com banheira e bancada clara',
    },
    {
      id: 'imob-g5',
      url: '/assets/templates/imobiliaria/galeria-5.webp',
      alt: 'Sala de jantar acolhedora com cadeiras verdes e plantas',
    },
    {
      id: 'imob-g6',
      url: '/assets/templates/imobiliaria/galeria-6.webp',
      alt: 'Casa moderna com piscina e área externa ensolarada',
    },
  ],
  secoes: {
    destaques: true,
    servicos: true,
    especialistas: true,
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
      id: 'imob-d1',
      ativo: true,
      titulo: 'Consultoria Especializada',
      subtitulo: 'Compra, venda, locação e investimento imobiliário',
      icone: 'award',
    },
    {
      id: 'imob-d2',
      ativo: true,
      titulo: 'Documentação Segura',
      subtitulo: 'Análise contratual e suporte até a assinatura',
      icone: 'shield',
    },
    {
      id: 'imob-d3',
      ativo: true,
      titulo: 'Visitas Agendadas',
      subtitulo: 'Horários combinados conforme a sua rotina',
      icone: 'clock',
    },
    {
      id: 'imob-d4',
      ativo: true,
      titulo: 'Atendimento Próximo',
      subtitulo: 'Acompanhamento direto pelo WhatsApp',
      icone: 'heart',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'imob-1',
      nome: 'Apartamento 3 Quartos — Savassi',
      descricao: '112m², suíte, varanda gourmet, 2 vagas cobertas e lazer completo no coração da Savassi.',
      preco: 980000,
      duracao_min: 45,
      categoria: 'Venda',
      destaque: true,
      foto: '/assets/templates/imobiliaria/imovel-1.webp',
      fotoAlt: 'Sala de estar clara e ampla de apartamento na Savassi',
    },
    {
      id: 'imob-2',
      nome: 'Casa Contemporânea — Pampulha',
      descricao: '240m² construídos, 4 quartos, jardim privativo e garagem ampla em rua tranquila.',
      preco: 1450000,
      duracao_min: 60,
      categoria: 'Venda',
      destaque: true,
      foto: '/assets/templates/imobiliaria/imovel-2.webp',
      fotoAlt: 'Fachada de casa contemporânea com jardim na Pampulha',
    },
    {
      id: 'imob-3',
      nome: 'Sala Comercial — Centro',
      descricao: '54m² para locação, recepção montada, ar-condicionado e portaria 24h. Valor mensal.',
      preco: 3200,
      duracao_min: 30,
      categoria: 'Locação',
      foto: '/assets/templates/imobiliaria/imovel-3.webp',
      fotoAlt: 'Sala comercial ampla com janelas e mesa de reunião',
    },
    {
      id: 'imob-4',
      nome: 'Cobertura Duplex — Funcionários',
      descricao: '185m², vista definitiva, 3 suítes, pé-direito alto e espaço gourmet privativo.',
      preco: 1790000,
      duracao_min: 60,
      categoria: 'Venda',
      destaque: true,
      foto: '/assets/templates/imobiliaria/imovel-4.webp',
      fotoAlt: 'Sala ampla de cobertura duplex com escada e janelas do chão ao teto',
    },
    {
      id: 'imob-5',
      nome: 'Studio Mobiliado — Locação',
      descricao: '38m² pronto para morar, próximo a comércios e transporte. Valor mensal de locação.',
      preco: 2650,
      duracao_min: 30,
      categoria: 'Locação',
      foto: '/assets/templates/imobiliaria/imovel-5.webp',
      fotoAlt: 'Studio mobiliado e iluminado pronto para morar',
    },
    {
      id: 'imob-6',
      nome: 'Avaliação e Regularização Imobiliária',
      descricao: 'Laudo de mercado, revisão contratual e assessoria completa para financiamento.',
      preco: null,
      duracao_min: 45,
      categoria: 'Consultoria',
      foto: '/assets/templates/imobiliaria/imovel-6.webp',
      fotoAlt: 'Assinatura de documentos imobiliários sobre a mesa',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '08:30', fecha: '18:30' },
    { dia: 'Terça-feira', aberto: true, abre: '08:30', fecha: '18:30' },
    { dia: 'Quarta-feira', aberto: true, abre: '08:30', fecha: '18:30' },
    { dia: 'Quinta-feira', aberto: true, abre: '08:30', fecha: '18:30' },
    { dia: 'Sexta-feira', aberto: true, abre: '08:30', fecha: '18:00' },
    { dia: 'Sábado', aberto: true, abre: '09:00', fecha: '13:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Gostaria de agendar uma visita ou saber mais sobre um imóvel.',
  endereco: 'Av. do Contorno, 6480 — Savassi, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Av.+do+Contorno,+6480,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/horizonteimoveisbh',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
    profissionais: [
      {
        id: 'imob-prof-1',
        nome: 'Marina Duarte',
        especialidade: 'Compra e venda residencial',
        foto: '/assets/templates/imobiliaria/profissional-1.webp',
        fotoAlt: 'Retrato da consultora Marina Duarte sorrindo',
      },
      {
        id: 'imob-prof-2',
        nome: 'Felipe Andrade',
        especialidade: 'Imóveis comerciais e investimento',
        foto: '/assets/templates/imobiliaria/profissional-2.webp',
        fotoAlt: 'Retrato do consultor Felipe Andrade de terno',
      },
      {
        id: 'imob-prof-3',
        nome: 'Paula Nogueira',
        especialidade: 'Locação e gestão de imóveis',
        foto: '/assets/templates/imobiliaria/profissional-3.webp',
        fotoAlt: 'Retrato da consultora Paula Nogueira sorrindo',
      },
    ],
  },
};

export function ImobiliariaTemplate({
  siteId,
  siteSlug,
  config,
  profissionais,
  modoPreview = false,
}: SiteTemplateProps) {
  const agendaAtiva = config.agenda?.ativa === true && config.secoes?.agendamento !== false;
  const qtdEquipe =
    profissionais !== undefined
      ? profissionais.length
      : config.agenda?.profissionais?.length ?? 0;
  const temEquipe = qtdEquipe > 0 && config.secoes?.especialistas !== false;
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Imóveis' }] : []),
    ...(temEquipe ? [{ href: '#especialistas', label: 'Consultores' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Agendar visita' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === IMOBILIARIA_DEFAULT_CONFIG.nomeNegocio
      ? 'Seu próximo endereço começa aqui.'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="imobiliaria"
      className="vw-site-root vw-site-modelo-imobiliaria"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="imobiliaria"
        navLinks={navLinks}
        ctaLabel="Agendar visita"
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="imobiliaria"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar visita' : 'Falar com consultor'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Ver imóveis"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="imobiliaria"
          titulo="Portfólio Selecionado"
          subtitulo="Imóveis para venda e locação com preço, bairro e visita agendada pelo WhatsApp."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel="Agendar visita"
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="imobiliaria"
          titulo="Nossos Consultores"
          subtitulo="Especialistas para conduzir sua compra, venda ou locação com segurança."
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="imobiliaria"
          titulo="Agende sua visita"
          subtitulo="Escolha o imóvel, o consultor e o melhor horário para conhecer pessoalmente."
          modoPreview={modoPreview}
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Ambientes que inspiram"
          subtitulo="Detalhes de imóveis selecionados pela nossa curadoria."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />
        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a Horizonte"
          tituloContato="Agende uma visita"
          subtituloContato="Fale com nossa equipe pelo WhatsApp para receber fotos, detalhes e agendar visita presencial."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function ImobiliariaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbImobBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fffdf6" />
          <stop offset="55%" stopColor="#f4efe2" />
          <stop offset="100%" stopColor="#e9dfc9" />
        </linearGradient>
        <linearGradient id="thumbOuro" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#e7c65a" />
          <stop offset="55%" stopColor="#c9a227" />
          <stop offset="100%" stopColor="#8a6d14" />
        </linearGradient>
        <radialGradient id="thumbImobGlow" cx="0.8" cy="0.22" r="0.55">
          <stop offset="0%" stopColor="#c9a227" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#c9a227" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbImobBg)" />
      <rect width="320" height="180" fill="url(#thumbImobGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#c9a227" strokeOpacity="0.48" />

      <g transform="translate(16, 14)" stroke="#0c2b26" strokeWidth="2.4" fill="none" strokeLinejoin="round">
        <path d="M8 29 V7 H21 V29 M21 16 H27 V29 M5 29 H30" strokeLinecap="round" />
        <path d="M12 12 H17 M12 17 H17 M12 22 H17" stroke="#c9a227" strokeLinecap="round" />
      </g>
      <rect x="54" y="22" width="76" height="7" rx="3.5" fill="#0c2b26" opacity="0.95" />
      <rect x="54" y="33" width="48" height="4" rx="2" fill="#7a6a45" opacity="0.78" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="#0c2b26" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#e7c65a" opacity="0.95" />

      <rect x="22" y="58" width="146" height="13" rx="4" fill="#0c2b26" />
      <rect x="22" y="77" width="96" height="13" rx="4" fill="url(#thumbOuro)" />
      <rect x="22" y="99" width="140" height="5" rx="2.5" fill="#7a6a45" opacity="0.74" />
      <rect x="22" y="109" width="112" height="5" rx="2.5" fill="#7a6a45" opacity="0.54" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="#0c2b26" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="#fffdf6" stroke="#c9a227" strokeOpacity="0.65" />

      <g transform="translate(208, 50)">
        <rect x="4" y="4" width="82" height="82" rx="12" fill="#0c2b26" />
        <g transform="translate(16, 12)" stroke="#e7c65a" strokeWidth="3" fill="none" strokeLinejoin="round">
          <path d="M12 50 V8 H38 V50 M38 24 H50 V50 M6 50 H56" strokeLinecap="round" />
          <path d="M19 17 H31 M19 26 H31 M19 35 H31" stroke="#fffdf6" strokeLinecap="round" />
        </g>
        <rect x="22" y="92" width="46" height="7" rx="3.5" fill="url(#thumbOuro)" opacity="0.95" />
      </g>

      <rect x="22" y="154" width="84" height="14" rx="5" fill="#fffdf6" stroke="#d8c690" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#fffdf6" stroke="#d8c690" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#fffdf6" stroke="#d8c690" />
    </svg>
  );
}
