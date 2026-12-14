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
  SiteOrcamento,
  SiteServicosGrid,
  SiteSobreHorariosContatoRodape,
} from '../sections';
import type { SiteConfig } from '../types';
import { construirVariaveisSite, type SiteTemplateProps } from './shared';
import './fotografo.css';

/**
 * Template Fotógrafo — pacotes de ensaio com reserva de data online e
 * orçamento de eventos pelo WhatsApp.
 *
 * Fluxo escolhido (dois caminhos, sem misturar):
 * - Ensaios e retratos: agendamento online (motor pronto) — o cliente
 *   escolhe o pacote, o fotógrafo, o dia e o horário e a data fica
 *   reservada. Extras (álbum, fotos extras, making of) entram na mesma
 *   reserva, somando ao ensaio escolhido.
 * - Casamento e aniversário: os pacotes aparecem com preço "a partir de"
 *   e a data também pode ser reservada na agenda, mas o caminho principal
 *   é a seção de orçamento (SiteOrcamento), que monta a mensagem com tipo
 *   de evento, data e local e envia para o WhatsApp — evento tem detalhe
 *   demais para fechar só no clique.
 *
 * Tema escuro neutro elegante (preto quente + dourado discreto/sépia),
 * linha simples e limpa. Fotos de demonstração servidas do próprio app em
 * /assets/templates/fotografo/ (public/assets/templates/fotografo/*.webp),
 * baixadas do Pexels (licença livre), sem imagem externa. Números e
 * depoimentos nascem desligados/vazios de propósito: nada de estatística
 * ou avaliação inventada no site do cliente. Os números dentro das
 * descrições são o conteúdo de cada pacote (fotos editadas, tempo de
 * sessão), não promessa de resultado. O registro no gerador
 * (TemplateId/schema/index) é feito pelo coordenador.
 */
export const FOTOGRAFO_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Studio Luz Fotografia',
  slogan: 'Ensaios · Casamentos · Eventos',
  heroSelo: 'Fotografia · Ensaios e eventos com reserva de data online',
  heroPalavraDestaque: 'história',
  fraseDestaque:
    'Ensaios, casamentos e aniversários fotografados com calma e direção de poses, para você sair bem na foto mesmo sem saber posar. Reserve sua data online ou peça o orçamento do seu evento.',
  sobre:
    'O Studio Luz Fotografia atende ensaios e eventos na região, no estúdio ou no local que você escolher. Cada pacote já vem com o que está incluso — tempo de sessão, fotos editadas e entrega em galeria online — sem surpresa depois. Para casamento e aniversário, o orçamento é montado sob medida pelo WhatsApp, com possibilidade de parcelamento a combinar.',
  corPrincipal: '#171512',
  corDestaque: '#B08D57',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/fotografo/hero.webp',
    alt: 'Noivos se beijando sob o véu, com buquê, em ensaio de casamento',
  },
  galeria: [
    {
      id: 'fotografo-g1',
      url: '/assets/templates/fotografo/galeria-noiva.webp',
      alt: 'Noivos deitados na grama vistos de cima, com o véu aberto ao redor',
    },
    {
      id: 'fotografo-g2',
      url: '/assets/templates/fotografo/galeria-retrato.webp',
      alt: 'Retrato de mulher em ensaio externo com folhagem ao fundo',
    },
    {
      id: 'fotografo-g3',
      url: '/assets/templates/fotografo/galeria-gestante.webp',
      alt: 'Mãos sobre a barriga de gestante em ensaio de maternidade',
    },
    {
      id: 'fotografo-g4',
      url: '/assets/templates/fotografo/galeria-festa.webp',
      alt: 'Convidados brindando com taças durante a festa',
    },
    {
      id: 'fotografo-g5',
      url: '/assets/templates/fotografo/galeria-mesa-casamento.webp',
      alt: 'Mesa de casamento decorada com flores e taças na recepção',
    },
    {
      id: 'fotografo-g6',
      url: '/assets/templates/fotografo/galeria-retrato-estudio.webp',
      alt: 'Retrato de estúdio de mulher olhando para cima com fundo colorido',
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
      id: 'fotografo-d1',
      ativo: true,
      titulo: 'Direção de Poses',
      subtitulo: 'Você não precisa saber posar: a gente conduz o ensaio inteiro',
      icone: 'sparkles',
    },
    {
      id: 'fotografo-d2',
      ativo: true,
      titulo: 'Entrega em Galeria Online',
      subtitulo: 'Fotos editadas em link privado, prontas para baixar e compartilhar',
      icone: 'check',
    },
    {
      id: 'fotografo-d3',
      ativo: true,
      titulo: 'Data Reservada Online',
      subtitulo: 'Escolha o pacote, o dia e o horário e garanta sua data na agenda',
      icone: 'clock',
    },
    {
      id: 'fotografo-d4',
      ativo: true,
      titulo: 'Atende na Região',
      subtitulo: 'Ensaios externos e eventos no local que você escolher',
      icone: 'shield',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'fotografo-1',
      nome: 'Ensaio Externo',
      descricao:
        'Sessão de 1h30 em locação externa à sua escolha, com direção de poses e troca de figurino. Inclui 25 fotos editadas em galeria online.',
      preco: 450,
      duracao_min: 90,
      categoria: 'Ensaios',
      destaque: true,
      foto: '/assets/templates/fotografo/servico-ensaio-externo.webp',
      fotoAlt: 'Mulher em retrato de ensaio externo com luz natural',
    },
    {
      id: 'fotografo-2',
      nome: 'Ensaio Gestante',
      descricao:
        'Sessão de 1h30 para registrar a espera, no estúdio ou em locação externa, com figurinos do acervo. Inclui 25 fotos editadas em galeria online.',
      preco: 550,
      duracao_min: 90,
      categoria: 'Ensaios',
      destaque: true,
      foto: '/assets/templates/fotografo/servico-ensaio-gestante.webp',
      fotoAlt: 'Gestante segurando a barriga em quarto de bebê decorado',
    },
    {
      id: 'fotografo-3',
      nome: 'Ensaio Newborn',
      descricao:
        'Sessão de 2h com calma e pausas para o bebê, cenários e acessórios inclusos. Inclui 20 fotos editadas em galeria online.',
      preco: 650,
      duracao_min: 120,
      categoria: 'Ensaios',
      foto: '/assets/templates/fotografo/servico-ensaio-newborn.webp',
      fotoAlt: 'Bebê sorrindo deitado em manta durante ensaio newborn',
    },
    {
      id: 'fotografo-4',
      nome: 'Ensaio Família',
      descricao:
        'Sessão de 1h com a família toda, em parque ou locação externa, com fotos espontâneas e posadas. Inclui 30 fotos editadas em galeria online.',
      preco: 500,
      duracao_min: 60,
      categoria: 'Ensaios',
      foto: '/assets/templates/fotografo/servico-ensaio-familia.webp',
      fotoAlt: 'Família passeando com criança de bicicleta em parque ensolarado',
    },
    {
      id: 'fotografo-5',
      nome: 'Ensaio Casal',
      descricao:
        'Sessão de 1h para namorados e noivos (pré-wedding), em locação externa à escolha do casal. Inclui 25 fotos editadas em galeria online.',
      preco: 500,
      duracao_min: 60,
      categoria: 'Ensaios',
      foto: '/assets/templates/fotografo/servico-ensaio-casal.webp',
      fotoAlt: 'Casal abraçado na praia ao pôr do sol durante ensaio',
    },
    {
      id: 'fotografo-6',
      nome: 'Retrato Corporativo',
      descricao:
        'Sessão de 45 min para perfil profissional e redes sociais, com fundo neutro e orientação de postura. Inclui 10 fotos editadas em galeria online.',
      preco: 350,
      duracao_min: 45,
      categoria: 'Ensaios',
      foto: '/assets/templates/fotografo/servico-retrato-corporativo.webp',
      fotoAlt: 'Profissional sorrindo em retrato corporativo ao lado do notebook',
    },
    {
      id: 'fotografo-7',
      nome: 'Aniversário',
      descricao:
        'Cobertura de até 4h da festa, da decoração ao parabéns, com fotos dos convidados. Inclui galeria online com as fotos editadas do evento. Peça o orçamento com a data e o local.',
      preco: 900,
      preco_a_partir: true,
      duracao_min: 240,
      categoria: 'Eventos',
      foto: '/assets/templates/fotografo/servico-aniversario.webp',
      fotoAlt: 'Bolo de aniversário com vela faiscante sendo acesa na festa',
    },
    {
      id: 'fotografo-8',
      nome: 'Casamento',
      descricao:
        'Cobertura de até 8h, dos preparativos à festa, com segundo fotógrafo. Inclui galeria online com as fotos editadas do dia. Peça o orçamento com a data e o local — parcelamento a combinar.',
      preco: 2900,
      preco_a_partir: true,
      duracao_min: 480,
      categoria: 'Eventos',
      destaque: true,
      foto: '/assets/templates/fotografo/servico-casamento.webp',
      fotoAlt: 'Noivos de mãos dadas caminhando, detalhe do vestido e do terno',
    },
    {
      id: 'fotografo-9',
      nome: 'Álbum Impresso',
      descricao:
        'Álbum de capa dura com as fotos escolhidas do seu ensaio ou evento, diagramado e aprovado por você antes da impressão. Adicione à reserva ou peça depois, pelo WhatsApp.',
      preco: 600,
      preco_a_partir: true,
      duracao_min: 30,
      categoria: 'Extras',
      foto: '/assets/templates/fotografo/servico-album-impresso.webp',
      fotoAlt: 'Páginas de álbum impresso sendo folheadas em luz quente',
    },
    {
      id: 'fotografo-10',
      nome: 'Fotos Extras Editadas',
      descricao:
        'Pacote com 10 fotos editadas além das inclusas no seu pacote, escolhidas por você na galeria de prévia. Adicione junto com o ensaio na reserva.',
      preco: 200,
      duracao_min: 15,
      categoria: 'Extras',
      foto: '/assets/templates/fotografo/servico-fotos-extras.webp',
      fotoAlt: 'Câmera fotográfica profissional sobre a mesa',
    },
    {
      id: 'fotografo-11',
      nome: 'Making Of',
      descricao:
        'Registro dos bastidores da preparação — maquiagem, figurino e os momentos antes do ensaio ou da cerimônia, em sessão de 1h30. Adicione ao pacote do seu evento.',
      preco: 400,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Extras',
      foto: '/assets/templates/fotografo/servico-making-of.webp',
      fotoAlt: 'Silhueta de fotógrafo com câmera nos bastidores, em contraluz',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Terça-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp:
    'Olá! Vi o site do Studio Luz Fotografia e gostaria de informações sobre um ensaio ou evento.',
  endereco: 'Rua das Lentes, 123 — Centro · atende ensaios e eventos na região',
  linkMapa: 'https://maps.google.com/?q=Rua+das+Lentes,+123',
  instagram: 'https://instagram.com/studioluz.fotografia',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 30,
    antecedencia_min: 720,
    limite_dias: 90,
    profissionais: [
      {
        id: 'fotografo-prof-1',
        nome: 'Luiza Prado',
        especialidade: 'Fotógrafa principal · ensaios, gestante e casamentos',
        foto: '/assets/templates/fotografo/profissional-1.webp',
        fotoAlt: 'Fotógrafa Luiza Prado fotografando com câmera em ensaio externo',
      },
      {
        id: 'fotografo-prof-2',
        nome: 'Rafael Prado',
        especialidade: 'Segundo fotógrafo · eventos, aniversários e making of',
        foto: '/assets/templates/fotografo/profissional-2.webp',
        fotoAlt: 'Fotógrafo Rafael Prado sorrindo em retrato',
      },
    ],
  },
};

export function FotografoTemplate({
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
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Pacotes' }] : []),
    ...(agendaAtiva ? [{ href: '#agendamento', label: 'Reservar Data' }] : []),
    { href: '#orcamento', label: 'Orçamento' },
    ...(temEquipe ? [{ href: '#especialistas', label: 'Fotógrafos' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Portfólio' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === FOTOGRAFO_DEFAULT_CONFIG.nomeNegocio
      ? 'Fotografia que guarda a sua história'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="fotografo"
      className="vw-site-root vw-site-modelo-fotografo"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="fotografo"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Reservar Data' : 'WhatsApp'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="fotografo"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Reservar Minha Data' : 'Chamar no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Ver Pacotes e Preços"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="fotografo"
          titulo="Pacotes e Preços"
          subtitulo="Ensaios com reserva online e eventos com orçamento sob medida. Cada pacote mostra o que está incluso."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#orcamento'}
          acaoLabel={agendaAtiva ? 'Reservar' : 'Pedir orçamento'}
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="fotografo"
          titulo="Reserve a data do seu ensaio"
          subtitulo="Escolha o pacote, o fotógrafo, o dia e o horário. Você pode somar um extra (álbum, fotos extras ou making of) na mesma reserva. Para casamento e aniversário, peça o orçamento logo abaixo."
          modoPreview={modoPreview}
        />

        <SiteOrcamento
          config={config}
          titulo="Orçamento para casamento e aniversário"
          subtitulo="Conte a data, o local e como vai ser o evento. A mensagem chega organizada no WhatsApp e o orçamento volta sem compromisso."
          rotuloServico="Qual pacote ou evento?"
          opcaoOutroLabel="Outro evento / ainda não sei o pacote"
          rotuloDetalhe="Como vai ser o evento? (opcional)"
          placeholderDetalhe="Ex.: casamento para 120 convidados, cerimônia e festa no mesmo local, quero álbum impresso..."
          camposExtras={[
            {
              id: 'local',
              rotulo: 'Local do evento',
              placeholder: 'Ex.: sítio, salão, igreja + recepção...',
            },
            {
              id: 'convidados',
              rotulo: 'Nº aproximado de convidados',
              placeholder: 'Ex.: 120',
            },
          ]}
          rotuloData="Data do evento (se já tiver)"
          textoBotao="Enviar e pedir orçamento no WhatsApp"
          notaRodape="Orçamento sem compromisso, com possibilidade de parcelamento a combinar. A data só fica reservada após a confirmação."
          modoPreview={modoPreview}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="fotografo"
          titulo="Quem Fotografa"
          subtitulo="Escolha o fotógrafo ao reservar ou deixe o primeiro disponível cuidar da sua data."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Portfólio"
          subtitulo="Um pouco do que já passou pelas nossas lentes: ensaios, casamentos e festas."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre o Estúdio"
          tituloContato="Fale Conosco"
          subtituloContato="Tire dúvidas, reserve sua data ou peça o orçamento do seu evento pelo WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function FotografoThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbFotografoBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#211E1A" />
          <stop offset="55%" stopColor="#171512" />
          <stop offset="100%" stopColor="#100E0C" />
        </linearGradient>
        <linearGradient id="thumbFotografoAccent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#C4A06B" />
          <stop offset="55%" stopColor="#B08D57" />
          <stop offset="100%" stopColor="#94744A" />
        </linearGradient>
        <radialGradient id="thumbFotografoGlow" cx="0.78" cy="0.3" r="0.55">
          <stop offset="0%" stopColor="#B08D57" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#B08D57" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbFotografoBg)" />
      <rect width="320" height="180" fill="url(#thumbFotografoGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#B08D57" strokeOpacity="0.4" />

      {/* topo / marca com câmera pequena */}
      <g transform="translate(16, 16)">
        <rect x="0" y="6" width="30" height="20" rx="4" fill="none" stroke="#B08D57" strokeWidth="2.4" />
        <rect x="10" y="1" width="10" height="6" rx="2" fill="#B08D57" />
        <circle cx="15" cy="16" r="6" fill="none" stroke="#B08D57" strokeWidth="2.4" />
        <circle cx="15" cy="16" r="2.2" fill="#B08D57" />
      </g>
      <rect x="56" y="22" width="58" height="7" rx="3.5" fill="#F3EDE3" opacity="0.94" />
      <rect x="56" y="33" width="40" height="4" rx="2" fill="#8A7F6E" opacity="0.85" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbFotografoAccent)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#171512" opacity="0.85" />

      {/* título */}
      <rect x="22" y="58" width="148" height="13" rx="4" fill="#F3EDE3" />
      <rect x="22" y="77" width="94" height="13" rx="4" fill="url(#thumbFotografoAccent)" />
      <rect x="22" y="99" width="138" height="5" rx="2.5" fill="#8A7F6E" opacity="0.8" />
      <rect x="22" y="109" width="110" height="5" rx="2.5" fill="#8A7F6E" opacity="0.6" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbFotografoAccent)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="none" stroke="#B08D57" strokeOpacity="0.6" />

      {/* câmera grande à direita */}
      <g transform="translate(206, 56)">
        <rect x="34" y="0" width="24" height="12" rx="4" fill="#B08D57" />
        <rect x="0" y="10" width="92" height="62" rx="10" fill="#26221D" stroke="#B08D57" strokeOpacity="0.65" strokeWidth="2" />
        <rect x="8" y="18" width="14" height="6" rx="3" fill="#B08D57" opacity="0.8" />
        <circle cx="80" cy="21" r="3.5" fill="#B08D57" />
        <circle cx="46" cy="41" r="21" fill="#171512" stroke="url(#thumbFotografoAccent)" strokeWidth="3" />
        <circle cx="46" cy="41" r="13" fill="none" stroke="#B08D57" strokeOpacity="0.55" strokeWidth="2" />
        <circle cx="46" cy="41" r="6" fill="#B08D57" opacity="0.9" />
        <circle cx="39" cy="34" r="3" fill="#F3EDE3" opacity="0.85" />
      </g>
      <circle cx="202" cy="128" r="5" fill="none" stroke="#B08D57" strokeOpacity="0.45" strokeWidth="2" />
      <circle cx="304" cy="140" r="7" fill="none" stroke="#B08D57" strokeOpacity="0.35" strokeWidth="2" />

      {/* cartões de pacote */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#26221D" stroke="#B08D57" strokeOpacity="0.35" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#26221D" stroke="#B08D57" strokeOpacity="0.35" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#26221D" stroke="#B08D57" strokeOpacity="0.35" />
    </svg>
  );
}
