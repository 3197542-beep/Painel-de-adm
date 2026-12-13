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
 * Template Academia — nível premium (preto energético + verde-limão).
 * Planos e modalidades com fotos e preços, treinadores e galeria de treino.
 * Fotos de demonstração servidas do próprio app em
 * /assets/templates/academia/, sem imagem externa. Números e depoimentos
 * nascem desligados/vazios de propósito.
 */
export const ACADEMIA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Impulso Academia',
  slogan: 'Musculação · Funcional · Resultados',
  heroSelo: 'Academia completa · Aula experimental',
  heroPalavraDestaque: 'impulso.',
  fraseDestaque:
    'Musculação, funcional, spinning e pilates com professores presentes no salão e planos para cada rotina.',
  sobre:
    'A Impulso Academia reúne estrutura completa de musculação, área funcional e aulas coletivas para você treinar com constância e segurança. Nossa equipe monta sua ficha, corrige a execução dos exercícios e acompanha sua evolução de perto, seja para ganhar força, melhorar o condicionamento ou criar uma rotina saudável que caiba no seu dia.',
  corPrincipal: '#0B0D0B',
  corDestaque: '#84CC16',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/academia/hero.webp',
    alt: 'Interior amplo de academia moderna com equipamentos de musculação e cardio',
  },
  galeria: [
    {
      id: 'acad-g1',
      url: '/assets/templates/academia/galeria-1.webp',
      alt: 'Aluno segurando halteres durante treino de força',
    },
    {
      id: 'acad-g2',
      url: '/assets/templates/academia/galeria-2.webp',
      alt: 'Levantamento terra com barra em área de peso livre',
    },
    {
      id: 'acad-g3',
      url: '/assets/templates/academia/galeria-3.webp',
      alt: 'Aluna caminhando em esteira moderna da academia',
    },
    {
      id: 'acad-g4',
      url: '/assets/templates/academia/galeria-4.webp',
      alt: 'Aluna fazendo agachamento com kettlebell',
    },
    {
      id: 'acad-g6',
      url: '/assets/templates/academia/galeria-6.webp',
      alt: 'Fileira de halteres organizada na área de musculação',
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
      id: 'acad-d1',
      ativo: true,
      titulo: 'Estrutura Completa',
      subtitulo: 'Peso livre, máquinas, cardio e área funcional',
      icone: 'zap',
    },
    {
      id: 'acad-d2',
      ativo: true,
      titulo: 'Professores no Salão',
      subtitulo: 'Orientação e correção de postura durante o treino',
      icone: 'award',
    },
    {
      id: 'acad-d3',
      ativo: true,
      titulo: 'Horários Amplos',
      subtitulo: 'Treine cedo, no almoço ou depois do trabalho',
      icone: 'clock',
    },
    {
      id: 'acad-d4',
      ativo: true,
      titulo: 'Todos os Níveis',
      subtitulo: 'Ficha adaptada para iniciantes e avançados',
      icone: 'heart',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'acad-1',
      nome: 'Plano Mensal Musculação',
      descricao: 'Acesso livre à área de peso livre, máquinas e cardio em qualquer horário de funcionamento.',
      preco: 129.9,
      duracao_min: 30,
      categoria: 'Planos',
      destaque: true,
      foto: '/assets/templates/academia/servico-1.webp',
      fotoAlt: 'Aluno treinando bíceps com barra na academia',
    },
    {
      id: 'acad-2',
      nome: 'Plano Completo + Aulas',
      descricao: 'Musculação completa com aulas coletivas de funcional, spinning e alongamento incluídas.',
      preco: 169.9,
      duracao_min: 45,
      categoria: 'Planos',
      destaque: true,
      foto: '/assets/templates/academia/servico-2.webp',
      fotoAlt: 'Turma de aula coletiva treinando com halteres leves',
    },
    {
      id: 'acad-3',
      nome: 'Treinamento Funcional',
      descricao: 'Circuitos de força, mobilidade e condicionamento com cordas, kettlebells e peso corporal.',
      preco: 149.9,
      duracao_min: 45,
      categoria: 'Modalidades',
      foto: '/assets/templates/academia/galeria-5.webp',
      fotoAlt: 'Alunos treinando com cordas navais na área funcional',
    },
    {
      id: 'acad-4',
      nome: 'Spinning',
      descricao: 'Aulas de bike indoor com ritmo, intensidade progressiva e acompanhamento do professor.',
      preco: 119.9,
      duracao_min: 45,
      categoria: 'Modalidades',
      foto: '/assets/templates/academia/servico-3.webp',
      fotoAlt: 'Sala de spinning com bicicletas ergométricas alinhadas',
    },
    {
      id: 'acad-5',
      nome: 'Pilates',
      descricao: 'Força, postura e mobilidade em aulas de solo com turmas reduzidas e atenção individual.',
      preco: 189.9,
      duracao_min: 50,
      categoria: 'Modalidades',
      foto: '/assets/templates/academia/servico-4.webp',
      fotoAlt: 'Alunas fazendo exercícios de pilates em tapetes',
    },
    {
      id: 'acad-6',
      nome: 'Personal Trainer',
      descricao: 'Acompanhamento individual com sessões programadas, ajuste de cargas e foco nas suas metas.',
      preco: 280,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Serviços',
      destaque: true,
      foto: '/assets/templates/academia/servico-5.webp',
      fotoAlt: 'Personal trainer orientando aluno durante exercício de força',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '06:00', fecha: '22:00' },
    { dia: 'Terça-feira', aberto: true, abre: '06:00', fecha: '22:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '06:00', fecha: '22:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '06:00', fecha: '22:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '06:00', fecha: '21:30' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '14:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Quero conhecer os planos e agendar minha aula experimental.',
  endereco: 'Rua Pernambuco, 890 — Funcionários, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Rua+Pernambuco,+890,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/impulsoacademia',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
    profissionais: [
      {
        id: 'acad-prof-1',
        nome: 'Rafael Costa',
        especialidade: 'Musculação e treinamento de força',
        foto: '/assets/templates/academia/profissional-1.webp',
        fotoAlt: 'Retrato do treinador Rafael Costa segurando um halter',
      },
      {
        id: 'acad-prof-2',
        nome: 'Camila Rocha',
        especialidade: 'Funcional e condicionamento físico',
        foto: '/assets/templates/academia/profissional-2.webp',
        fotoAlt: 'Retrato da treinadora Camila Rocha com cordas de treino',
      },
      {
        id: 'acad-prof-3',
        nome: 'Diego Martins',
        especialidade: 'Personal trainer e mobilidade',
        foto: '/assets/templates/academia/profissional-3.webp',
        fotoAlt: 'Retrato do treinador Diego Martins na área funcional',
      },
    ],
  },
};

export function AcademiaTemplate({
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
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Planos' }] : []),
    ...(temEquipe ? [{ href: '#especialistas', label: 'Treinadores' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Agendar' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === ACADEMIA_DEFAULT_CONFIG.nomeNegocio
      ? 'Treine forte. Viva com impulso.'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="academia"
      className="vw-site-root vw-site-modelo-academia"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="academia"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Agendar aula' : 'Matricular'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="academia"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar aula' : 'Quero treinar'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Ver planos"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="academia"
          titulo="Planos e Modalidades"
          subtitulo="Escolha como quer treinar: acesso livre, aulas coletivas ou acompanhamento individual."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Matricular'}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="academia"
          titulo="Nossos Treinadores"
          subtitulo="Professores presentes no salão para orientar cada treino."
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="academia"
          titulo="Agende sua aula"
          subtitulo="Escolha a modalidade, o treinador e o melhor horário para você."
          modoPreview={modoPreview}
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Dentro da Impulso"
          subtitulo="Estrutura, equipamentos e o clima dos treinos."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />
        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a Impulso"
          tituloContato="Comece hoje"
          subtituloContato="Agende sua aula experimental ou tire dúvidas sobre os planos direto no WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function AcademiaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbAcadBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#070907" />
          <stop offset="55%" stopColor="#11150d" />
          <stop offset="100%" stopColor="#1c260f" />
        </linearGradient>
        <linearGradient id="thumbLimao" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#d9f99d" />
          <stop offset="55%" stopColor="#84cc16" />
          <stop offset="100%" stopColor="#4d7c0f" />
        </linearGradient>
        <radialGradient id="thumbAcadGlow" cx="0.8" cy="0.25" r="0.55">
          <stop offset="0%" stopColor="#84cc16" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#84cc16" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbAcadBg)" />
      <rect width="320" height="180" fill="url(#thumbAcadGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#84cc16" strokeOpacity="0.42" />

      <g transform="translate(16, 14)" stroke="#bef264" strokeWidth="3" strokeLinecap="round">
        <path d="M5 10 V24 M11 6 V28 M25 6 V28 M31 10 V24 M11 17 H25" fill="none" />
      </g>
      <rect x="56" y="22" width="72" height="7" rx="3.5" fill="#f7fee7" opacity="0.95" />
      <rect x="56" y="33" width="46" height="4" rx="2" fill="#d9f99d" opacity="0.66" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbLimao)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#162006" opacity="0.85" />

      <rect x="22" y="58" width="138" height="14" rx="4" fill="#f7fee7" />
      <rect x="22" y="78" width="104" height="14" rx="4" fill="url(#thumbLimao)" />
      <rect x="22" y="101" width="142" height="5" rx="2.5" fill="#d9f99d" opacity="0.68" />
      <rect x="22" y="111" width="112" height="5" rx="2.5" fill="#d9f99d" opacity="0.48" />
      <rect x="22" y="126" width="88" height="20" rx="10" fill="url(#thumbLimao)" />
      <rect x="118" y="126" width="72" height="20" rx="10" fill="none" stroke="#84cc16" strokeOpacity="0.62" />

      <g transform="translate(202, 58)">
        <rect x="8" y="8" width="80" height="70" rx="12" fill="#10130c" stroke="#84cc16" strokeOpacity="0.5" />
        <g transform="translate(18, 24)" fill="#84cc16">
          <rect x="0" y="10" width="8" height="28" rx="3" />
          <rect x="11" y="2" width="9" height="44" rx="3" />
          <rect x="22" y="19" width="20" height="10" rx="3" fill="#e7f7c8" />
          <rect x="44" y="2" width="9" height="44" rx="3" />
          <rect x="56" y="10" width="8" height="28" rx="3" />
        </g>
        <rect x="24" y="84" width="48" height="7" rx="3.5" fill="url(#thumbLimao)" opacity="0.9" />
      </g>

      <rect x="22" y="156" width="84" height="13" rx="5" fill="#10130c" stroke="#84cc16" strokeOpacity="0.36" />
      <rect x="114" y="156" width="84" height="13" rx="5" fill="#10130c" stroke="#84cc16" strokeOpacity="0.36" />
      <rect x="206" y="156" width="84" height="13" rx="5" fill="#10130c" stroke="#84cc16" strokeOpacity="0.36" />
    </svg>
  );
}
