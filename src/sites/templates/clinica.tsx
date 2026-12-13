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
 * Template Clínica Odontológica — nível premium (azul profundo + ciano,
 * vidro fosco). Especialidades com foto e preço, equipe de dentistas e
 * agendamento por profissional. Fotos de demonstração servidas do próprio
 * app em /assets/templates/clinica/, sem imagem externa. Números e
 * depoimentos nascem desligados/vazios de propósito.
 */
export const CLINICA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'OdontoPrime',
  slogan: 'Odontologia estética e implantes',
  heroSelo: 'Odontologia premium · Agendamento online',
  heroPalavraDestaque: 'feliz!',
  fraseDestaque:
    'Implantes, lentes, alinhadores e estética do sorriso com planejamento digital, especialistas dedicados e conforto em cada etapa.',
  sobre:
    'A OdontoPrime cuida da saúde e da estética do seu sorriso com tecnologia digital, diagnóstico preciso e plano de tratamento transparente desde a primeira avaliação. Nossa equipe reúne especialistas em implantodontia, ortodontia e estética em um ambiente moderno e acolhedor, pensado para você se sentir seguro do início ao fim do tratamento.',
  corPrincipal: '#06182E',
  corDestaque: '#22A7C6',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/clinica/hero.webp',
    alt: 'Clínica odontológica moderna e iluminada com cadeira de atendimento',
  },
  galeria: [
    {
      id: 'clin-g1',
      url: '/assets/templates/clinica/galeria-1.webp',
      alt: 'Consultório odontológico claro com duas cadeiras de atendimento',
    },
    {
      id: 'clin-g2',
      url: '/assets/templates/clinica/galeria-2.webp',
      alt: 'Interior moderno de clínica odontológica em tons de branco e azul',
    },
    {
      id: 'clin-g3',
      url: '/assets/templates/clinica/galeria-3.webp',
      alt: 'Sala de espera elegante e clara da clínica odontológica',
    },
    {
      id: 'clin-g4',
      url: '/assets/templates/clinica/galeria-4.webp',
      alt: 'Cadeira odontológica moderna com equipamentos de última geração',
    },
    {
      id: 'clin-g5',
      url: '/assets/templates/clinica/galeria-5.webp',
      alt: 'Dentista explicando o exame para a paciente durante o atendimento',
    },
    {
      id: 'clin-g6',
      url: '/assets/templates/clinica/galeria-6.webp',
      alt: 'Recepção acolhedora e iluminada da clínica',
    },
  ],
  secoes: {
    destaques: true,
    servicos: true,
    especialistas: true,
    agendamento: true,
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
      id: 'clin-d1',
      ativo: true,
      titulo: 'Especialistas Dedicados',
      subtitulo: 'Implantes, ortodontia e estética com equipe própria',
      icone: 'award',
    },
    {
      id: 'clin-d2',
      ativo: true,
      titulo: 'Tecnologia Digital',
      subtitulo: 'Planejamento digital para diagnósticos precisos',
      icone: 'sparkles',
    },
    {
      id: 'clin-d3',
      ativo: true,
      titulo: 'Plano Personalizado',
      subtitulo: 'Avaliação clara e transparente conforme sua necessidade',
      icone: 'heart',
    },
    {
      id: 'clin-d4',
      ativo: true,
      titulo: 'Conforto e Segurança',
      subtitulo: 'Biossegurança rigorosa e atendimento sem dor',
      icone: 'shield',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'clin-1',
      nome: 'Avaliação Odontológica',
      descricao: 'Consulta inicial com exame clínico completo e plano de cuidados personalizado.',
      preco: 150,
      duracao_min: 40,
      categoria: 'Prevenção',
      foto: '/assets/templates/clinica/servico-1.webp',
      fotoAlt: 'Dentista analisando radiografias durante avaliação odontológica',
    },
    {
      id: 'clin-2',
      nome: 'Profilaxia e Limpeza',
      descricao: 'Higienização profissional, remoção de tártaro e orientações preventivas para a gengiva.',
      preco: 190,
      duracao_min: 45,
      categoria: 'Prevenção',
      foto: '/assets/templates/clinica/servico-2.webp',
      fotoAlt: 'Limpeza dental profissional com instrumentos odontológicos',
    },
    {
      id: 'clin-3',
      nome: 'Clareamento Dental',
      descricao: 'Clareamento supervisionado para um sorriso mais branco com segurança para o esmalte.',
      preco: 890,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Estética',
      destaque: true,
      foto: '/assets/templates/clinica/servico-3.webp',
      fotoAlt: 'Mulher sorrindo com dentes brancos após clareamento dental',
    },
    {
      id: 'clin-4',
      nome: 'Implantes Dentários',
      descricao: 'Reabilitação com implantes de titânio e próteses sob medida para voltar a sorrir e mastigar.',
      preco: null,
      duracao_min: 60,
      categoria: 'Reabilitação',
      destaque: true,
      foto: '/assets/templates/clinica/servico-4.webp',
      fotoAlt: 'Modelo de implante dentário ilustrando o tratamento',
    },
    {
      id: 'clin-5',
      nome: 'Ortodontia e Alinhadores',
      descricao: 'Alinhadores transparentes ou aparelhos com acompanhamento ortodôntico completo.',
      preco: null,
      duracao_min: 45,
      categoria: 'Ortodontia',
      foto: '/assets/templates/clinica/servico-5.webp',
      fotoAlt: 'Paciente colocando alinhador transparente de ortodontia',
    },
    {
      id: 'clin-6',
      nome: 'Lentes de Porcelana',
      descricao: 'Facetas ultrafinas planejadas digitalmente para harmonia, cor e formato ideais do sorriso.',
      preco: 1490,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Estética',
      destaque: true,
      foto: '/assets/templates/clinica/servico-6.webp',
      fotoAlt: 'Sorriso perfeito e alinhado com lentes de contato dental',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '08:00', fecha: '18:30' },
    { dia: 'Terça-feira', aberto: true, abre: '08:00', fecha: '18:30' },
    { dia: 'Quarta-feira', aberto: true, abre: '08:00', fecha: '18:30' },
    { dia: 'Quinta-feira', aberto: true, abre: '08:00', fecha: '18:30' },
    { dia: 'Sexta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Sábado', aberto: true, abre: '08:30', fecha: '12:30' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Gostaria de agendar uma avaliação odontológica.',
  endereco: 'Av. do Contorno, 4747 — Funcionários, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Av.+do+Contorno,+4747,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/odontoprime.clinica',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 15,
    antecedencia_min: 60,
    limite_dias: 45,
    profissionais: [
      {
        id: 'dent-1',
        nome: 'Dr. Carlos Mendes',
        especialidade: 'Implantodontia e reabilitação oral',
        foto: '/assets/templates/clinica/profissional-1.webp',
        fotoAlt: 'Retrato do Dr. Carlos Mendes sorrindo no consultório',
      },
      {
        id: 'dent-2',
        nome: 'Dra. Ana Beatriz',
        especialidade: 'Ortodontia e alinhadores transparentes',
        foto: '/assets/templates/clinica/profissional-2.webp',
        fotoAlt: 'Retrato da Dra. Ana Beatriz sorrindo de uniforme azul',
      },
      {
        id: 'dent-3',
        nome: 'Dra. Marina Lopes',
        especialidade: 'Estética do sorriso e lentes de porcelana',
        foto: '/assets/templates/clinica/profissional-3.webp',
        fotoAlt: 'Retrato da Dra. Marina Lopes de jaleco branco sorrindo',
      },
    ],
  },
};

export function ClinicaTemplate({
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
  const temEspecialistas =
    qtdEquipe > 0 && config.secoes?.especialistas !== false;
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Serviços' }] : []),
    ...(temEspecialistas ? [{ href: '#especialistas', label: 'Especialistas' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Agendar' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Estrutura' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === CLINICA_DEFAULT_CONFIG.nomeNegocio
      ? 'Sorriso saudável, vida mais feliz!'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="clinica"
      className="vw-site-root vw-site-modelo-clinica"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="clinica"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Agendar Consulta' : 'WhatsApp'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="clinica"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar Consulta' : 'Chamar no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Conheça nossos serviços"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="clinica"
          titulo="Nossos Serviços"
          subtitulo="Cuidando do seu sorriso em todas as fases da vida, com valores transparentes."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Consultar'}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="clinica"
          titulo="Nossos Especialistas"
          subtitulo="Escolha o profissional ideal para o seu atendimento."
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="clinica"
          titulo="Agende sua consulta"
          subtitulo="Selecione o especialista, o procedimento e o horário de sua preferência."
          modoPreview={modoPreview}
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Nossa Estrutura"
          subtitulo="Consultórios preparados para oferecer conforto e tranquilidade."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a Clínica"
          tituloContato="Atendimento e Agendamentos"
          subtituloContato="Tire dúvidas ou solicite seu horário pelo WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function ClinicaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbClinBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#050f1f" />
          <stop offset="55%" stopColor="#0a2244" />
          <stop offset="100%" stopColor="#0d2f57" />
        </linearGradient>
        <linearGradient id="thumbCiano" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="55%" stopColor="#22a7c6" />
          <stop offset="100%" stopColor="#1473ad" />
        </linearGradient>
        <radialGradient id="thumbClinGlow" cx="0.78" cy="0.28" r="0.55">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbClinBg)" />
      <rect width="320" height="180" fill="url(#thumbClinGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#38bdf8" strokeOpacity="0.38" />

      {/* topo / marca com dente */}
      <g transform="translate(16, 14)" stroke="#7dd3fc" strokeWidth="2.2" fill="none" strokeLinejoin="round">
        <path d="M10 6 C7.5 6 5.5 8.5 6.5 13 C7.5 17.5 8.5 25 11.5 25 C13.5 25 14.5 18.5 17 18.5 C19.5 18.5 20.5 25 22.5 25 C25.5 25 26.5 17.5 27.5 13 C28.5 8.5 26.5 6 24 6 C21.5 6 19.5 8 17 8 C14.5 8 12.5 6 10 6 Z" />
        <path d="M17 11.5 V16.5 M14.5 14 H19.5" strokeLinecap="round" />
      </g>
      <rect x="52" y="22" width="70" height="7" rx="3.5" fill="#f2f8ff" opacity="0.94" />
      <rect x="52" y="33" width="46" height="4" rx="2" fill="#b9d2ea" opacity="0.7" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbCiano)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#04182b" opacity="0.82" />

      {/* título editorial */}
      <rect x="22" y="58" width="150" height="13" rx="4" fill="#f2f8ff" />
      <rect x="22" y="77" width="96" height="13" rx="4" fill="url(#thumbCiano)" />
      <rect x="22" y="99" width="140" height="5" rx="2.5" fill="#b9d2ea" opacity="0.72" />
      <rect x="22" y="109" width="112" height="5" rx="2.5" fill="#b9d2ea" opacity="0.52" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbCiano)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="none" stroke="#38bdf8" strokeOpacity="0.6" />

      {/* consultório à direita */}
      <g transform="translate(216, 52)">
        <rect x="6" y="0" width="72" height="66" rx="10" fill="#0a1c36" stroke="#38bdf8" strokeOpacity="0.45" />
        <rect x="14" y="8" width="56" height="50" rx="7" fill="#10294d" />
        <g transform="translate(24, 10) scale(1.15)" stroke="#7dd3fc" strokeWidth="2" fill="none" strokeLinejoin="round">
          <path d="M10 6 C7.5 6 5.5 8.5 6.5 13 C7.5 17.5 8.5 25 11.5 25 C13.5 25 14.5 18.5 17 18.5 C19.5 18.5 20.5 25 22.5 25 C25.5 25 26.5 17.5 27.5 13 C28.5 8.5 26.5 6 24 6 C21.5 6 19.5 8 17 8 C14.5 8 12.5 6 10 6 Z" />
          <path d="M17 11.5 V16.5 M14.5 14 H19.5" strokeLinecap="round" />
        </g>
        <rect x="18" y="72" width="48" height="8" rx="4" fill="#14335c" stroke="#38bdf8" strokeOpacity="0.38" />
        <rect x="38" y="80" width="8" height="10" fill="#14335c" />
        <rect x="24" y="90" width="36" height="5" rx="2.5" fill="url(#thumbCiano)" opacity="0.9" />
      </g>

      {/* cartões de serviço */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#0a1c36" stroke="#38bdf8" strokeOpacity="0.34" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#0a1c36" stroke="#38bdf8" strokeOpacity="0.34" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#0a1c36" stroke="#38bdf8" strokeOpacity="0.34" />
    </svg>
  );
}
