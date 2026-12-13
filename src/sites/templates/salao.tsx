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

export const SALAO_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Seu Salão',
  slogan: 'Beleza · Autoestima · Você',
  heroSelo: 'Seu momento de beleza começa aqui',
  heroPalavraDestaque: 'bonito',
  fraseDestaque:
    'Unhas impecáveis, maquiagem perfeita e sobrancelhas que valorizam o seu olhar em um atendimento acolhedor.',
  sobre:
    'Um espaço pensado para o seu cuidado completo, com profissionais especializados, materiais esterilizados e agendamento online rápido e transparente.',
  corPrincipal: '#0E0709',
  corDestaque: '#FF6FA5',
  tema: 'escuro',
  logo: null,
  heroFoto: null,
  galeria: [],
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
      titulo: 'Profissionais Especializadas',
      subtitulo: 'Atendimento dedicado para realçar a sua beleza natural',
      icone: 'gem',
    },
    {
      id: 'salao-d2',
      ativo: true,
      titulo: 'Higiene e Segurança em Primeiro Lugar',
      subtitulo: 'Materiais esterilizados e ambiente cuidadosamente higienizado',
      icone: 'shield',
    },
    {
      id: 'salao-d3',
      ativo: true,
      titulo: 'Agendamento Online',
      subtitulo: 'Escolha serviço, profissional, data e horário em instantes',
      icone: 'clock',
    },
    {
      id: 'salao-d4',
      ativo: true,
      titulo: 'Ambiente Acolhedor',
      subtitulo: 'Um momento de pausa e cuidado pensado especialmente para você',
      icone: 'heart',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'salao-1',
      nome: 'Alongamento de Unhas (Exemplo)',
      descricao: 'Alongamento com acabamento natural, resistência e esmaltação em gel.',
      preco: 140,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Unhas',
    },
    {
      id: 'salao-2',
      nome: 'Manicure e Pedicure (Exemplo)',
      descricao: 'Cuidado completo de cutículas, hidratação e esmaltação impecável.',
      preco: 49.9,
      preco_a_partir: true,
      duracao_min: 45,
      categoria: 'Unhas',
    },
    {
      id: 'salao-3',
      nome: 'Design de Sobrancelhas (Exemplo)',
      descricao: 'Mapeamento facial personalizado com opção de henna para harmonizar o olhar.',
      preco: 39.9,
      preco_a_partir: true,
      duracao_min: 40,
      categoria: 'Sobrancelhas',
    },
    {
      id: 'salao-4',
      nome: 'Maquiagem Profissional (Exemplo)',
      descricao: 'Produção social ou para eventos com alta durabilidade e pele iluminada.',
      preco: 99.9,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Maquiagem',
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
  mensagemWhatsapp: 'Olá! Gostaria de agendar um horário no salão.',
  endereco: 'Av. das Flores, 123 — Centro, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/seusalao',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 15,
    antecedencia_min: 60,
    limite_dias: 30,
    profissionais: [
      {
        id: 'salao-prof-1',
        nome: 'Profissional 1 (Exemplo)',
        especialidade: 'Manicure & Nail Designer',
      },
      {
        id: 'salao-prof-2',
        nome: 'Profissional 2 (Exemplo)',
        especialidade: 'Sobrancelhas & Maquiagem',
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
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Serviços' }] : []),
    ...(temEquipe ? [{ href: '#especialistas', label: 'Equipe' }] : []),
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
          titulo="Nossos Serviços"
          subtitulo="Cuidados completos com horário marcado, transparência e carinho em cada detalhe."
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
          subtitulo="Escolha o serviço, a profissional, a data e o horário disponível."
          modoPreview={modoPreview}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="salao"
          titulo="Nossa Equipe"
          subtitulo="Especialistas prontas para cuidar de você ou escolha qualquer profissional disponível."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Galeria de Resultados"
          subtitulo="Detalhes de unhas, maquiagem e design de sobrancelhas."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre o Studio"
          tituloContato="Fale Conosco"
          subtituloContato="Tire dúvidas ou agende seu momento diretamente pelo WhatsApp."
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
          <stop offset="0%" stopColor="#0E0709" />
          <stop offset="100%" stopColor="#26101B" />
        </linearGradient>
        <linearGradient id="thumbRose" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FF6FA5" />
          <stop offset="100%" stopColor="#E0457B" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#thumbSalaoBg)" />
      <circle cx="248" cy="70" r="64" fill="#FF6FA5" opacity="0.18" />
      <circle cx="62" cy="140" r="46" fill="#E0457B" opacity="0.12" />

      {/* Topbar */}
      <rect x="14" y="14" width="292" height="20" rx="6" fill="#14090D" opacity="0.9" />
      {/* Lótus */}
      <g transform="translate(22, 16) scale(0.42)" stroke="#FF6FA5" strokeWidth="2.4" fill="none">
        <path d="M20 7 C24.5 13 24.5 22 20 27 C15.5 22 15.5 13 20 7 Z" />
        <path d="M18.2 26.5 C12.5 23 10.5 16 12.5 10.5 C16.2 13 18.2 18.5 18.8 25.5" />
        <path d="M21.8 26.5 C27.5 23 29.5 16 27.5 10.5 C23.8 13 21.8 18.5 21.2 25.5" />
      </g>
      <rect x="44" y="21" width="52" height="6" rx="3" fill="#FCE7F3" opacity="0.88" />
      <rect x="242" y="18" width="54" height="12" rx="6" fill="url(#thumbRose)" />

      {/* Hero */}
      <rect x="22" y="48" width="84" height="7" rx="3.5" fill="#FF6FA5" opacity="0.3" />
      <rect x="22" y="61" width="128" height="10" rx="4" fill="#FFF1F6" />
      <rect x="22" y="76" width="96" height="10" rx="4" fill="url(#thumbRose)" />
      <rect x="22" y="94" width="132" height="5" rx="2.5" fill="#FBCFE8" opacity="0.55" />
      <rect x="22" y="108" width="76" height="17" rx="8.5" fill="url(#thumbRose)" />

      {/* Cards de serviços */}
      <rect x="22" y="138" width="86" height="26" rx="7" fill="#1B0D12" stroke="#FF6FA5" strokeOpacity="0.35" />
      <rect x="116" y="138" width="86" height="26" rx="7" fill="#1B0D12" stroke="#FF6FA5" strokeOpacity="0.35" />
      <rect x="210" y="138" width="86" height="26" rx="7" fill="#1B0D12" stroke="#FF6FA5" strokeOpacity="0.35" />

      {/* Emblema floral à direita */}
      <g transform="translate(222, 46)" stroke="#FF6FA5" strokeWidth="2.2" fill="none">
        <rect x="0" y="0" width="72" height="72" rx="16" fill="#1B0D12" stroke="#FF6FA5" strokeOpacity="0.32" />
        <g transform="translate(16, 16)">
          <path d="M20 7 C24.5 13 24.5 22 20 27 C15.5 22 15.5 13 20 7 Z" />
          <path d="M18.2 26.5 C12.5 23 10.5 16 12.5 10.5 C16.2 13 18.2 18.5 18.8 25.5" />
          <path d="M21.8 26.5 C27.5 23 29.5 16 27.5 10.5 C23.8 13 21.8 18.5 21.2 25.5" />
          <path d="M17.5 28 C10.5 27.2 6.5 22 6 16.2 C10.5 17 14 20.8 16.8 26.8" />
          <path d="M22.5 28 C29.5 27.2 33.5 22 34 16.2 C29.5 17 26 20.8 23.2 26.8" />
        </g>
      </g>
    </svg>
  );
}
