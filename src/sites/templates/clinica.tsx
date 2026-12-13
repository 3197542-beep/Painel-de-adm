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

export const CLINICA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'OdontoPrime',
  heroSelo: 'Sua saúde bucal em primeiro lugar',
  heroPalavraDestaque: 'feliz!',
  fraseDestaque:
    'Atendimento odontológico completo, com avaliação individualizada e equipamentos modernos para o seu conforto.',
  sobre:
    'Cuidamos da saúde e da estética do seu sorriso com planejamento transparente, ambiente acolhedor e profissionais dedicados a cada especialidade.',
  corPrincipal: '#07152B',
  corDestaque: '#2F80FF',
  tema: 'escuro',
  logo: null,
  heroFoto: null,
  galeria: [],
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
      titulo: 'Atendimento Especializado',
      subtitulo: 'Equipe dedicada para cada etapa do cuidado',
      icone: 'award',
    },
    {
      id: 'clin-d2',
      ativo: true,
      titulo: 'Tecnologia Moderna',
      subtitulo: 'Recursos digitais para diagnósticos precisos',
      icone: 'sparkles',
    },
    {
      id: 'clin-d3',
      ativo: true,
      titulo: 'Plano Personalizado',
      subtitulo: 'Avaliação clara conforme a sua necessidade',
      icone: 'heart',
    },
    {
      id: 'clin-d4',
      ativo: true,
      titulo: 'Acompanhamento Contínuo',
      subtitulo: 'Orientação preventiva em todas as fases',
      icone: 'shield',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'clin-1',
      nome: 'Avaliação Odontológica',
      descricao: 'Consulta inicial com exame clínico e plano de cuidados personalizado.',
      preco: 150,
      duracao_min: 40,
    },
    {
      id: 'clin-2',
      nome: 'Profilaxia e Limpeza',
      descricao: 'Higienização profissional e orientações preventivas para saúde gengival.',
      preco: 190,
      duracao_min: 45,
    },
    {
      id: 'clin-3',
      nome: 'Tratamentos Estéticos',
      descricao: 'Procedimentos estéticos planejados respeitando a harmonia natural do sorriso.',
      preco: null,
      duracao_min: 60,
    },
    {
      id: 'clin-4',
      nome: 'Ortodontia e Alinhadores',
      descricao: 'Acompanhamento ortodôntico com alinhadores transparentes ou aparelhos.',
      preco: null,
      duracao_min: 45,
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
  whatsapp: '5531977776666',
  mensagemWhatsapp: 'Olá! Gostaria de agendar uma avaliação odontológica.',
  endereco: 'Av. do Contorno, 4747 — Funcionários, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Av.+do+Contorno,+4747,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/odontoprimeclinica',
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
        especialidade: 'Implantodontia e Reabilitação',
      },
      {
        id: 'dent-2',
        nome: 'Dra. Ana Beatriz',
        especialidade: 'Ortodontia e Estética',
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

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Serviços' }] : []),
    ...(temEspecialistas ? [{ href: '#especialistas', label: 'Especialistas' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Agendar' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Estrutura' }] : []),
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
          subtitulo="Cuidando do seu sorriso em todas as fases da vida."
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Consultar'}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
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
          <stop offset="0%" stopColor="#050e1f" />
          <stop offset="100%" stopColor="#0d2244" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#thumbClinBg)" />
      <circle cx="255" cy="76" r="72" fill="#2f80ff" opacity="0.22" />
      <rect x="14" y="14" width="292" height="20" rx="5" fill="#040b18" opacity="0.8" />
      <rect x="24" y="21" width="54" height="6" rx="3" fill="#93c5fd" />
      <rect x="244" y="18" width="52" height="12" rx="4" fill="#2f80ff" />

      <rect x="22" y="44" width="96" height="10" rx="5" fill="#2f80ff" opacity="0.3" />
      <rect x="22" y="60" width="122" height="11" rx="4" fill="#f8fafc" />
      <rect x="22" y="76" width="84" height="11" rx="4" fill="#60a5fa" />
      <rect x="22" y="95" width="128" height="5" rx="2.5" fill="#94a3b8" opacity="0.7" />
      <rect x="22" y="110" width="68" height="18" rx="6" fill="#2f80ff" />
      <rect x="96" y="110" width="68" height="18" rx="6" fill="#102548" stroke="#60a5fa" strokeOpacity="0.35" />

      <g transform="translate(226, 48)" stroke="#60a5fa" strokeWidth="2.4" fill="#132c54">
        <path d="M12 10 C6 10 2 16 4 28 C6 38 8 56 14 56 C18 56 20 40 28 40 C36 40 38 56 42 56 C48 56 50 38 52 28 C54 16 50 10 44 10 C38 10 34 15 28 15 C22 15 18 10 12 10 Z" />
        <path d="M28 21 V33 M22 27 H34" stroke="#93c5fd" strokeLinecap="round" />
      </g>

      <rect x="22" y="140" width="64" height="24" rx="6" fill="#0d2142" stroke="#2f80ff" strokeOpacity="0.4" />
      <rect x="92" y="140" width="64" height="24" rx="6" fill="#0d2142" stroke="#2f80ff" strokeOpacity="0.4" />
      <rect x="162" y="140" width="64" height="24" rx="6" fill="#0d2142" stroke="#2f80ff" strokeOpacity="0.4" />
      <rect x="232" y="140" width="64" height="24" rx="6" fill="#0d2142" stroke="#2f80ff" strokeOpacity="0.4" />
    </svg>
  );
}
