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
import './petshop.css';

/**
 * Template Pet Shop — banho e tosa com agendamento online.
 * Tema claro neutro (verde-petróleo + verde-azulado contido), linha simples
 * e limpa. Fotos de demonstração servidas do próprio app em
 * /assets/templates/petshop/ (public/assets/templates/petshop/*.webp),
 * sem imagem externa. Números e depoimentos nascem desligados/vazios de
 * propósito: nada de estatística ou avaliação inventada no site do cliente.
 * O registro no gerador (TemplateId/schema/index) é feito pelo coordenador.
 */
export const PETSHOP_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Pet Vida',
  slogan: 'Banho · Tosa · Cuidado',
  heroSelo: 'Pet shop · Banho e tosa com agendamento online',
  heroPalavraDestaque: 'carinho',
  fraseDestaque:
    'Banho, tosa e cuidados com hora marcada, produtos hipoalergênicos e uma equipe que trata seu pet pelo nome. Agende online e busque seu amigo cheiroso, sem espera.',
  sobre:
    'O Pet Vida é o pet shop do bairro para quem quer o pet bem cuidado sem complicação: banho e tosa com hora marcada, manejo calmo e sem estresse, produtos hipoalergênicos e busca e entrega na região. Você agenda online em segundos, escolhe o profissional e recebe seu amigo limpo, cheiroso e feliz.',
  corPrincipal: '#23403C',
  corDestaque: '#1F7A63',
  tema: 'claro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/petshop/hero.webp',
    alt: 'Cachorro de pelo longo sendo tosado com tesoura no pet shop',
  },
  galeria: [
    {
      id: 'petshop-g1',
      url: '/assets/templates/petshop/galeria-banho-espuma.webp',
      alt: 'Cachorrinho na banheira com espuma na cabeça durante o banho',
    },
    {
      id: 'petshop-g2',
      url: '/assets/templates/petshop/galeria-tosa-shih-tzu.webp',
      alt: 'Tosadora aparando o pelo de um shih tzu na mesa de tosa',
    },
    {
      id: 'petshop-g3',
      url: '/assets/templates/petshop/galeria-banho-yorkshire.webp',
      alt: 'Yorkshire sendo ensaboado com cuidado na banheira do pet shop',
    },
    {
      id: 'petshop-g4',
      url: '/assets/templates/petshop/servico-banho-pequeno.webp',
      alt: 'Filhote molhado olhando para a câmera durante o banho',
    },
    {
      id: 'petshop-g5',
      url: '/assets/templates/petshop/servico-tosa-maquina.webp',
      alt: 'Profissional tosando um cachorro pequeno na mesa de tosa',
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
      id: 'petshop-d1',
      ativo: true,
      titulo: 'Busca e Entrega',
      subtitulo: 'Táxi pet na região: buscamos e devolvemos seu amigo em casa',
      icone: 'truck',
    },
    {
      id: 'petshop-d2',
      ativo: true,
      titulo: 'Produtos Hipoalergênicos',
      subtitulo: 'Shampoos suaves, indicados também para peles sensíveis',
      icone: 'shield',
    },
    {
      id: 'petshop-d3',
      ativo: true,
      titulo: 'Manejo sem Estresse',
      subtitulo: 'Equipe especializada em banho e tosa, com calma e paciência',
      icone: 'heart',
    },
    {
      id: 'petshop-d4',
      ativo: true,
      titulo: 'Agendamento Online',
      subtitulo: 'Escolha serviço, profissional, dia e horário em segundos',
      icone: 'clock',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'petshop-1',
      nome: 'Banho — Porte Pequeno',
      descricao:
        'Banho completo para cães de até 10 kg: shampoo hipoalergênico, secagem, escovação e perfume suave.',
      preco: 45,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Banho',
      foto: '/assets/templates/petshop/servico-banho-pequeno.webp',
      fotoAlt: 'Cachorro pequeno molhado durante o banho',
    },
    {
      id: 'petshop-2',
      nome: 'Banho — Porte Médio',
      descricao:
        'Banho completo para cães de 10 a 25 kg: shampoo hipoalergênico, secagem, escovação e perfume suave.',
      preco: 60,
      preco_a_partir: true,
      duracao_min: 75,
      categoria: 'Banho',
      foto: '/assets/templates/petshop/servico-banho-medio.webp',
      fotoAlt: 'Cachorro de porte médio sendo banhado na banheira do pet shop',
    },
    {
      id: 'petshop-3',
      nome: 'Banho — Porte Grande',
      descricao:
        'Banho completo para cães acima de 25 kg, com espaço e manejo adequados ao tamanho do seu amigo.',
      preco: 80,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Banho',
      foto: '/assets/templates/petshop/servico-banho-grande.webp',
      fotoAlt: 'Cachorro grande aguardando o banho na área de banho do pet shop',
    },
    {
      id: 'petshop-4',
      nome: 'Banho + Tosa Higiênica',
      descricao:
        'Banho completo com tosa higiênica: barriga, patinhas, região íntima e limpeza dos ouvidos.',
      preco: 70,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Tosa',
      destaque: true,
      foto: '/assets/templates/petshop/servico-tosa-higienica.webp',
      fotoAlt: 'Profissional fazendo a tosa higiênica de um cachorro pequeno',
    },
    {
      id: 'petshop-5',
      nome: 'Banho + Tosa na Máquina',
      descricao:
        'Banho completo e tosa na máquina na altura que você escolher, com acabamento nas patas e no rosto.',
      preco: 85,
      preco_a_partir: true,
      duracao_min: 105,
      categoria: 'Tosa',
      foto: '/assets/templates/petshop/servico-tosa-maquina.webp',
      fotoAlt: 'Cachorro pequeno na mesa de tosa sendo tosado na máquina',
    },
    {
      id: 'petshop-6',
      nome: 'Banho + Tosa na Tesoura',
      descricao:
        'Banho completo e tosa na tesoura com acabamento detalhado, ideal para pelagens longas e raças específicas.',
      preco: 110,
      preco_a_partir: true,
      duracao_min: 130,
      categoria: 'Tosa',
      destaque: true,
      foto: '/assets/templates/petshop/servico-tosa-tesoura.webp',
      fotoAlt: 'Tosadora aparando o pelo de um yorkshire com tesoura',
    },
    {
      id: 'petshop-7',
      nome: 'Hidratação Profunda',
      descricao:
        'Tratamento de hidratação para pelos ressecados ou danificados. Combine com o banho para o melhor resultado.',
      preco: 40,
      preco_a_partir: true,
      duracao_min: 45,
      categoria: 'Cuidados',
      foto: '/assets/templates/petshop/servico-hidratacao.webp',
      fotoAlt: 'Cachorro recebendo enxágue suave durante o tratamento do pelo',
    },
    {
      id: 'petshop-8',
      nome: 'Corte de Unhas',
      descricao:
        'Corte e lixamento das unhas com cuidado, para seu pet andar confortável e sem arranhar o piso.',
      preco: 20,
      preco_a_partir: true,
      duracao_min: 15,
      categoria: 'Cuidados',
      foto: '/assets/templates/petshop/galeria-tosa-shih-tzu.webp',
      fotoAlt: 'Profissional cuidando das patinhas de um shih tzu',
    },
    {
      id: 'petshop-9',
      nome: 'Limpeza de Ouvido',
      descricao:
        'Limpeza suave dos ouvidos com produto apropriado, ajudando a prevenir mau cheiro e irritações.',
      preco: 20,
      preco_a_partir: true,
      duracao_min: 15,
      categoria: 'Cuidados',
      foto: '/assets/templates/petshop/galeria-banho-yorkshire.webp',
      fotoAlt: 'Cachorro sendo ensaboado com cuidado na banheira',
    },
    {
      id: 'petshop-10',
      nome: 'Escovação e Desembolo',
      descricao:
        'Escovação completa com remoção de nós e pelos mortos, deixando a pelagem solta e brilhante.',
      preco: 35,
      preco_a_partir: true,
      duracao_min: 40,
      categoria: 'Cuidados',
      foto: '/assets/templates/petshop/galeria-banho-espuma.webp',
      fotoAlt: 'Cachorrinho de pelo curto e brilhante após os cuidados',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Terça-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '14:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Vi o site do pet shop e gostaria de agendar um banho para o meu pet.',
  endereco: 'Rua das Flores, 123 — Centro',
  linkMapa: 'https://maps.google.com/?q=Rua+das+Flores,+123',
  instagram: 'https://instagram.com/petvida.petshop',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 15,
    antecedencia_min: 60,
    limite_dias: 30,
    profissionais: [
      {
        id: 'petshop-prof-1',
        nome: 'Mariana Costa',
        especialidade: 'Tosadora · tosa na tesoura e raças específicas',
        foto: '/assets/templates/petshop/profissional-1.webp',
        fotoAlt: 'Tosadora Mariana Costa aparando o pelo de um cachorro',
      },
      {
        id: 'petshop-prof-2',
        nome: 'Beatriz Lima',
        especialidade: 'Banhista · banho, hidratação e cuidados',
        foto: '/assets/templates/petshop/profissional-2.webp',
        fotoAlt: 'Banhista Beatriz Lima cuidando de um cachorro pequeno',
      },
      {
        id: 'petshop-prof-3',
        nome: 'Fernanda Rocha',
        especialidade: 'Tosadora · tosa na máquina e porte grande',
        foto: '/assets/templates/petshop/profissional-3.webp',
        fotoAlt: 'Tosadora Fernanda Rocha tosando um shih tzu',
      },
    ],
  },
};

export function PetshopTemplate({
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
    config.nomeNegocio === PETSHOP_DEFAULT_CONFIG.nomeNegocio
      ? 'Banho e tosa com carinho para o seu pet'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="petshop"
      className="vw-site-root vw-site-modelo-petshop"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="petshop"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Agendar Banho' : 'WhatsApp'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="petshop"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar Banho' : 'Chamar no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Ver Serviços e Preços"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="petshop"
          titulo="Serviços e Preços"
          subtitulo="Banho por porte, tosa e cuidados com valores transparentes e hora marcada."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Consultar'}
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="petshop"
          titulo="Agende o banho do seu pet"
          subtitulo="Escolha o serviço, o profissional, o dia e o horário. Sem fila, sem espera."
          modoPreview={modoPreview}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="petshop"
          titulo="Nossa Equipe"
          subtitulo="Quem cuida do seu pet com calma e carinho. Escolha o profissional ao agendar."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Dentro do Pet Shop"
          subtitulo="Banho, tosa e os amigos que passam por aqui."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre o Pet Shop"
          tituloContato="Fale Conosco"
          subtituloContato="Tire dúvidas ou agende o banho do seu pet diretamente pelo WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function PetshopThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbPetshopBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FAFCFB" />
          <stop offset="55%" stopColor="#EEF5F2" />
          <stop offset="100%" stopColor="#DDEBE5" />
        </linearGradient>
        <linearGradient id="thumbPetshopAccent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2A9480" />
          <stop offset="55%" stopColor="#1F7A63" />
          <stop offset="100%" stopColor="#175C4A" />
        </linearGradient>
        <radialGradient id="thumbPetshopGlow" cx="0.78" cy="0.28" r="0.55">
          <stop offset="0%" stopColor="#1F7A63" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#1F7A63" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbPetshopBg)" />
      <rect width="320" height="180" fill="url(#thumbPetshopGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#1F7A63" strokeOpacity="0.35" />

      {/* topo / marca com patinha */}
      <g transform="translate(16, 14)" fill="#1F7A63">
        <ellipse cx="14" cy="19" rx="8" ry="6.5" />
        <ellipse cx="4.5" cy="11" rx="3.4" ry="4.4" transform="rotate(-18 4.5 11)" />
        <ellipse cx="10.5" cy="6.5" rx="3.6" ry="4.8" transform="rotate(-6 10.5 6.5)" />
        <ellipse cx="17.5" cy="6.5" rx="3.6" ry="4.8" transform="rotate(6 17.5 6.5)" />
        <ellipse cx="23.5" cy="11" rx="3.4" ry="4.4" transform="rotate(18 23.5 11)" />
      </g>
      <rect x="52" y="22" width="58" height="7" rx="3.5" fill="#23403C" opacity="0.94" />
      <rect x="52" y="33" width="40" height="4" rx="2" fill="#9DB8B0" opacity="0.8" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbPetshopAccent)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#FFFFFF" opacity="0.9" />

      {/* título */}
      <rect x="22" y="58" width="148" height="13" rx="4" fill="#23403C" />
      <rect x="22" y="77" width="94" height="13" rx="4" fill="url(#thumbPetshopAccent)" />
      <rect x="22" y="99" width="138" height="5" rx="2.5" fill="#9DB8B0" opacity="0.75" />
      <rect x="22" y="109" width="110" height="5" rx="2.5" fill="#9DB8B0" opacity="0.55" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbPetshopAccent)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="none" stroke="#1F7A63" strokeOpacity="0.55" />

      {/* patinha grande à direita */}
      <g transform="translate(218, 54)" fill="#1F7A63" opacity="0.92">
        <ellipse cx="42" cy="58" rx="24" ry="19" />
        <ellipse cx="13" cy="34" rx="10" ry="13" transform="rotate(-18 13 34)" />
        <ellipse cx="31" cy="20" rx="10.5" ry="14" transform="rotate(-6 31 20)" />
        <ellipse cx="53" cy="20" rx="10.5" ry="14" transform="rotate(6 53 20)" />
        <ellipse cx="71" cy="34" rx="10" ry="13" transform="rotate(18 71 34)" />
      </g>
      <circle cx="216" cy="62" r="5" fill="none" stroke="#1F7A63" strokeOpacity="0.45" strokeWidth="2" />
      <circle cx="300" cy="118" r="7" fill="none" stroke="#1F7A63" strokeOpacity="0.35" strokeWidth="2" />
      <circle cx="288" cy="52" r="3.5" fill="none" stroke="#1F7A63" strokeOpacity="0.4" strokeWidth="2" />

      {/* cartões de serviço */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#FFFFFF" stroke="#1F7A63" strokeOpacity="0.32" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#FFFFFF" stroke="#1F7A63" strokeOpacity="0.32" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#FFFFFF" stroke="#1F7A63" strokeOpacity="0.32" />
    </svg>
  );
}
