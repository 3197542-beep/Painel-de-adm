import { MapPin, MessageCircle, Zap } from 'lucide-react';
import { AGENDA_CONFIG_PADRAO } from '../../lib/agenda';
import { linkWhatsappSite } from '../schema';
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
import './servicosResidenciais.css';

/**
 * Template Serviços Residenciais — eletricista, encanador e marido de
 * aluguel. Tema escuro neutro (grafite) + azul contido, simples e limpo.
 * Fluxo principal é ORÇAMENTO primeiro (seção SiteOrcamento -> WhatsApp),
 * com botão de urgência direto no WhatsApp no hero e numa faixa própria.
 * Sem agendamento online: o preço depende do problema e do imóvel.
 * Fotos de demonstração servidas do próprio app em
 * /assets/templates/servicos-residenciais/ (public/assets/templates/
 * servicos-residenciais/*.webp), baixadas do Pexels (licença livre), sem
 * imagem externa. Números e depoimentos nascem desligados/vazios: nada de
 * estatística ou avaliação inventada no site do cliente.
 * O registro no gerador (TemplateId/schema/index) é feito pelo coordenador.
 */
export const SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'SOS Reparos',
  slogan: 'Eletricista · Encanador · Marido de aluguel',
  heroSelo: 'Serviços residenciais · Orçamento sem compromisso',
  heroPalavraDestaque: 'sem dor de cabeça',
  fraseDestaque:
    'Chuveiro queimado, vazamento, tomada com problema ou aquele móvel para montar: peça o orçamento pelo WhatsApp, receba o preço antes e só aprove se fizer sentido para você.',
  sobre:
    'A SOS Reparos é o marido de aluguel da região para resolver o que quebra em casa sem enrolação: elétrica, hidráulica e reparos gerais com preço combinado antes do serviço. Você manda o problema pelo WhatsApp, a gente avalia, passa o orçamento e agenda a visita no melhor horário — inclusive urgências, conforme a disponibilidade do dia.',
  corPrincipal: '#171B21',
  corDestaque: '#2F7DE1',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/servicos-residenciais/hero.webp',
    alt: 'Profissional de capacete e colete segurando uma chave de grifo durante um reparo',
  },
  galeria: [
    {
      id: 'sos-g1',
      url: '/assets/templates/servicos-residenciais/galeria-1.webp',
      alt: 'Caixa de ferramentas e parafusadeira prontas para o serviço',
    },
    {
      id: 'sos-g2',
      url: '/assets/templates/servicos-residenciais/galeria-2.webp',
      alt: 'Ferramentas e parafusos organizados na bancada de trabalho',
    },
    {
      id: 'sos-g3',
      url: '/assets/templates/servicos-residenciais/galeria-3.webp',
      alt: 'Profissional instalando uma luminária pendente no teto',
    },
    {
      id: 'sos-g4',
      url: '/assets/templates/servicos-residenciais/galeria-4.webp',
      alt: 'Mãos parafusando uma peça de madeira com parafusadeira',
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
      id: 'sos-d1',
      ativo: true,
      titulo: 'Urgência no WhatsApp',
      subtitulo: 'Vazamento ou falta de luz? Chame direto e conte o problema',
      icone: 'zap',
    },
    {
      id: 'sos-d2',
      ativo: true,
      titulo: 'Orçamento Sem Compromisso',
      subtitulo: 'Preço combinado antes de começar, sem surpresa no final',
      icone: 'check',
    },
    {
      id: 'sos-d3',
      ativo: true,
      titulo: 'Serviço Com Garantia',
      subtitulo: 'Se o mesmo problema voltar, a gente retorna para corrigir',
      icone: 'shield',
    },
    {
      id: 'sos-d4',
      ativo: true,
      titulo: 'Visita Agendada',
      subtitulo: 'Horário combinado com você, sem ficar esperando o dia todo',
      icone: 'clock',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'sos-1',
      nome: 'Instalação e troca de chuveiro',
      descricao:
        'Troca do chuveiro queimado, instalação de chuveiro novo e conferência da fiação e do disjuntor para não dar problema de novo.',
      preco: 90,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Elétrica',
      destaque: true,
      foto: '/assets/templates/servicos-residenciais/servico-chuveiro.webp',
      fotoAlt: 'Chuveiro de teto instalado em banheiro com azulejos brancos',
    },
    {
      id: 'sos-2',
      nome: 'Quadro de disjuntores',
      descricao:
        'Troca de disjuntor que desarma toda hora, organização do quadro e identificação dos circuitos da casa.',
      preco: 180,
      preco_a_partir: true,
      duracao_min: 120,
      categoria: 'Elétrica',
      destaque: true,
      foto: '/assets/templates/servicos-residenciais/servico-quadro.webp',
      fotoAlt: 'Profissionais avaliando o quadro elétrico da casa',
    },
    {
      id: 'sos-3',
      nome: 'Tomadas e interruptores',
      descricao:
        'Troca de tomada queimada ou frouxa, instalação de ponto novo e troca de interruptores, com acabamento limpo na parede.',
      preco: 60,
      preco_a_partir: true,
      duracao_min: 45,
      categoria: 'Elétrica',
      foto: '/assets/templates/servicos-residenciais/servico-tomadas.webp',
      fotoAlt: 'Eletricista trabalhando nas tomadas da parede',
    },
    {
      id: 'sos-4',
      nome: 'Ventilador de teto',
      descricao:
        'Instalação ou troca do ventilador de teto com fixação segura, ligação do controle de velocidade e teste de funcionamento.',
      preco: 150,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Elétrica',
      foto: '/assets/templates/servicos-residenciais/servico-ventilador.webp',
      fotoAlt: 'Sala de estar com ventilador de teto instalado',
    },
    {
      id: 'sos-5',
      nome: 'Luminárias e pendentes',
      descricao:
        'Instalação de lustres, pendentes, spots e fitas de LED, com a fiação escondida e o acabamento do teto conferido.',
      preco: 80,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Elétrica',
      foto: '/assets/templates/servicos-residenciais/servico-luminarias.webp',
      fotoAlt: 'Profissional instalando uma luminária pendente geométrica',
    },
    {
      id: 'sos-6',
      nome: 'Vazamentos',
      descricao:
        'Caça-vazamento em torneiras, registros, sifões e tubulações aparentes, com o reparo feito na mesma visita sempre que possível.',
      preco: 120,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Hidráulica',
      destaque: true,
      foto: '/assets/templates/servicos-residenciais/servico-vazamento.webp',
      fotoAlt: 'Torneira pingando em detalhe sobre a pia',
    },
    {
      id: 'sos-7',
      nome: 'Troca de torneira e registro',
      descricao:
        'Troca de torneira da cozinha ou do banheiro, registro do chuveiro e válvulas, sem quebrar azulejo quando não precisa.',
      preco: 90,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Hidráulica',
      foto: '/assets/templates/servicos-residenciais/servico-torneira.webp',
      fotoAlt: 'Mãos testando o registro e a ducha da banheira',
    },
    {
      id: 'sos-8',
      nome: 'Desentupimento',
      descricao:
        'Desentupimento de pia, ralo, tanque e vaso sanitário, com limpeza do sifão e teste de escoamento no final.',
      preco: 130,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Hidráulica',
      foto: '/assets/templates/servicos-residenciais/servico-desentupimento.webp',
      fotoAlt: 'Escova limpando o ralo da pia com espuma',
    },
    {
      id: 'sos-9',
      nome: 'Caixa d’água, boia e tubulação',
      descricao:
        'Troca de boia, limpeza e vedação da caixa d’água e reparos na tubulação de entrada e saída da casa.',
      preco: 200,
      preco_a_partir: true,
      duracao_min: 150,
      categoria: 'Hidráulica',
      foto: '/assets/templates/servicos-residenciais/servico-caixa-dagua.webp',
      fotoAlt: 'Técnico ajustando equipamento da tubulação com luvas',
    },
    {
      id: 'sos-10',
      nome: 'Montagem de móveis',
      descricao:
        'Montagem de guarda-roupa, estante, cama, mesa e móveis planejados de loja, com nivelamento e fixação na parede quando precisa.',
      preco: 120,
      preco_a_partir: true,
      duracao_min: 120,
      categoria: 'Reparos gerais',
      destaque: true,
      foto: '/assets/templates/servicos-residenciais/servico-montagem.webp',
      fotoAlt: 'Profissional parafusando a peça de um móvel de madeira',
    },
    {
      id: 'sos-11',
      nome: 'Suporte de TV e prateleiras',
      descricao:
        'Instalação de suporte de TV na parede com bucha certa para o seu tipo de parede, e prateleiras, quadros e cortinas no nível.',
      preco: 90,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Reparos gerais',
      foto: '/assets/templates/servicos-residenciais/servico-tv.webp',
      fotoAlt: 'Profissional marcando a parede com martelo para instalar o suporte',
    },
    {
      id: 'sos-12',
      nome: 'Fechaduras e portas',
      descricao:
        'Troca de fechadura e maçaneta, ajuste de porta que arrasta ou não fecha e troca de dobradiças.',
      preco: 100,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Reparos gerais',
      foto: '/assets/templates/servicos-residenciais/servico-fechadura.webp',
      fotoAlt: 'Fechadura e maçaneta novas instaladas na porta',
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '07:00', fecha: '19:00' },
    { dia: 'Terça-feira', aberto: true, abre: '07:00', fecha: '19:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '07:00', fecha: '19:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '07:00', fecha: '19:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '07:00', fecha: '19:00' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '17:00' },
    { dia: 'Domingo', aberto: true, abre: '08:00', fecha: '12:00' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp:
    'Olá! Preciso de um reparo em casa e quero pedir um orçamento. Pode me ajudar?',
  endereco: 'Atendimento a domicílio — base na Av. Central, 780 — Centro',
  linkMapa: 'https://maps.google.com/?q=Av.+Central,+780',
  instagram: 'https://instagram.com/sosreparos.oficial',
  // Orçamento primeiro: agenda online desligada de propósito neste modelo.
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
    profissionais: [],
  },
};

/** Bairros fictícios de demonstração da seção "Área atendida". */
const AREA_ATENDIDA_DEMO = [
  'Centro',
  'Jardim das Flores',
  'Vila Nova',
  'São José',
  'Santa Rita',
  'Alto da Serra',
];

export function ServicosResidenciaisTemplate({
  siteId,
  config,
  modoPreview = false,
}: SiteTemplateProps) {
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.servicos !== false ? [{ href: '#servicos', label: 'Serviços' }] : []),
    { href: '#orcamento', label: 'Orçamento' },
    { href: '#area-atendida', label: 'Área atendida' },
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG.nomeNegocio
      ? 'Reparo em casa, sem dor de cabeça'
      : config.nomeNegocio;

  const linkUrgencia = modoPreview
    ? '#orcamento'
    : linkWhatsappSite(
        config.whatsapp,
        `Olá! É uma urgência: preciso de ajuda com um reparo em casa. Pode me atender?`,
      ) ?? '#orcamento';

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="servicos-residenciais"
      className="vw-site-root vw-site-modelo-servicos-residenciais"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="servicos-residenciais"
        navLinks={navLinks}
        ctaLabel="Pedir orçamento"
        ctaHref="#orcamento"
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="servicos-residenciais"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel="Chamar no WhatsApp"
          ctaSecundarioLabel="Ver Serviços e Preços"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <section aria-label="Atendimento de urgência" className="vw-site-section vw-site-section-tight">
          <div className="vw-site-container">
            <div className="vw-site-card vw-sos-urgencia">
              <div className="vw-sos-urgencia-texto">
                <p className="vw-sos-urgencia-titulo">
                  <Zap className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                  Emergência em casa?
                </p>
                <p className="vw-sos-urgencia-sub">
                  Vazamento, falta de luz ou chuveiro queimado: chame direto no WhatsApp e
                  conte o problema. A gente responde com o orçamento e o horário da visita.
                </p>
              </div>
              <a
                href={linkUrgencia}
                target={linkUrgencia.startsWith('https://') ? '_blank' : undefined}
                rel={linkUrgencia.startsWith('https://') ? 'noopener noreferrer' : undefined}
                className="vw-site-btn vw-site-btn-accent vw-site-btn-lg"
              >
                <MessageCircle className="vw-site-icon" aria-hidden="true" />
                <span>Chamar agora no WhatsApp</span>
              </a>
            </div>
          </div>
        </section>

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="servicos-residenciais"
          titulo="Serviços e Preços"
          subtitulo="Preços de referência para você ter uma ideia antes de pedir o orçamento. O valor fechado depende do problema e é combinado antes do serviço."
          mostrarFiltrosCategoria
          acaoHref="#orcamento"
          acaoLabel="Pedir orçamento"
        />

        <SiteOrcamento
          config={config}
          titulo="Peça seu orçamento"
          subtitulo="Preencha rapidinho: a mensagem chega organizada no nosso WhatsApp e a gente responde com preço e horário da visita, sem compromisso."
          rotuloServico="Qual serviço ou problema?"
          opcaoOutroLabel="Outro problema / não sei o que é"
          rotuloDetalhe="Descreva o problema (opcional)"
          placeholderDetalhe="Ex.: chuveiro parou de esquentar, vazamento embaixo da pia, tomada da cozinha sem energia..."
          camposExtras={[
            {
              id: 'endereco',
              rotulo: 'Endereço e bairro',
              placeholder: 'Ex.: Rua das Palmeiras, 123 — Jardim das Flores',
              largura: 'inteira',
              ajuda: 'Ajuda a calcular o deslocamento e confirmar se atendemos aí.',
            },
            {
              id: 'urgencia',
              rotulo: 'Urgência',
              placeholder: 'Ex.: urgente hoje, pode ser amanhã, sem pressa',
            },
            {
              id: 'imovel',
              rotulo: 'Tipo de imóvel',
              placeholder: 'Ex.: casa, apartamento, comércio',
            },
          ]}
          rotuloData="Data de preferência para a visita (opcional)"
          textoBotao="Enviar e pedir orçamento no WhatsApp"
          notaRodape="Orçamento sem compromisso. Você só aprova o serviço depois de ver o preço."
          modoPreview={modoPreview}
        />

        <section id="area-atendida" className="vw-site-section vw-site-section-tight">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Área atendida</h2>
              <p className="vw-site-sec-sub">
                Atendemos a domicílio nestes bairros e na região. Não achou o seu? Chame no
                WhatsApp e confirme — a gente tenta encaixar.
              </p>
            </div>
            <div className="vw-site-card vw-sos-area">
              {AREA_ATENDIDA_DEMO.map((bairro) => (
                <span key={bairro} className="vw-sos-area-chip">
                  <MapPin className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                  {bairro}
                </span>
              ))}
            </div>
          </div>
        </section>

        <SiteGaleriaCarousel
          config={config}
          titulo="Nosso trabalho"
          subtitulo="Ferramentas prontas e reparo bem feito, do começo ao acabamento."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a SOS Reparos"
          tituloContato="Quebrou alguma coisa aí?"
          subtituloContato="Peça o orçamento pelo formulário acima ou chame direto no WhatsApp. A gente responde com preço e horário da visita, sem compromisso."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function ServicosResidenciaisThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbSosBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#171B21" />
          <stop offset="60%" stopColor="#1B212B" />
          <stop offset="100%" stopColor="#16202E" />
        </linearGradient>
        <linearGradient id="thumbSosAzul" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#5EA3EC" />
          <stop offset="55%" stopColor="#2F7DE1" />
          <stop offset="100%" stopColor="#1D5FB8" />
        </linearGradient>
        <radialGradient id="thumbSosGlow" cx="0.8" cy="0.3" r="0.55">
          <stop offset="0%" stopColor="#2F7DE1" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#2F7DE1" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbSosBg)" />
      <rect width="320" height="180" fill="url(#thumbSosGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#2F7DE1" strokeOpacity="0.35" />

      {/* topo / marca: casinha com raio */}
      <g transform="translate(20,16)">
        <path
          d="M4 16 L16 5 L28 16 V28 H4 Z"
          fill="none"
          stroke="url(#thumbSosAzul)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M17.5 13 L13 21 H16.5 L14.5 27 L21 18.5 H17.5 Z" fill="#5EA3EC" />
      </g>
      <rect x="58" y="24" width="66" height="7" rx="3.5" fill="#EEF3F9" opacity="0.92" />
      <rect x="58" y="35" width="46" height="4" rx="2" fill="#8FA3B8" opacity="0.65" />
      <rect x="228" y="20" width="68" height="16" rx="8" fill="url(#thumbSosAzul)" />
      <rect x="242" y="26" width="40" height="4" rx="2" fill="#0B1522" opacity="0.8" />

      {/* título editorial */}
      <rect x="22" y="58" width="150" height="13" rx="4" fill="#EEF3F9" />
      <rect x="22" y="77" width="108" height="13" rx="4" fill="url(#thumbSosAzul)" />
      <rect x="22" y="99" width="140" height="5" rx="2.5" fill="#8FA3B8" opacity="0.7" />
      <rect x="22" y="109" width="112" height="5" rx="2.5" fill="#8FA3B8" opacity="0.5" />
      <rect x="22" y="124" width="96" height="20" rx="10" fill="url(#thumbSosAzul)" />
      <rect x="126" y="124" width="72" height="20" rx="10" fill="none" stroke="#2F7DE1" strokeOpacity="0.55" />

      {/* casa grande com chave inglesa à direita */}
      <g transform="translate(206,52)">
        <path
          d="M8 44 L48 10 L88 44"
          fill="none"
          stroke="#2F7DE1"
          strokeOpacity="0.55"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18 40 V88 H78 V40"
          fill="#12161D"
          stroke="#2F7DE1"
          strokeOpacity="0.45"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* chave inglesa diagonal dentro da casa */}
        <g transform="translate(48,64) rotate(38)">
          <path d="M-5 -24 a9 9 0 1 0 10 0 l-3.5 7 h-3 Z" fill="url(#thumbSosAzul)" />
          <rect x="-3.5" y="-10" width="7" height="30" rx="3.5" fill="url(#thumbSosAzul)" />
        </g>
      </g>

      {/* cartões de serviço */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#12161D" stroke="#2F7DE1" strokeOpacity="0.3" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#12161D" stroke="#2F7DE1" strokeOpacity="0.3" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#12161D" stroke="#2F7DE1" strokeOpacity="0.3" />
    </svg>
  );
}
