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

export const BARBEARIA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Barbearia Elite',
  heroSelo: 'Barbearia Elite',
  heroPalavraDestaque: 'estilo',
  fraseDestaque:
    'Qualidade, conforto e atendimento pontual em um só lugar para você cuidar do visual sem pressa.',
  sobre:
    'Unimos técnicas tradicionais de barbearia com acabamento moderno em um ambiente tranquilo e higienizado. Cada atendimento respeita o formato do seu rosto e o seu estilo.',
  corPrincipal: '#0B0B0B',
  corDestaque: '#D99B26',
  tema: 'escuro',
  logo: null,
  heroFoto: null,
  galeria: [],
  secoes: {
    destaques: true,
    servicos: true,
    agendamento: true,
    galeria: true,
    sobre: true,
    horarios: true,
    localizacao: true,
    contato: true,
    especialistas: false,
    depoimentos: false,
    numeros: false,
    cardapio: false,
  },
  destaques: [
    {
      id: 'barb-d1',
      ativo: true,
      titulo: 'Profissionais Especializados',
      subtitulo: 'Cortes clássicos e modernos com atenção aos detalhes',
      icone: 'crown',
    },
    {
      id: 'barb-d2',
      ativo: true,
      titulo: 'Ambiente Premium',
      subtitulo: 'Espaço climatizado e preparado para o seu conforto',
      icone: 'gem',
    },
    {
      id: 'barb-d3',
      ativo: true,
      titulo: 'Agendamento Online',
      subtitulo: 'Escolha o serviço, dia e horário em segundos',
      icone: 'zap',
    },
    {
      id: 'barb-d4',
      ativo: true,
      titulo: 'Atendimento Higienizado',
      subtitulo: 'Materiais esterilizados a cada atendimento',
      icone: 'shield',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'barb-1',
      nome: 'Corte Masculino',
      descricao: 'Corte na tesoura e máquina com acabamento na navalha e lavagem final.',
      preco: 50,
      duracao_min: 40,
    },
    {
      id: 'barb-2',
      nome: 'Barba Premium',
      descricao: 'Modelagem com toalha quente, hidratação e alinhamento na navalha.',
      preco: 40,
      duracao_min: 30,
    },
    {
      id: 'barb-3',
      nome: 'Sobrancelha',
      descricao: 'Limpeza discreta mantendo o desenho natural do rosto.',
      preco: 30,
      duracao_min: 15,
    },
    {
      id: 'barb-4',
      nome: 'Combo Elite',
      descricao: 'Corte completo + barba com toalha quente para sair pronto.',
      preco: 70,
      duracao_min: 60,
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '09:00', fecha: '19:00' },
    { dia: 'Terça-feira', aberto: true, abre: '09:00', fecha: '19:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '09:00', fecha: '19:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '09:00', fecha: '20:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '09:00', fecha: '20:00' },
    { dia: 'Sábado', aberto: true, abre: '08:30', fecha: '17:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Vi o site e gostaria de agendar um horário.',
  endereco: 'Av. Getúlio Vargas, 1420 — Savassi, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Av.+Getulio+Vargas,+1420,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/barbeariaelite',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 10,
    antecedencia_min: 60,
    limite_dias: 30,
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
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Serviços' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Agendamento' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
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
          ctaPrimarioLabel={agendaAtiva ? 'Agendar Agora' : 'Chamar no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Conheça a Barbearia"
          ctaSecundarioHref="#sobre"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="barbearia"
          titulo="Nossos Serviços"
          subtitulo="Cuidados completos com horário marcado e valores transparentes."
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
          subtitulo="Escolha o serviço, a data e o horário disponível."
          modoPreview={modoPreview}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          titulo="Nossos Barbeiros"
          subtitulo="Escolha seu profissional de preferência ao agendar."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Galeria de Resultados"
          subtitulo="Cortes, acabamentos e detalhes do nosso atendimento."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a Barbearia"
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
          <stop offset="0%" stopColor="#09090b" />
          <stop offset="100%" stopColor="#1b150c" />
        </linearGradient>
        <linearGradient id="thumbGold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffd36b" />
          <stop offset="100%" stopColor="#c98a12" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#thumbBarbBg)" />
      <circle cx="255" cy="78" r="68" fill="#d99b26" opacity="0.16" />
      <rect x="14" y="14" width="292" height="20" rx="5" fill="#050505" opacity="0.85" />
      <path d="M24 26 L27 20 L31 24 L35 20 L38 26 Z" fill="url(#thumbGold)" />
      <rect x="44" y="21" width="54" height="6" rx="3" fill="#f5e6c4" opacity="0.8" />
      <rect x="246" y="18" width="50" height="12" rx="4" fill="url(#thumbGold)" />

      <rect x="22" y="52" width="128" height="11" rx="4" fill="#f8fafc" />
      <rect x="22" y="69" width="84" height="11" rx="4" fill="url(#thumbGold)" />
      <rect x="22" y="88" width="136" height="5" rx="2.5" fill="#a8a29e" opacity="0.7" />
      <rect x="22" y="106" width="82" height="18" rx="6" fill="url(#thumbGold)" />

      <rect x="22" y="138" width="64" height="26" rx="6" fill="#171411" stroke="#d99b26" strokeOpacity="0.35" />
      <rect x="92" y="138" width="64" height="26" rx="6" fill="#171411" stroke="#d99b26" strokeOpacity="0.35" />
      <rect x="162" y="138" width="64" height="26" rx="6" fill="#171411" stroke="#d99b26" strokeOpacity="0.35" />
      <rect x="232" y="138" width="64" height="26" rx="6" fill="#171411" stroke="#d99b26" strokeOpacity="0.35" />

      <g transform="translate(218, 52)" stroke="#f5c04f" strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="18" cy="58" r="8" />
        <circle cx="46" cy="58" r="8" />
        <path d="M24 51 L46 14" />
        <path d="M40 51 L18 14" />
      </g>
    </svg>
  );
}
