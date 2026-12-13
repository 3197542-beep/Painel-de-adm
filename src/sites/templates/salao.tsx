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
 * Template Salão de Beleza — nível premium (ameixa profundo + rosa/magenta).
 * Linha visual rosa limpa e profissional (salão + manicure + cílios),
 * identidade própria Vision Web. Fotos de demonstração servidas do próprio
 * app em /assets/templates/salao/ (public/assets/templates/salao/*.webp),
 * sem imagem externa. Números e depoimentos nascem desligados/vazios de
 * propósito: nada de estatística ou avaliação inventada no site do cliente.
 */
export const SALAO_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Studio Lume',
  slogan: 'Beleza · Autoestima · Você',
  heroSelo: 'Studio de beleza · Agendamento online',
  heroPalavraDestaque: 'bonito',
  fraseDestaque:
    'Unhas impecáveis, cílios marcantes e cabelo tratado por especialistas, com horário marcado e sem espera. Seu momento de beleza, do seu jeito.',
  sobre:
    'O Studio Lume nasceu para ser o seu refúgio de cuidado: um espaço acolhedor onde cada detalhe é pensado para você sair se sentindo ainda mais bonita. Trabalhamos com produtos profissionais, materiais esterilizados e profissionais especialistas em unhas, cílios, sobrancelhas e cabelo. Agende online, escolha sua profissional e chegue só para relaxar.',
  corPrincipal: '#0E0709',
  corDestaque: '#FF6FA5',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/salao/hero.webp',
    alt: 'Interior do studio de beleza com cadeiras rosé e espelhos iluminados',
  },
  galeria: [
    {
      id: 'salao-g1',
      url: '/assets/templates/salao/galeria-1.webp',
      alt: 'Mãos com unhas delicadas ao lado de orquídeas roxas',
    },
    {
      id: 'salao-g2',
      url: '/assets/templates/salao/galeria-2.webp',
      alt: 'Parede de esmaltes coloridos para escolher a cor perfeita',
    },
    {
      id: 'salao-g3',
      url: '/assets/templates/salao/galeria-3.webp',
      alt: 'Esmaltação rosa sendo aplicada nas unhas',
    },
    {
      id: 'salao-g4',
      url: '/assets/templates/salao/galeria-4.webp',
      alt: 'Cabelo longo com ondas brilhantes após a escova',
    },
    {
      id: 'salao-g5',
      url: '/assets/templates/salao/galeria-5.webp',
      alt: 'Pincéis e produtos de maquiagem profissional',
    },
    {
      id: 'salao-g6',
      url: '/assets/templates/salao/galeria-6.webp',
      alt: 'Recepção acolhedora do studio com prateleiras de produtos',
    },
  ],
  secoes: {
    destaques: true,
    servicos: true,
    agendamento: true,
    especialistas: true,
    galeria: true,
    sobre: true,
    horarios: true,
    localizacao: true,
    contato: true,
    depoimentos: false,
    numeros: false,
    cardapio: false,
  },
  destaques: [
    {
      id: 'salao-d1',
      ativo: true,
      titulo: 'Especialistas em Beleza',
      subtitulo: 'Nail designer, lash designer e colorista dedicadas a você',
      icone: 'gem',
    },
    {
      id: 'salao-d2',
      ativo: true,
      titulo: 'Higiene e Segurança',
      subtitulo: 'Materiais esterilizados e descartáveis a cada atendimento',
      icone: 'shield',
    },
    {
      id: 'salao-d3',
      ativo: true,
      titulo: 'Agendamento Online',
      subtitulo: 'Escolha serviço, profissional, dia e horário em segundos',
      icone: 'clock',
    },
    {
      id: 'salao-d4',
      ativo: true,
      titulo: 'Ambiente Acolhedor',
      subtitulo: 'Um momento de pausa e cuidado pensado para você',
      icone: 'heart',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'salao-1',
      nome: 'Unhas em Gel',
      descricao:
        'Alongamento ou banho de gel com acabamento natural, resistência e esmaltação impecável que dura semanas.',
      preco: 140,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Unhas',
      destaque: true,
      foto: '/assets/templates/salao/servico-1.webp',
      fotoAlt: 'Unhas em gel alongadas com arte decorada',
    },
    {
      id: 'salao-2',
      nome: 'Manicure e Pedicure',
      descricao:
        'Cuidado completo de cutículas, hidratação profunda e esmaltação perfeita nas mãos e nos pés.',
      preco: 60,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Unhas',
      foto: '/assets/templates/salao/servico-2.webp',
      fotoAlt: 'Manicure cuidando das unhas da cliente no studio',
    },
    {
      id: 'salao-3',
      nome: 'Extensão de Cílios',
      descricao:
        'Fio a fio ou volume brasileiro com mapeamento personalizado para um olhar marcante e natural.',
      preco: 160,
      preco_a_partir: true,
      duracao_min: 120,
      categoria: 'Cílios',
      destaque: true,
      foto: '/assets/templates/salao/servico-3.webp',
      fotoAlt: 'Aplicação de extensão de cílios fio a fio',
    },
    {
      id: 'salao-4',
      nome: 'Escova Progressiva',
      descricao:
        'Alisamento com tratamento que reduz o volume, elimina o frizz e deixa o cabelo alinhado e brilhante.',
      preco: 220,
      preco_a_partir: true,
      duracao_min: 150,
      categoria: 'Cabelo',
      foto: '/assets/templates/salao/servico-4.webp',
      fotoAlt: 'Escova modelada com secador e escova profissional',
    },
    {
      id: 'salao-5',
      nome: 'Coloração e Mechas',
      descricao:
        'Mechas, morena iluminada ou coloração completa com diagnóstico dos fios e tratamento pós-química.',
      preco: 260,
      preco_a_partir: true,
      duracao_min: 180,
      categoria: 'Cabelo',
      destaque: true,
      foto: '/assets/templates/salao/servico-5.webp',
      fotoAlt: 'Coloração e mechas com papel alumínio no salão',
    },
    {
      id: 'salao-6',
      nome: 'Design de Sobrancelha',
      descricao:
        'Mapeamento facial personalizado com henna opcional para harmonizar e valorizar o seu olhar.',
      preco: 45,
      preco_a_partir: true,
      duracao_min: 40,
      categoria: 'Sobrancelhas',
      foto: '/assets/templates/salao/servico-7.webp',
      fotoAlt: 'Design de sobrancelha sendo feito com precisão',
    },
    {
      id: 'salao-7',
      nome: 'Maquiagem Profissional',
      descricao:
        'Produção social ou para eventos com pele iluminada, alta durabilidade e acabamento de foto.',
      preco: 150,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Maquiagem',
      foto: '/assets/templates/salao/servico-6.webp',
      fotoAlt: 'Maquiagem profissional sendo finalizada nos lábios',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '08:00', fecha: '20:00' },
    { dia: 'Terça-feira', aberto: true, abre: '08:00', fecha: '20:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '08:00', fecha: '20:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '08:00', fecha: '20:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '08:00', fecha: '20:00' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '20:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Vi o site do studio e gostaria de agendar um horário.',
  endereco: 'Rua dos Aimorés, 850 — Funcionários, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Rua+dos+Aimores,+850,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/studiolume.beleza',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 15,
    antecedencia_min: 60,
    limite_dias: 30,
    profissionais: [
      {
        id: 'salao-prof-1',
        nome: 'Camila Duarte',
        especialidade: 'Nail designer · unhas em gel e nail art',
        foto: '/assets/templates/salao/profissional-1.webp',
        fotoAlt: 'Retrato da nail designer Camila Duarte sorrindo',
      },
      {
        id: 'salao-prof-2',
        nome: 'Juliana Prado',
        especialidade: 'Lash designer · cílios e sobrancelhas',
        foto: '/assets/templates/salao/profissional-2.webp',
        fotoAlt: 'Retrato da lash designer Juliana Prado sorrindo',
      },
      {
        id: 'salao-prof-3',
        nome: 'Renata Alves',
        especialidade: 'Colorista · mechas e progressiva',
        foto: '/assets/templates/salao/profissional-3.webp',
        fotoAlt: 'Retrato da colorista Renata Alves sorrindo',
      },
    ],
  },
};

export function SalaoTemplate({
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
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Serviços' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Agendamento' }] : []),
    ...(temEquipe ? [{ href: '#especialistas', label: 'Equipe' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === SALAO_DEFAULT_CONFIG.nomeNegocio
      ? 'Realce o que há de mais bonito em você!'
      : config.nomeNegocio;

  const usandoDestaquePadrao = config.corDestaque.trim().toUpperCase() === '#FF6FA5';

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="salao"
      data-salao-padrao={usandoDestaquePadrao ? 'true' : 'false'}
      className="vw-site-root vw-site-modelo-salao"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="salao"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Agendar Agora' : 'WhatsApp'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="salao"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar Agora' : 'Chamar no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Conheça o Studio"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="salao"
          titulo="Serviços e Preços"
          subtitulo="Unhas, cílios, cabelo e sobrancelhas com valores transparentes e horário marcado."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Consultar'}
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="salao"
          titulo="Agende seu horário"
          subtitulo="Escolha o serviço, a profissional, o dia e o horário. Sem fila, sem espera."
          modoPreview={modoPreview}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="salao"
          titulo="Nossa Equipe"
          subtitulo="Especialistas prontas para cuidar de você. Escolha sua profissional ao agendar."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Dentro do Studio"
          subtitulo="Resultados, detalhes e o ambiente que espera por você."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre o Studio"
          tituloContato="Fale Conosco"
          subtituloContato="Tire dúvidas ou agende seu momento de beleza diretamente pelo WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function SalaoThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbSalaoBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#12080e" />
          <stop offset="55%" stopColor="#1f0e17" />
          <stop offset="100%" stopColor="#331423" />
        </linearGradient>
        <linearGradient id="thumbRose" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffb3cd" />
          <stop offset="55%" stopColor="#ff6fa5" />
          <stop offset="100%" stopColor="#e0457b" />
        </linearGradient>
        <radialGradient id="thumbSalaoGlow" cx="0.78" cy="0.28" r="0.55">
          <stop offset="0%" stopColor="#ff6fa5" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#ff6fa5" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbSalaoBg)" />
      <rect width="320" height="180" fill="url(#thumbSalaoGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#ff6fa5" strokeOpacity="0.38" />

      {/* topo / marca com lótus */}
      <g transform="translate(18, 16) scale(0.55)" stroke="#ff8fb8" strokeWidth="2.4" fill="none" strokeLinejoin="round">
        <path d="M20 7 C24.5 13 24.5 22 20 27 C15.5 22 15.5 13 20 7 Z" />
        <path d="M18.2 26.5 C12.5 23 10.5 16 12.5 10.5 C16.2 13 18.2 18.5 18.8 25.5" />
        <path d="M21.8 26.5 C27.5 23 29.5 16 27.5 10.5 C23.8 13 21.8 18.5 21.2 25.5" />
        <path d="M11 31.5 Q20 34 29 31.5" strokeLinecap="round" />
      </g>
      <rect x="48" y="22" width="66" height="7" rx="3.5" fill="#fff5f8" opacity="0.94" />
      <rect x="48" y="33" width="42" height="4" rx="2" fill="#e3bdcc" opacity="0.7" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbRose)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#2a0a18" opacity="0.8" />

      {/* título editorial */}
      <rect x="22" y="58" width="148" height="13" rx="4" fill="#fff5f8" />
      <rect x="22" y="77" width="94" height="13" rx="4" fill="url(#thumbRose)" />
      <rect x="22" y="99" width="138" height="5" rx="2.5" fill="#e3bdcc" opacity="0.72" />
      <rect x="22" y="109" width="110" height="5" rx="2.5" fill="#e3bdcc" opacity="0.52" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbRose)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="none" stroke="#ff6fa5" strokeOpacity="0.58" />

      {/* espelho do studio à direita */}
      <g transform="translate(216, 52)">
        <rect x="6" y="0" width="72" height="66" rx="10" fill="#180c11" stroke="#ff6fa5" strokeOpacity="0.45" />
        <rect x="14" y="8" width="56" height="50" rx="7" fill="#2a1420" />
        <g transform="translate(22, 12) scale(1.0)" stroke="#ffb3cd" strokeWidth="2" fill="none" strokeLinejoin="round">
          <path d="M20 7 C24.5 13 24.5 22 20 27 C15.5 22 15.5 13 20 7 Z" />
          <path d="M18.2 26.5 C12.5 23 10.5 16 12.5 10.5 C16.2 13 18.2 18.5 18.8 25.5" />
          <path d="M21.8 26.5 C27.5 23 29.5 16 27.5 10.5 C23.8 13 21.8 18.5 21.2 25.5" />
        </g>
        <rect x="18" y="72" width="48" height="8" rx="4" fill="#331423" stroke="#ff6fa5" strokeOpacity="0.38" />
        <rect x="38" y="80" width="8" height="10" fill="#331423" />
        <rect x="24" y="90" width="36" height="5" rx="2.5" fill="url(#thumbRose)" opacity="0.9" />
      </g>

      {/* cartões de serviço */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#180c11" stroke="#ff6fa5" strokeOpacity="0.34" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#180c11" stroke="#ff6fa5" strokeOpacity="0.34" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#180c11" stroke="#ff6fa5" strokeOpacity="0.34" />
    </svg>
  );
}
