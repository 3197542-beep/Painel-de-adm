import { AGENDA_CONFIG_PADRAO } from '../../lib/agenda';
import {
  SiteDepoimentos,
  SiteDestaques,
  SiteGaleriaCarousel,
  SiteHeader,
  SiteHero,
  SiteNumeros,
  SiteServicosGrid,
  SiteSobreHorariosContatoRodape,
} from '../sections';
import { SiteOrcamento } from '../sections/SiteOrcamento';
import type { SiteConfig } from '../types';
import { construirVariaveisSite, type SiteTemplateProps } from './shared';
import './oficina.css';

/**
 * Template Oficina Mecânica — grafite neutro + âmbar contido, simples e limpo.
 * Fluxo principal é ORÇAMENTO primeiro (seção SiteOrcamento -> WhatsApp),
 * sem agendamento online: o preço depende do carro e do diagnóstico.
 * Fotos de demonstração servidas do próprio app em
 * /assets/templates/oficina/ (public/assets/templates/oficina/*.webp),
 * baixadas do Pexels (licença livre), sem imagem externa.
 * Números e depoimentos nascem desligados/vazios: nada de estatística ou
 * avaliação inventada no site do cliente.
 */
export const OFICINA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Oficina do Zé',
  slogan: 'Mecânica geral e revisão',
  heroSelo: 'Mecânica geral · Orçamento sem compromisso',
  heroPalavraDestaque: 'sem surpresa',
  fraseDestaque:
    'Revisão, freios, suspensão e motor com preço combinado antes do serviço. Peça o orçamento pelo WhatsApp e só aprove depois de ver o valor.',
  sobre:
    'A Oficina do Zé é uma oficina de bairro para quem quer o carro em dia sem dor de cabeça: a gente avalia, passa o orçamento com peças e mão de obra separados e só começa depois da sua aprovação. Atendemos carros de passeio e picapes leves — revisão, freios, suspensão, motor, injeção eletrônica e ar-condicionado — sempre combinando prazo e preço antes de mexer no seu carro.',
  corPrincipal: '#191C20',
  corDestaque: '#D97706',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/oficina/hero.webp',
    alt: 'Mecânico de macacão azul inspecionando o motor de um carro com o capô aberto na oficina',
  },
  galeria: [
    {
      id: 'ofic-g1',
      url: '/assets/templates/oficina/galeria-1.webp',
      alt: 'Interior amplo da oficina com elevadores e bancadas de trabalho',
    },
    {
      id: 'ofic-g2',
      url: '/assets/templates/oficina/galeria-2.webp',
      alt: 'Mecânico escolhendo a chave certa na caixa de ferramentas',
    },
    {
      id: 'ofic-g3',
      url: '/assets/templates/oficina/galeria-3.webp',
      alt: 'Mecânico avaliando o motor de um carro na oficina',
    },
    {
      id: 'ofic-g4',
      url: '/assets/templates/oficina/galeria-4.webp',
      alt: 'Cabeçote do motor sendo revisado na bancada',
    },
  ],
  secoes: {
    destaques: true,
    servicos: true,
    agendamento: false,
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
      id: 'ofic-d1',
      ativo: true,
      titulo: 'Orçamento Sem Compromisso',
      subtitulo: 'Preço com peças e mão de obra separados, antes de começar',
      icone: 'check',
    },
    {
      id: 'ofic-d2',
      ativo: true,
      titulo: 'Peças Com Garantia',
      subtitulo: 'Peça nova com garantia e a peça velha de volta para você conferir',
      icone: 'shield',
    },
    {
      id: 'ofic-d3',
      ativo: true,
      titulo: 'Buscamos Seu Carro',
      subtitulo: 'Sem tempo de trazer? Combinamos a busca e a entrega na cidade',
      icone: 'truck',
    },
    {
      id: 'ofic-d4',
      ativo: true,
      titulo: 'Prazo Combinado Antes',
      subtitulo: 'Você sabe quando o carro fica pronto antes de aprovar o serviço',
      icone: 'clock',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'ofic-1',
      nome: 'Revisão completa',
      descricao:
        'Check-up geral do carro: freios, suspensão, correias, fluidos, velas, filtros e parte elétrica, com relatório do que precisa trocar agora e do que pode esperar.',
      preco: 350,
      preco_a_partir: true,
      duracao_min: 180,
      categoria: 'Revisão e manutenção',
      destaque: true,
      foto: '/assets/templates/oficina/servico-revisao.webp',
      fotoAlt: 'Mecânico revisando o motor de um carro na oficina',
    },
    {
      id: 'ofic-2',
      nome: 'Troca de óleo e filtros',
      descricao:
        'Óleo do motor na especificação do seu carro, filtro de óleo e conferência dos demais fluidos. O valor varia conforme o óleo e a quantidade do motor.',
      preco: 180,
      preco_a_partir: true,
      duracao_min: 45,
      categoria: 'Revisão e manutenção',
      foto: '/assets/templates/oficina/servico-oleo.webp',
      fotoAlt: 'Mecânico colocando óleo novo no motor do carro',
    },
    {
      id: 'ofic-3',
      nome: 'Alinhamento e balanceamento',
      descricao:
        'Alinhamento da direção e balanceamento das rodas para o carro andar reto, sem tremer e sem gastar pneu torto.',
      preco: 120,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Revisão e manutenção',
      foto: '/assets/templates/oficina/servico-alinhamento.webp',
      fotoAlt: 'Mecânico segurando um pneu durante a conferência das rodas',
    },
    {
      id: 'ofic-4',
      nome: 'Freios: pastilhas e discos',
      descricao:
        'Troca de pastilhas, conferência dos discos e do fluido de freio. Se o disco precisar trocar ou retificar, o valor é combinado antes.',
      preco: 220,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Freios e suspensão',
      destaque: true,
      foto: '/assets/templates/oficina/servico-freios.webp',
      fotoAlt: 'Disco de freio do carro em detalhe durante a revisão',
    },
    {
      id: 'ofic-5',
      nome: 'Suspensão e amortecedores',
      descricao:
        'Amortecedores, buchas, pivôs e terminais: diagnóstico do barulho e da instabilidade, com troca só do que estiver gasto.',
      preco: 350,
      preco_a_partir: true,
      duracao_min: 180,
      categoria: 'Freios e suspensão',
      foto: '/assets/templates/oficina/servico-suspensao.webp',
      fotoAlt: 'Mãos do mecânico trabalhando com chave de soquete',
    },
    {
      id: 'ofic-6',
      nome: 'Correia dentada',
      descricao:
        'Troca da correia dentada com tensor e conferência da bomba d’água. Serviço que evita um prejuízo grande no motor se a correia arrebentar.',
      preco: 450,
      preco_a_partir: true,
      duracao_min: 240,
      categoria: 'Motor',
      destaque: true,
      foto: '/assets/templates/oficina/servico-correia.webp',
      fotoAlt: 'Mecânico trabalhando nas peças do motor desmontado',
    },
    {
      id: 'ofic-7',
      nome: 'Injeção eletrônica e diagnóstico',
      descricao:
        'Scanner para ler a falha, teste de bicos, velas, cabos e sensores. Ideal quando a luz da injeção acende ou o carro falha e consome demais.',
      preco: 150,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Motor',
      foto: '/assets/templates/oficina/servico-injecao.webp',
      fotoAlt: 'Mecânico diagnosticando o motor com o capô aberto',
    },
    {
      id: 'ofic-8',
      nome: 'Embreagem',
      descricao:
        'Troca do kit de embreagem (disco, platô e rolamento) quando o pedal fica pesado, o carro patina ou a marcha arranha.',
      preco: 650,
      preco_a_partir: true,
      duracao_min: 300,
      categoria: 'Motor',
      foto: '/assets/templates/oficina/servico-embreagem.webp',
      fotoAlt: 'Peças do motor sendo conferidas na bancada da oficina',
    },
    {
      id: 'ofic-9',
      nome: 'Escapamento',
      descricao:
        'Troca de silencioso, tubo e coxins do escapamento, e solda de vazamentos para o carro voltar a andar silencioso.',
      preco: 160,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Motor',
      foto: '/assets/templates/oficina/servico-escapamento.webp',
      fotoAlt: 'Mecânico com as chaves na mão ao lado do carro no elevador',
    },
    {
      id: 'ofic-10',
      nome: 'Ar-condicionado',
      descricao:
        'Carga de gás, teste de vazamento, troca do filtro de cabine e higienização para o ar voltar a gelar e sem cheiro ruim.',
      preco: 180,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Elétrica e conforto',
      foto: '/assets/templates/oficina/servico-ar.webp',
      fotoAlt: 'Mãos do mecânico trabalhando no compartimento do motor',
    },
    {
      id: 'ofic-11',
      nome: 'Bateria',
      descricao:
        'Teste da bateria e do alternador e troca da bateria com garantia, já com o descarte correto da antiga.',
      preco: 320,
      preco_a_partir: true,
      duracao_min: 30,
      categoria: 'Elétrica e conforto',
      foto: '/assets/templates/oficina/servico-bateria.webp',
      fotoAlt: 'Bateria do carro com os cabos conectados durante o teste',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Terça-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '12:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Vi o site da oficina e quero pedir um orçamento.',
  endereco: 'Av. Getúlio Vargas, 450 — Centro',
  linkMapa: 'https://maps.google.com/?q=Av.+Getulio+Vargas,+450',
  instagram: 'https://instagram.com/oficinadoze.oficial',
  // Orçamento primeiro: agenda online desligada de propósito neste modelo.
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
    profissionais: [],
  },
};

export function OficinaTemplate({ siteId, config, modoPreview = false }: SiteTemplateProps) {
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Serviços' }] : []),
    { href: '#orcamento', label: 'Orçamento' },
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === OFICINA_DEFAULT_CONFIG.nomeNegocio
      ? 'Seu carro em dia, sem surpresa no preço'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="oficina"
      className="vw-site-root vw-site-modelo-oficina"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="oficina"
        navLinks={navLinks}
        ctaLabel="Pedir orçamento"
        ctaHref="#orcamento"
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="oficina"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel="Pedir orçamento no WhatsApp"
          ctaPrimarioHref="#orcamento"
          ctaSecundarioLabel="Ver Serviços e Preços"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="oficina"
          titulo="Serviços e Preços"
          subtitulo="Preços de referência para você ter uma ideia antes de pedir o orçamento. O valor fechado depende do seu carro e é combinado antes do serviço."
          mostrarFiltrosCategoria
          acaoHref="#orcamento"
          acaoLabel="Pedir orçamento"
        />

        <SiteOrcamento
          config={config}
          titulo="Peça seu orçamento"
          subtitulo="Preencha rapidinho: a mensagem chega organizada no nosso WhatsApp e a gente responde com preço e prazo, sem compromisso."
          camposExtras={[
            {
              id: 'veiculo',
              rotulo: 'Veículo (modelo e ano)',
              placeholder: 'Ex.: Gol 1.0 2018, Onix 2020, Hilux 2016',
              largura: 'inteira',
            },
            {
              id: 'placa',
              rotulo: 'Placa',
              placeholder: 'Ex.: ABC1D23',
              maxLength: 8,
              maiusculas: true,
              ajuda: 'Ajuda a identificar o carro e as peças certas.',
            },
          ]}
          modoPreview={modoPreview}
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Dentro da oficina"
          subtitulo="O espaço, as ferramentas e o cuidado com o seu carro."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a Oficina"
          tituloContato="Carro com problema?"
          subtituloContato="Peça o orçamento pelo formulário acima ou chame direto no WhatsApp. A gente responde com preço e prazo, sem compromisso."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function OficinaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbOficinaBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#191C20" />
          <stop offset="60%" stopColor="#1E2228" />
          <stop offset="100%" stopColor="#26201A" />
        </linearGradient>
        <linearGradient id="thumbOficinaAmbar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F0A63C" />
          <stop offset="55%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <radialGradient id="thumbOficinaGlow" cx="0.8" cy="0.32" r="0.55">
          <stop offset="0%" stopColor="#D97706" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#D97706" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbOficinaBg)" />
      <rect width="320" height="180" fill="url(#thumbOficinaGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#D97706" strokeOpacity="0.35" />

      {/* topo / marca: engrenagem pequena */}
      <g transform="translate(32,30)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angulo) => (
          <rect
            key={angulo}
            x="-2.5"
            y="-13"
            width="5"
            height="7"
            rx="1.5"
            fill="url(#thumbOficinaAmbar)"
            transform={`rotate(${angulo})`}
          />
        ))}
        <circle r="9" fill="none" stroke="url(#thumbOficinaAmbar)" strokeWidth="4" />
        <circle r="2.6" fill="#F0A63C" />
      </g>
      <rect x="52" y="24" width="72" height="7" rx="3.5" fill="#F1F5F9" opacity="0.92" />
      <rect x="52" y="35" width="44" height="4" rx="2" fill="#94A3B8" opacity="0.65" />
      <rect x="228" y="20" width="68" height="16" rx="8" fill="url(#thumbOficinaAmbar)" />
      <rect x="244" y="26" width="36" height="4" rx="2" fill="#1A1409" opacity="0.8" />

      {/* título editorial */}
      <rect x="22" y="58" width="150" height="13" rx="4" fill="#F1F5F9" />
      <rect x="22" y="77" width="104" height="13" rx="4" fill="url(#thumbOficinaAmbar)" />
      <rect x="22" y="99" width="140" height="5" rx="2.5" fill="#94A3B8" opacity="0.7" />
      <rect x="22" y="109" width="112" height="5" rx="2.5" fill="#94A3B8" opacity="0.5" />
      <rect x="22" y="124" width="96" height="20" rx="10" fill="url(#thumbOficinaAmbar)" />
      <rect x="126" y="124" width="72" height="20" rx="10" fill="none" stroke="#D97706" strokeOpacity="0.55" />

      {/* engrenagem grande + chave à direita */}
      <g transform="translate(252,96)">
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angulo) => (
          <rect
            key={angulo}
            x="-4"
            y="-38"
            width="8"
            height="12"
            rx="2"
            fill="#2A2F36"
            stroke="#D97706"
            strokeOpacity="0.45"
            transform={`rotate(${angulo})`}
          />
        ))}
        <circle r="30" fill="#14171B" stroke="#D97706" strokeOpacity="0.5" strokeWidth="2" />
        <circle r="11" fill="none" stroke="url(#thumbOficinaAmbar)" strokeWidth="5" />
        {/* chave inglesa diagonal sobre a engrenagem */}
        <g transform="rotate(38)">
          <path
            d="M-4 -30 a10 10 0 1 0 8 0 l-3 8 h-2 Z"
            fill="url(#thumbOficinaAmbar)"
          />
          <rect x="-3.5" y="-14" width="7" height="34" rx="3.5" fill="url(#thumbOficinaAmbar)" />
        </g>
      </g>

      {/* cartões de serviço */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#14171B" stroke="#D97706" strokeOpacity="0.3" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#14171B" stroke="#D97706" strokeOpacity="0.3" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#14171B" stroke="#D97706" strokeOpacity="0.3" />
    </svg>
  );
}
