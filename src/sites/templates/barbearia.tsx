import { AGENDA_CONFIG_PADRAO } from '../../lib/agenda';
import {
  SiteAgendamentoFluxo,
  SiteDepoimentos,
  SiteDestaques,
  SiteEspecialistas,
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
 * Template Barbearia — nível premium (preto profundo + dourado).
 * Fotos de demonstração servidas do próprio app em /assets/templates/barbearia/
 * (public/assets/templates/barbearia/*.webp), sem imagem externa.
 * Números e depoimentos nascem desligados/vazios de propósito: nada de
 * estatística ou avaliação inventada no site do cliente.
 */
export const BARBEARIA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Barbearia Imperial',
  slogan: 'Tradição, precisão e estilo',
  heroSelo: 'Barbearia premium · Agendamento online',
  heroPalavraDestaque: 'estilo',
  fraseDestaque:
    'Corte, barba e ritual completo com barbeiros especialistas, ambiente climatizado e horário marcado sem espera. Você chega, senta e sai pronto.',
  sobre:
    'A Barbearia Imperial nasceu para resgatar o ritual clássico da barbearia com o acabamento que o homem moderno exige. Cada atendimento começa com uma conversa sobre o seu estilo, passa pela navalha com toalha quente e termina com finalização profissional. Ambiente climatizado, materiais esterilizados a cada cliente e pontualidade de verdade: seu horário é só seu.',
  corPrincipal: '#101010',
  corDestaque: '#C8A24A',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/barbearia/hero.webp',
    alt: 'Interior premium da barbearia com cadeiras clássicas, tijolos aparentes e iluminação quente',
  },
  galeria: [
    {
      id: 'barb-g1',
      url: '/assets/templates/barbearia/galeria-1.webp',
      alt: 'Cadeira clássica de barbearia em couro capitonê',
    },
    {
      id: 'barb-g2',
      url: '/assets/templates/barbearia/galeria-2.webp',
      alt: 'Degradê navalhado com acabamento preciso na navalha',
    },
    {
      id: 'barb-g3',
      url: '/assets/templates/barbearia/galeria-3.webp',
      alt: 'Barbeiro especialista finalizando o corte do cliente',
    },
    {
      id: 'barb-g4',
      url: '/assets/templates/barbearia/galeria-4.webp',
      alt: 'Ferramentas profissionais douradas alinhadas na bancada',
    },
    {
      id: 'barb-g5',
      url: '/assets/templates/barbearia/galeria-5.webp',
      alt: 'Kit completo de barbearia: máquina, tesoura, navalha e pomada',
    },
    {
      id: 'barb-g6',
      url: '/assets/templates/barbearia/galeria-6.webp',
      alt: 'Detalhes do ritual: tesoura, secador profissional e caixa de madeira',
    },
  ],
  secoes: {
    destaques: true,
    servicos: true,
    agendamento: true,
    galeria: true,
    sobre: true,
    horarios: true,
    localizacao: true,
    contato: true,
    especialistas: true,
    depoimentos: false,
    numeros: false,
    cardapio: false,
  },
  destaques: [
    {
      id: 'barb-d1',
      ativo: true,
      titulo: 'Barbeiros Especialistas',
      subtitulo: 'Equipe sênior em degradê, barba desenhada e visagismo',
      icone: 'crown',
    },
    {
      id: 'barb-d2',
      ativo: true,
      titulo: 'Sem Espera, Sem Atraso',
      subtitulo: 'Agende online e seja atendido no horário marcado',
      icone: 'clock',
    },
    {
      id: 'barb-d3',
      ativo: true,
      titulo: 'Ritual Completo',
      subtitulo: 'Toalha quente, navalha e finalização profissional',
      icone: 'gem',
    },
    {
      id: 'barb-d4',
      ativo: true,
      titulo: 'Higiene Rigorosa',
      subtitulo: 'Materiais esterilizados e descartáveis a cada cliente',
      icone: 'shield',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'barb-1',
      nome: 'Corte Premium',
      descricao:
        'Consulta de estilo, corte na tesoura e máquina, acabamento na navalha, lavagem e finalização com pomada profissional.',
      preco: 60,
      duracao_min: 45,
      categoria: 'Cortes',
      destaque: true,
      foto: '/assets/templates/barbearia/servico-1.webp',
      fotoAlt: 'Barbeiro finalizando corte masculino com acabamento preciso',
    },
    {
      id: 'barb-2',
      nome: 'Degradê Navalhado',
      descricao:
        'Fade perfeito do zero ao topo, transição limpa sem marcações e contorno desenhado na navalha.',
      preco: 55,
      duracao_min: 40,
      categoria: 'Cortes',
      foto: '/assets/templates/barbearia/servico-2.webp',
      fotoAlt: 'Máquina profissional fazendo o degradê na nuca do cliente',
    },
    {
      id: 'barb-3',
      nome: 'Barba com Toalha Quente',
      descricao:
        'Ritual clássico: toalha quente, óleo pré-barba, navalha, modelagem sob medida e balm hidratante.',
      preco: 50,
      duracao_min: 40,
      categoria: 'Barba',
      destaque: true,
      foto: '/assets/templates/barbearia/servico-3.webp',
      fotoAlt: 'Barbear com navalha em ambiente escuro e premium',
    },
    {
      id: 'barb-4',
      nome: 'Combo Imperial',
      descricao:
        'Corte premium + barba com toalha quente + sobrancelha. O ritual completo para sair impecável.',
      preco: 95,
      duracao_min: 80,
      categoria: 'Combos',
      destaque: true,
      foto: '/assets/templates/barbearia/servico-4.webp',
      fotoAlt: 'Cliente recebendo atendimento completo na cadeira da barbearia',
    },
    {
      id: 'barb-5',
      nome: 'Pigmentação e Camuflagem',
      descricao:
        'Cobertura de falhas e fios brancos com pigmento de aspecto natural, aplicado por especialista.',
      preco: 70,
      preco_a_partir: true,
      duracao_min: 50,
      categoria: 'Extras',
      foto: '/assets/templates/barbearia/servico-5.webp',
      fotoAlt: 'Profissional aplicando pigmentação no cabelo do cliente',
    },
    {
      id: 'barb-6',
      nome: 'Sobrancelha na Navalha',
      descricao:
        'Limpeza e desenho discreto mantendo o formato natural do rosto, com acabamento na navalha.',
      preco: 30,
      duracao_min: 15,
      categoria: 'Extras',
      foto: '/assets/templates/barbearia/servico-6.webp',
      fotoAlt: 'Desenho de sobrancelha e barba com navalha em foto preto e branco',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '09:00', fecha: '20:00' },
    { dia: 'Terça-feira', aberto: true, abre: '09:00', fecha: '20:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '09:00', fecha: '20:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '09:00', fecha: '20:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '09:00', fecha: '20:00' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Vi o site da barbearia e gostaria de agendar um horário.',
  endereco: 'Av. Getúlio Vargas, 1420 — Savassi, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Av.+Getulio+Vargas,+1420,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/barbeariaimperial',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 10,
    antecedencia_min: 60,
    limite_dias: 30,
    profissionais: [
      {
        id: 'barb-p1',
        nome: 'Rafael Costa',
        especialidade: 'Mestre barbeiro · cortes clássicos e visagismo',
        foto: '/assets/templates/barbearia/profissional-1.webp',
        fotoAlt: 'Retrato do mestre barbeiro Rafael Costa',
      },
      {
        id: 'barb-p2',
        nome: 'Diego Almeida',
        especialidade: 'Especialista em degradê e desenhos',
        foto: '/assets/templates/barbearia/profissional-2.webp',
        fotoAlt: 'Retrato do barbeiro Diego Almeida',
      },
      {
        id: 'barb-p3',
        nome: 'Thiago Santos',
        especialidade: 'Barba desenhada e pigmentação',
        foto: '/assets/templates/barbearia/profissional-3.webp',
        fotoAlt: 'Retrato do barbeiro Thiago Santos',
      },
    ],
  },
};

export function BarbeariaTemplate({
  siteId,
  siteSlug,
  config,
  profissionais,
  modoPreview = false,
}: SiteTemplateProps) {
  const agendaAtiva = config.agenda?.ativa === true && config.secoes?.agendamento !== false;
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temEquipe =
    config.secoes?.especialistas !== false &&
    ((profissionais?.length ?? 0) > 0 || (config.agenda?.profissionais?.length ?? 0) > 0);
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Serviços' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Agendamento' }] : []),
    ...(temEquipe ? [{ href: '#especialistas', label: 'Barbeiros' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === BARBEARIA_DEFAULT_CONFIG.nomeNegocio
      ? 'Mais que um corte, um estilo de vida!'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="barbearia"
      className="vw-site-root vw-site-modelo-barbearia"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="barbearia"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Agendar Agora' : 'WhatsApp'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="barbearia"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar Meu Horário' : 'Chamar no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Ver Serviços e Preços"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="barbearia"
          titulo="Serviços e Preços"
          subtitulo="Valores transparentes, sem surpresa. Escolha o ritual e agende em segundos."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Consultar'}
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="barbearia"
          titulo="Agende seu horário"
          subtitulo="Escolha o serviço, o barbeiro, o dia e o horário. Sem fila, sem espera."
          modoPreview={modoPreview}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="barbearia"
          titulo="Nossos Barbeiros"
          subtitulo="Escolha seu profissional de preferência ao agendar."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Dentro da Imperial"
          subtitulo="O ambiente, as ferramentas e o acabamento que você encontra aqui."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a Barbearia"
          tituloContato="Pronto para o próximo corte?"
          subtituloContato="Chame no WhatsApp ou agende online e garanta seu horário com o barbeiro da sua preferência."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function BarbeariaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbBarbBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#101010" />
          <stop offset="55%" stopColor="#161616" />
          <stop offset="100%" stopColor="#241a0c" />
        </linearGradient>
        <linearGradient id="thumbGold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#E3C98A" />
          <stop offset="55%" stopColor="#C8A24A" />
          <stop offset="100%" stopColor="#9A7B34" />
        </linearGradient>
        <radialGradient id="thumbGlow" cx="0.78" cy="0.3" r="0.55">
          <stop offset="0%" stopColor="#C8A24A" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#C8A24A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbBarbBg)" />
      <rect width="320" height="180" fill="url(#thumbGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#C8A24A" strokeOpacity="0.35" />

      {/* topo / marca */}
      <path d="M22 30 L26 22 L32 27 L38 22 L42 30 Z" fill="url(#thumbGold)" />
      <rect x="50" y="24" width="72" height="7" rx="3.5" fill="#f7f1e3" opacity="0.92" />
      <rect x="50" y="35" width="44" height="4" rx="2" fill="#c9bba3" opacity="0.65" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbGold)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#1A1712" opacity="0.8" />

      {/* título editorial */}
      <rect x="22" y="58" width="150" height="13" rx="4" fill="#f7f1e3" />
      <rect x="22" y="77" width="96" height="13" rx="4" fill="url(#thumbGold)" />
      <rect x="22" y="99" width="140" height="5" rx="2.5" fill="#c9bba3" opacity="0.7" />
      <rect x="22" y="109" width="112" height="5" rx="2.5" fill="#c9bba3" opacity="0.5" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbGold)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="none" stroke="#C8A24A" strokeOpacity="0.55" />

      {/* cadeira / espelho à direita */}
      <g transform="translate(216, 52)">
        <rect x="6" y="0" width="72" height="66" rx="8" fill="#111111" stroke="#C8A24A" strokeOpacity="0.4" />
        <rect x="14" y="8" width="56" height="50" rx="6" fill="#1d160b" />
        <circle cx="42" cy="24" r="10" fill="none" stroke="#E3C98A" strokeWidth="2.2" />
        <path d="M30 50 L42 34 L54 50" fill="none" stroke="#E3C98A" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="18" y="72" width="48" height="8" rx="4" fill="#2a2012" stroke="#C8A24A" strokeOpacity="0.35" />
        <rect x="38" y="80" width="8" height="10" fill="#2a2012" />
        <rect x="24" y="90" width="36" height="5" rx="2.5" fill="url(#thumbGold)" opacity="0.85" />
      </g>

      {/* cartões de serviço */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#111111" stroke="#C8A24A" strokeOpacity="0.3" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#111111" stroke="#C8A24A" strokeOpacity="0.3" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#111111" stroke="#C8A24A" strokeOpacity="0.3" />
    </svg>
  );
}
