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
import './esteticaAutomotiva.css';

/**
 * Template Estética Automotiva — polimento, higienização e lavagem
 * detalhada com agendamento online. Tema escuro neutro com vermelho
 * contido, linha simples e limpa. Fotos de demonstração servidas do
 * próprio app em /assets/templates/estetica-automotiva/, sem imagem
 * externa. Números e depoimentos nascem desligados/vazios de propósito:
 * nada de estatística ou avaliação inventada no site do cliente.
 *
 * Extras: o fluxo de agendamento permite selecionar vários serviços de
 * uma vez, então os extras (vidros, faróis, motor) são serviços próprios
 * agendáveis e combináveis com os demais, somando preço e duração.
 *
 * Antes/depois: sem pares reais do mesmo carro em fonte livre, a seção
 * "Trabalhos e detalhes" mostra processo -> acabamento com legendas
 * honestas, sem fingir antes/depois nem prometer resultado.
 * O registro no gerador (TemplateId/schema/index) é do coordenador.
 */
const FOTOS = '/assets/templates/estetica-automotiva';

export const ESTETICA_AUTOMOTIVA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Garage Detail',
  slogan: 'Estética Automotiva',
  heroSelo: 'Estética automotiva · Agendamento online',
  heroPalavraDestaque: 'brilho',
  fraseDestaque:
    'Lavagem detalhada, higienização completa, polimento técnico e vitrificação com hora marcada. Seu carro tratado com produtos profissionais e cuidado em cada detalhe.',
  sobre:
    'A Garage Detail é o estúdio de estética automotiva para quem quer o carro bem cuidado sem perder o dia: você agenda online, escolhe o serviço e o profissional, e a gente cuida do resto — lavagem técnica, interior higienizado, pintura corrigida e protegida. Trabalhamos com produtos profissionais, microfibra dedicada para cada etapa e, na região, buscamos e entregamos o seu carro.',
  corPrincipal: '#17191C',
  corDestaque: '#C0453A',
  tema: 'escuro',
  logo: null,
  heroFoto: {
    url: `${FOTOS}/hero.webp`,
    alt: 'Carro coberto de espuma durante a lavagem detalhada no estúdio',
  },
  galeria: [
    {
      id: 'ea-g1',
      url: `${FOTOS}/galeria-produtos.webp`,
      alt: 'Produtos profissionais e microfibras organizados na bancada do estúdio',
    },
    {
      id: 'ea-g2',
      url: `${FOTOS}/galeria-roda.webp`,
      alt: 'Roda limpa e brilhante após a lavagem detalhada',
    },
    {
      id: 'ea-g3',
      url: `${FOTOS}/galeria-brilho.webp`,
      alt: 'Pintura escura com brilho profundo e reflexo nítido após o polimento',
    },
    {
      id: 'ea-g4',
      url: `${FOTOS}/servico-polimento.webp`,
      alt: 'Profissional polindo a pintura com politriz no estúdio',
    },
    {
      id: 'ea-g5',
      url: `${FOTOS}/servico-higienizacao.webp`,
      alt: 'Extratora higienizando o banco de tecido do carro',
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
      id: 'ea-d1',
      ativo: true,
      titulo: 'Produtos Profissionais',
      subtitulo: 'Shampoos, compostos e proteções de linha profissional em cada etapa',
      icone: 'sparkles',
    },
    {
      id: 'ea-d2',
      ativo: true,
      titulo: 'Agendamento Online',
      subtitulo: 'Escolha serviço, profissional, dia e horário sem precisar ligar',
      icone: 'clock',
    },
    {
      id: 'ea-d3',
      ativo: true,
      titulo: 'Busca e Entrega',
      subtitulo: 'Buscamos e devolvemos seu carro na região, com horário combinado',
      icone: 'truck',
    },
    {
      id: 'ea-d4',
      ativo: true,
      titulo: 'Cuidado com a Pintura',
      subtitulo: 'Microfibra dedicada e técnica segura, sem riscar o verniz',
      icone: 'shield',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'ea-1',
      nome: 'Lavagem Detalhada',
      descricao:
        'Pré-lavagem com espuma, lavagem com luva de microfibra, rodas e caixas de roda, vidros e aspiração interna. O cuidado completo para o dia a dia.',
      preco: 90,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Lavagem',
      foto: `${FOTOS}/servico-lavagem-detalhada.webp`,
      fotoAlt: 'Profissional enxaguando o carro coberto de espuma no estúdio',
    },
    {
      id: 'ea-2',
      nome: 'Lavagem Técnica + Descontaminação',
      descricao:
        'Lavagem detalhada com descontaminação química e clay bar para remover piche, chuva ácida e sujeira impregnada, deixando a pintura lisa ao toque.',
      preco: 180,
      preco_a_partir: true,
      duracao_min: 150,
      categoria: 'Lavagem',
      foto: `${FOTOS}/servico-lavagem-tecnica.webp`,
      fotoAlt: 'Profissional lavando a lateral do carro com espuma e luva de microfibra',
    },
    {
      id: 'ea-3',
      nome: 'Higienização Completa do Interior',
      descricao:
        'Bancos, carpete, teto e porta-malas com extratora, limpeza de plásticos e painel e neutralização de odores. Interior limpo de verdade, sem perfume disfarçando sujeira.',
      preco: 280,
      preco_a_partir: true,
      duracao_min: 240,
      categoria: 'Interior',
      destaque: true,
      foto: `${FOTOS}/servico-higienizacao.webp`,
      fotoAlt: 'Extratora removendo a sujeira do banco de tecido durante a higienização',
    },
    {
      id: 'ea-4',
      nome: 'Limpeza e Hidratação de Couro',
      descricao:
        'Limpeza suave dos bancos de couro com produto específico e hidratação para manter o material macio e evitar rachaduras.',
      preco: 140,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Interior',
      foto: `${FOTOS}/servico-couro.webp`,
      fotoAlt: 'Profissional cuidando do interior do carro com atenção aos detalhes',
    },
    {
      id: 'ea-5',
      nome: 'Polimento Técnico',
      descricao:
        'Correção de pintura em etapas para reduzir riscos leves, marcas de lavagem e hologramas, recuperando brilho e profundidade da cor. Avaliação prévia da pintura.',
      preco: 450,
      preco_a_partir: true,
      duracao_min: 360,
      categoria: 'Pintura',
      destaque: true,
      foto: `${FOTOS}/servico-polimento.webp`,
      fotoAlt: 'Profissional polindo a pintura do carro com politriz',
    },
    {
      id: 'ea-6',
      nome: 'Vitrificação Cerâmica',
      descricao:
        'Proteção cerâmica aplicada após a preparação da pintura: brilho intenso, repelência à água e mais facilidade nas lavagens seguintes. Inclui lavagem técnica.',
      preco: 900,
      preco_a_partir: true,
      duracao_min: 480,
      categoria: 'Pintura',
      foto: `${FOTOS}/servico-vitrificacao.webp`,
      fotoAlt: 'Mão removendo o excesso da proteção cerâmica com microfibra',
    },
    {
      id: 'ea-7',
      nome: 'Enceramento Premium',
      descricao:
        'Cera de alta qualidade aplicada à mão após a lavagem detalhada, para brilho e proteção temporária da pintura.',
      preco: 160,
      preco_a_partir: true,
      duracao_min: 90,
      categoria: 'Pintura',
      foto: `${FOTOS}/servico-enceramento.webp`,
      fotoAlt: 'Mão espalhando cera na pintura com aplicador de espuma amarelo',
    },
    {
      id: 'ea-8',
      nome: 'Cristalização de Vidros',
      descricao:
        'Tratamento repelente nos vidros: a água escorre com mais facilidade e a visibilidade na chuva melhora. Combine com qualquer lavagem.',
      preco: 90,
      duracao_min: 45,
      categoria: 'Extras',
      foto: `${FOTOS}/servico-vidros.webp`,
      fotoAlt: 'Profissional limpando o vidro lateral do carro por dentro',
    },
    {
      id: 'ea-9',
      nome: 'Revitalização de Faróis',
      descricao:
        'Remoção do amarelado e da opacidade dos faróis com lixamento fino, polimento e proteção UV, recuperando a transparência da lente.',
      preco: 130,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Extras',
      foto: `${FOTOS}/servico-farois.webp`,
      fotoAlt: 'Mão esfregando o farol com esponja e espuma durante a revitalização',
    },
    {
      id: 'ea-10',
      nome: 'Limpeza Técnica do Motor',
      descricao:
        'Limpeza cuidadosa do cofre do motor com produtos adequados e proteção das partes sensíveis, com acabamento nos plásticos.',
      preco: 110,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Extras',
      foto: `${FOTOS}/servico-motor.webp`,
      fotoAlt: 'Cofre do motor aberto e limpo após a limpeza técnica',
    },
    {
      id: 'ea-11',
      nome: 'Detail Completo (Interno + Externo)',
      descricao:
        'O pacote completo: lavagem técnica, higienização do interior, enceramento e acabamento em rodas, vidros e plásticos. O carro renovado por dentro e por fora.',
      preco: 550,
      preco_a_partir: true,
      duracao_min: 420,
      categoria: 'Pacotes',
      destaque: true,
      foto: `${FOTOS}/servico-completo.webp`,
      fotoAlt: 'Dois profissionais detalhando o carro juntos no estúdio',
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
  mensagemWhatsapp:
    'Olá! Vi o site da estética automotiva e gostaria de agendar um serviço para o meu carro.',
  endereco: 'Av. das Oficinas, 456 — Galpão 2, Centro',
  linkMapa: 'https://maps.google.com/?q=Av.+das+Oficinas,+456',
  instagram: 'https://instagram.com/garagedetail.estetica',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 30,
    antecedencia_min: 120,
    limite_dias: 30,
    profissionais: [
      {
        id: 'ea-prof-1',
        nome: 'Rafael Mendes',
        especialidade: 'Detailer · polimento técnico e vitrificação',
        foto: `${FOTOS}/profissional-1.webp`,
        fotoAlt: 'Detailer Rafael Mendes polindo um carro vermelho no estúdio',
      },
      {
        id: 'ea-prof-2',
        nome: 'Camila Duarte',
        especialidade: 'Detailer · higienização e interior',
        foto: `${FOTOS}/profissional-2.webp`,
        fotoAlt: 'Detailer Camila Duarte cuidando do interior de um carro',
      },
      {
        id: 'ea-prof-3',
        nome: 'Thiago Almeida',
        especialidade: 'Detailer · lavagem técnica e acabamento',
        foto: `${FOTOS}/profissional-3.webp`,
        fotoAlt: 'Detailer Thiago Almeida dando acabamento na pintura de um carro',
      },
    ],
  },
};

/**
 * Processo -> acabamento com fotos ilustrativas do modelo. Sem pares
 * reais do mesmo carro, não fingimos antes/depois: as legendas descrevem
 * o que cada foto mostra e a nota avisa que o resultado varia.
 */
function TrabalhosEDetalhes() {
  const pares = [
    {
      processo: {
        url: `${FOTOS}/servico-lavagem-detalhada.webp`,
        alt: 'Carro coberto de espuma durante a lavagem detalhada',
        legenda: 'Pré-lavagem com espuma para soltar a sujeira sem riscar.',
      },
      acabamento: {
        url: `${FOTOS}/galeria-brilho.webp`,
        alt: 'Pintura escura com brilho profundo após o acabamento',
        legenda: 'Pintura limpa, com brilho e reflexo nítidos.',
      },
    },
    {
      processo: {
        url: `${FOTOS}/servico-polimento.webp`,
        alt: 'Profissional polindo a pintura com politriz',
        legenda: 'Polimento técnico painel por painel, com controle de temperatura.',
      },
      acabamento: {
        url: `${FOTOS}/galeria-roda.webp`,
        alt: 'Roda limpa e brilhante após o detalhamento',
        legenda: 'Rodas e detalhes finalizados no acabamento.',
      },
    },
  ];

  return (
    <section id="trabalhos" className="vw-site-section">
      <div className="vw-site-container">
        <h2>Trabalhos e Detalhes</h2>
        <p>Do processo ao acabamento: como o seu carro é tratado aqui dentro.</p>
        <div className="ea-trabalhos-grid">
          {pares.map((par) => (
            <div className="ea-par" key={par.processo.url}>
              <figure>
                <img src={par.processo.url} alt={par.processo.alt} loading="lazy" />
                <figcaption>
                  <span className="ea-rotulo">No processo</span>
                  <br />
                  {par.processo.legenda}
                </figcaption>
              </figure>
              <figure>
                <img src={par.acabamento.url} alt={par.acabamento.alt} loading="lazy" />
                <figcaption>
                  <span className="ea-rotulo">Acabamento</span>
                  <br />
                  {par.acabamento.legenda}
                </figcaption>
              </figure>
            </div>
          ))}
        </div>
        <p className="ea-trabalhos-nota">
          Fotos ilustrativas do processo de trabalho. O resultado final varia conforme o
          estado e o histórico de cuidados de cada veículo — na avaliação, mostramos o que
          dá para recuperar no seu carro antes de fechar o serviço.
        </p>
      </div>
    </section>
  );
}

export function EsteticaAutomotivaTemplate({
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
    ...(temGaleria ? [{ href: '#trabalhos', label: 'Trabalhos' }] : []),
    ...(temEquipe ? [{ href: '#especialistas', label: 'Equipe' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === ESTETICA_AUTOMOTIVA_DEFAULT_CONFIG.nomeNegocio
      ? 'Seu carro com brilho de novo, sem sair da rotina'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="estetica-automotiva"
      className="vw-site-root vw-site-modelo-estetica-automotiva"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="estetica-automotiva"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Agendar Horário' : 'WhatsApp'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="estetica-automotiva"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar Horário' : 'Chamar no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Ver Serviços e Preços"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="estetica-automotiva"
          titulo="Serviços e Preços"
          subtitulo="Lavagem, interior, pintura e extras com valores transparentes. Combine serviços e extras no mesmo agendamento."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Consultar'}
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="estetica-automotiva"
          titulo="Agende o cuidado do seu carro"
          subtitulo="Escolha um ou mais serviços (extras inclusos), o profissional, o dia e o horário."
          modoPreview={modoPreview}
        />

        {temGaleria ? <TrabalhosEDetalhes /> : null}

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="estetica-automotiva"
          titulo="Nossa Equipe"
          subtitulo="Quem cuida do seu carro em cada etapa. Escolha o profissional ao agendar."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Dentro do Estúdio"
          subtitulo="Produtos, processo e acabamento de perto."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre o Estúdio"
          tituloContato="Fale Conosco"
          subtituloContato="Tire dúvidas ou agende o cuidado do seu carro diretamente pelo WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function EsteticaAutomotivaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbEaBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1E2126" />
          <stop offset="55%" stopColor="#17191C" />
          <stop offset="100%" stopColor="#101215" />
        </linearGradient>
        <linearGradient id="thumbEaAccent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D15447" />
          <stop offset="55%" stopColor="#C0453A" />
          <stop offset="100%" stopColor="#9C352C" />
        </linearGradient>
        <radialGradient id="thumbEaGlow" cx="0.78" cy="0.3" r="0.55">
          <stop offset="0%" stopColor="#C0453A" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#C0453A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbEaBg)" />
      <rect width="320" height="180" fill="url(#thumbEaGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#C0453A" strokeOpacity="0.35" />

      {/* topo / marca */}
      <g transform="translate(16, 14)" stroke="#C0453A" strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M3 20 L8 11 Q9 8.5 13 8 L21 8 Q25 8.5 26 11 L30 20" />
        <path d="M2 20 H31" />
        <circle cx="9" cy="23" r="3" fill="#17191C" />
        <circle cx="24" cy="23" r="3" fill="#17191C" />
      </g>
      <rect x="56" y="22" width="58" height="7" rx="3.5" fill="#F2F3F4" opacity="0.94" />
      <rect x="56" y="33" width="40" height="4" rx="2" fill="#9AA0A6" opacity="0.8" />
      <rect x="238" y="20" width="58" height="16" rx="8" fill="url(#thumbEaAccent)" />
      <rect x="252" y="26" width="30" height="4" rx="2" fill="#FFFFFF" opacity="0.9" />

      {/* título */}
      <rect x="22" y="58" width="148" height="13" rx="4" fill="#F2F3F4" />
      <rect x="22" y="77" width="94" height="13" rx="4" fill="url(#thumbEaAccent)" />
      <rect x="22" y="99" width="138" height="5" rx="2.5" fill="#9AA0A6" opacity="0.75" />
      <rect x="22" y="109" width="110" height="5" rx="2.5" fill="#9AA0A6" opacity="0.55" />
      <rect x="22" y="124" width="88" height="20" rx="10" fill="url(#thumbEaAccent)" />
      <rect x="118" y="124" width="72" height="20" rx="10" fill="none" stroke="#C0453A" strokeOpacity="0.55" />

      {/* carro com brilho à direita */}
      <g transform="translate(196, 66)">
        <path
          d="M6 52 L16 34 Q18 29 26 28 L38 14 Q41 10 48 10 L72 10 Q79 10 83 15 L92 28 Q102 30 104 38 L104 52"
          fill="none"
          stroke="#F2F3F4"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M4 52 H106" stroke="#F2F3F4" strokeWidth="3" strokeLinecap="round" />
        <path d="M42 28 L50 15 H70 L80 28" fill="none" stroke="#9AA0A6" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="28" cy="56" r="9" fill="#17191C" stroke="#C0453A" strokeWidth="3" />
        <circle cx="84" cy="56" r="9" fill="#17191C" stroke="#C0453A" strokeWidth="3" />
        <circle cx="28" cy="56" r="2.6" fill="#F2F3F4" />
        <circle cx="84" cy="56" r="2.6" fill="#F2F3F4" />
        {/* brilhos */}
        <path d="M14 6 l2.2 5.8 L22 14 l-5.8 2.2 L14 22 l-2.2-5.8 L6 14 l5.8-2.2 Z" fill="#C0453A" />
        <path d="M96 2 l1.6 4.2 L102 8 l-4.4 1.8 L96 14 l-1.6-4.2 L90 8 l4.4-1.8 Z" fill="#F2F3F4" opacity="0.85" />
      </g>

      {/* cartões de serviço */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#1C1F23" stroke="#C0453A" strokeOpacity="0.32" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#1C1F23" stroke="#C0453A" strokeOpacity="0.32" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#1C1F23" stroke="#C0453A" strokeOpacity="0.32" />
    </svg>
  );
}
