import { MapPin } from 'lucide-react';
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
import './limpeza.css';

/**
 * Template Serviços de Limpeza — faxina com agendamento online.
 * Tema claro neutro + verde-azulado/ciano contido, simples e limpo.
 * O motor de agendamento (SiteAgendamentoFluxo) permite selecionar VÁRIOS
 * serviços de uma vez, então tamanho da casa e extras são modelados como
 * serviços agendáveis distintos: faxina por tamanho (até 2 quartos / casa
 * completa) e extras (geladeira, forno, janelas) somam preço e duração ao
 * mesmo agendamento. Sem edição nas seções compartilhadas.
 * Fotos de demonstração servidas do próprio app em
 * /assets/templates/limpeza/ (public/assets/templates/limpeza/*.webp),
 * baixadas do Pexels (licença livre), sem imagem externa. Números e
 * depoimentos nascem desligados/vazios: nada de estatística ou avaliação
 * inventada no site do cliente.
 * O registro no gerador (TemplateId/schema/index) é feito pelo coordenador.
 */
export const LIMPEZA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Casa Brilhando',
  slogan: 'Faxina · Limpeza pesada · Organização',
  heroSelo: 'Limpeza residencial · Agendamento online',
  heroPalavraDestaque: 'brilhando',
  fraseDestaque:
    'Faxina completa com equipe de confiança, produtos inclusos e horário marcado pelo site. Você escolhe o tamanho da casa, adiciona os extras que quiser e a gente deixa tudo brilhando.',
  sobre:
    'A Casa Brilhando é a equipe de limpeza para quem quer chegar em casa e encontrar tudo no lugar: faxina padrão ou pesada, limpeza de estofados e vidros, passadoria e organização de armários, sempre com produtos e equipamentos inclusos. Você agenda online, escolhe quem vai à sua casa e combina os extras na mesma visita.',
  corPrincipal: '#173A3A',
  corDestaque: '#0E7C86',
  tema: 'claro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/limpeza/hero.webp',
    alt: 'Equipe de limpeza uniformizada com aspirador e balde em sala de estar',
  },
  galeria: [
    {
      id: 'limp-g1',
      url: '/assets/templates/limpeza/galeria-1.webp',
      alt: 'Aspirador de pó em uso durante a limpeza do piso',
    },
    {
      id: 'limp-g2',
      url: '/assets/templates/limpeza/galeria-2.webp',
      alt: 'Espelho do banheiro sendo limpo com espanador',
    },
    {
      id: 'limp-g3',
      url: '/assets/templates/limpeza/galeria-3.webp',
      alt: 'Luvas, esponjas e produtos de limpeza organizados',
    },
    {
      id: 'limp-g4',
      url: '/assets/templates/limpeza/galeria-4.webp',
      alt: 'Tapete sendo aspirado embaixo do móvel da sala',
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
      id: 'limp-d1',
      ativo: true,
      titulo: 'Equipe de Confiança',
      subtitulo: 'Você sabe quem vai à sua casa e escolhe a profissional',
      icone: 'shield',
    },
    {
      id: 'limp-d2',
      ativo: true,
      titulo: 'Produtos Inclusos',
      subtitulo: 'Levamos produtos e equipamentos, você não compra nada',
      icone: 'sparkles',
    },
    {
      id: 'limp-d3',
      ativo: true,
      titulo: 'Agendamento Online',
      subtitulo: 'Escolha dia e horário pelo site, sem ficar no telefone',
      icone: 'clock',
    },
    {
      id: 'limp-d4',
      ativo: true,
      titulo: 'Extras na Mesma Visita',
      subtitulo: 'Geladeira, forno e janelas somados à faxina do dia',
      icone: 'check',
    },
  ],
  numeros: [],
  depoimentos: [],
  servicos: [
    {
      id: 'limp-1',
      nome: 'Faxina padrão — até 2 quartos',
      descricao:
        'Limpeza completa de apartamento ou casa de até 2 quartos: cozinha, banheiros, quartos e sala, com piso aspirado e passado pano.',
      preco: 180,
      preco_a_partir: true,
      duracao_min: 240,
      categoria: 'Faxina',
      destaque: true,
      foto: '/assets/templates/limpeza/servico-faxina-padrao.webp',
      fotoAlt: 'Profissional passando pano no piso do quarto durante a faxina',
    },
    {
      id: 'limp-2',
      nome: 'Faxina completa — casa grande',
      descricao:
        'Para casas de 3 quartos ou mais: limpeza completa de todos os cômodos, com equipe reforçada para terminar no mesmo dia.',
      preco: 280,
      preco_a_partir: true,
      duracao_min: 360,
      categoria: 'Faxina',
      destaque: true,
      foto: '/assets/templates/limpeza/servico-faxina-completa.webp',
      fotoAlt: 'Equipe de limpeza trabalhando junta na sala de estar',
    },
    {
      id: 'limp-3',
      nome: 'Faxina pesada',
      descricao:
        'Limpeza profunda para casa que ficou um tempo sem faxina: rejuntes, gordura da cozinha, box, rodapés e cantinhos esquecidos.',
      preco: 320,
      preco_a_partir: true,
      duracao_min: 360,
      categoria: 'Faxina',
      foto: '/assets/templates/limpeza/servico-faxina-pesada.webp',
      fotoAlt: 'Mão com luva amarela esfregando o vaso sanitário com esponja',
    },
    {
      id: 'limp-4',
      nome: 'Limpeza pós-obra',
      descricao:
        'Retirada de poeira de obra, respingos de tinta e cimento, e limpeza fina para você se mudar sem sujeira de construção.',
      preco: 450,
      preco_a_partir: true,
      duracao_min: 480,
      categoria: 'Faxina',
      foto: '/assets/templates/limpeza/servico-pos-obra.webp',
      fotoAlt: 'Profissional em escada limpando a parede alta da sala',
    },
    {
      id: 'limp-5',
      nome: 'Limpeza de estofados',
      descricao:
        'Higienização de sofá, poltronas e colchões com extratora, removendo poeira, manchas leves e odores do tecido.',
      preco: 160,
      preco_a_partir: true,
      duracao_min: 120,
      categoria: 'Limpeza especializada',
      foto: '/assets/templates/limpeza/servico-estofados.webp',
      fotoAlt: 'Profissional higienizando o estofado com cuidado',
    },
    {
      id: 'limp-6',
      nome: 'Limpeza de vidros e espelhos',
      descricao:
        'Vidros de janelas, portas de vidro, box e espelhos limpos sem mancha, por dentro e por fora onde o acesso é seguro.',
      preco: 120,
      preco_a_partir: true,
      duracao_min: 120,
      categoria: 'Limpeza especializada',
      foto: '/assets/templates/limpeza/servico-vidros.webp',
      fotoAlt: 'Profissional limpando o vidro da janela com pano',
    },
    {
      id: 'limp-7',
      nome: 'Passadoria',
      descricao:
        'Roupas passadas e dobradas na sua casa, do jeito que você gosta: camisas, calças, vestidos e roupa de cama.',
      preco: 90,
      preco_a_partir: true,
      duracao_min: 180,
      categoria: 'Limpeza especializada',
      foto: '/assets/templates/limpeza/servico-passadoria.webp',
      fotoAlt: 'Profissional dobrando roupas de cama limpas e passadas',
    },
    {
      id: 'limp-8',
      nome: 'Organização de armários',
      descricao:
        'Organização de guarda-roupa, armários da cozinha e despensa, com dobra padronizada e tudo fácil de achar depois.',
      preco: 150,
      preco_a_partir: true,
      duracao_min: 240,
      categoria: 'Limpeza especializada',
      foto: '/assets/templates/limpeza/servico-organizacao.webp',
      fotoAlt: 'Profissional organizando as prateleiras do armário',
    },
    {
      id: 'limp-9',
      nome: 'Extra: limpeza da geladeira',
      descricao:
        'Limpeza interna da geladeira e do freezer, com retirada dos alimentos, lavagem das prateleiras e organização de volta.',
      preco: 50,
      preco_a_partir: false,
      duracao_min: 45,
      categoria: 'Extras',
      foto: '/assets/templates/limpeza/extra-geladeira.webp',
      fotoAlt: 'Profissional limpando a bancada e os eletrodomésticos da cozinha',
    },
    {
      id: 'limp-10',
      nome: 'Extra: forno e fogão',
      descricao:
        'Desengorduramento do forno, das bocas e da mesa do fogão, deixando a cozinha pronta para cozinhar sem cheiro de gordura.',
      preco: 60,
      preco_a_partir: false,
      duracao_min: 60,
      categoria: 'Extras',
      foto: '/assets/templates/limpeza/extra-forno.webp',
      fotoAlt: 'Profissional com luvas limpando o forno da cozinha',
    },
    {
      id: 'limp-11',
      nome: 'Extra: janelas e trilhos',
      descricao:
        'Limpeza das janelas, trilhos e peitoris por dentro, somada à faxina do dia para a casa ficar completa.',
      preco: 50,
      preco_a_partir: false,
      duracao_min: 60,
      categoria: 'Extras',
      foto: '/assets/templates/limpeza/extra-janelas.webp',
      fotoAlt: 'Mãos com luvas rosas limpando o peitoril da janela',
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
  mensagemWhatsapp: 'Olá! Vi o site e gostaria de agendar uma faxina na minha casa.',
  endereco: 'Atendimento a domicílio — base na Rua das Acácias, 250 — Centro',
  linkMapa: 'https://maps.google.com/?q=Rua+das+Acacias,+250',
  instagram: 'https://instagram.com/casabrilhando.limpeza',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: true,
    passo_min: 30,
    antecedencia_min: 720,
    limite_dias: 30,
    profissionais: [
      {
        id: 'limp-prof-1',
        nome: 'Camila Duarte',
        especialidade: 'Faxina completa e limpeza pesada',
        foto: '/assets/templates/limpeza/profissional-1.webp',
        fotoAlt: 'Profissional Camila Duarte de uniforme segurando pano e balde',
      },
      {
        id: 'limp-prof-2',
        nome: 'Juliana Santos',
        especialidade: 'Faxina padrão e organização de armários',
        foto: '/assets/templates/limpeza/profissional-2.webp',
        fotoAlt: 'Profissional Juliana Santos de uniforme com o rodo na mão',
      },
      {
        id: 'limp-prof-3',
        nome: 'Renata Almeida',
        especialidade: 'Cozinha, forno, geladeira e passadoria',
        foto: '/assets/templates/limpeza/profissional-3.webp',
        fotoAlt: 'Profissional Renata Almeida de avental e luvas sorrindo',
      },
    ],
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

export function LimpezaTemplate({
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
    { href: '#area-atendida', label: 'Área atendida' },
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === LIMPEZA_DEFAULT_CONFIG.nomeNegocio
      ? 'Sua casa brilhando, sem esforço'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="limpeza"
      className="vw-site-root vw-site-modelo-limpeza"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="limpeza"
        navLinks={navLinks}
        ctaLabel={agendaAtiva ? 'Agendar Faxina' : 'WhatsApp'}
        ctaHref={agendaAtiva ? '#agendamento' : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="limpeza"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel={agendaAtiva ? 'Agendar Faxina' : 'Chamar no WhatsApp'}
          ctaPrimarioHref={agendaAtiva ? '#agendamento' : undefined}
          ctaSecundarioLabel="Ver Serviços e Preços"
          ctaSecundarioHref="#servicos"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="limpeza"
          titulo="Serviços e Preços"
          subtitulo="Escolha a faxina pelo tamanho da sua casa e some os extras que quiser — geladeira, forno e janelas entram na mesma visita."
          mostrarFiltrosCategoria
          acaoHref={agendaAtiva ? '#agendamento' : '#contato'}
          acaoLabel={agendaAtiva ? 'Agendar' : 'Consultar'}
        />

        <SiteAgendamentoFluxo
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modelo="limpeza"
          titulo="Agende sua faxina"
          subtitulo="Escolha a faxina e os extras, a profissional, o dia e o horário. A gente leva os produtos."
          modoPreview={modoPreview}
        />

        <SiteEspecialistas
          config={config}
          profissionais={profissionais}
          modelo="limpeza"
          titulo="Quem Vai à Sua Casa"
          subtitulo="Equipe de confiança, com nome e foto. Escolha a profissional ao agendar."
        />

        <section id="area-atendida" className="vw-site-section vw-site-section-tight">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Área atendida</h2>
              <p className="vw-site-sec-sub">
                Atendemos a domicílio nestes bairros e na região. Não achou o seu? Chame no
                WhatsApp e confirme antes de agendar.
              </p>
            </div>
            <div className="vw-site-card vw-limp-area">
              {AREA_ATENDIDA_DEMO.map((bairro) => (
                <span key={bairro} className="vw-limp-area-chip">
                  <MapPin className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                  {bairro}
                </span>
              ))}
            </div>
          </div>
        </section>

        <SiteGaleriaCarousel
          config={config}
          titulo="Casa limpa de verdade"
          subtitulo="Detalhes que fazem diferença: espelhos, tapetes e cantinhos."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteFaixaInfoRapida config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Sobre a Casa Brilhando"
          tituloContato="Fale Conosco"
          subtituloContato="Tire dúvidas ou agende sua faxina diretamente pelo WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function LimpezaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbLimpBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FAFCFC" />
          <stop offset="55%" stopColor="#EDF5F5" />
          <stop offset="100%" stopColor="#DCECEC" />
        </linearGradient>
        <linearGradient id="thumbLimpAccent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#15919B" />
          <stop offset="55%" stopColor="#0E7C86" />
          <stop offset="100%" stopColor="#0A5E66" />
        </linearGradient>
        <radialGradient id="thumbLimpGlow" cx="0.78" cy="0.28" r="0.55">
          <stop offset="0%" stopColor="#0E7C86" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#0E7C86" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbLimpBg)" />
      <rect width="320" height="180" fill="url(#thumbLimpGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#0E7C86" strokeOpacity="0.35" />

      {/* topo / marca: casinha com brilho */}
      <g transform="translate(20,14)">
        <path
          d="M4 16 L16 5 L28 16 V29 H4 Z"
          fill="none"
          stroke="url(#thumbLimpAccent)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M16 13 L17.8 17.2 L22 19 L17.8 20.8 L16 25 L14.2 20.8 L10 19 L14.2 17.2 Z"
          fill="#15919B"
        />
      </g>
      <rect x="58" y="22" width="70" height="7" rx="3.5" fill="#173A3A" opacity="0.94" />
      <rect x="58" y="33" width="44" height="4" rx="2" fill="#8FB5B5" opacity="0.8" />
      <rect x="234" y="20" width="62" height="16" rx="8" fill="url(#thumbLimpAccent)" />
      <rect x="248" y="26" width="34" height="4" rx="2" fill="#FFFFFF" opacity="0.9" />

      {/* título */}
      <rect x="22" y="58" width="148" height="13" rx="4" fill="#173A3A" />
      <rect x="22" y="77" width="98" height="13" rx="4" fill="url(#thumbLimpAccent)" />
      <rect x="22" y="99" width="138" height="5" rx="2.5" fill="#8FB5B5" opacity="0.75" />
      <rect x="22" y="109" width="110" height="5" rx="2.5" fill="#8FB5B5" opacity="0.55" />
      <rect x="22" y="124" width="90" height="20" rx="10" fill="url(#thumbLimpAccent)" />
      <rect x="120" y="124" width="72" height="20" rx="10" fill="none" stroke="#0E7C86" strokeOpacity="0.55" />

      {/* borrifador com bolhas à direita */}
      <g transform="translate(222,50)">
        <path
          d="M26 34 h22 v10 h-22 Z M30 34 v-8 h14 v8 M44 26 l18 -8 4 7 -16 7 Z"
          fill="url(#thumbLimpAccent)"
        />
        <path
          d="M22 48 a6 6 0 0 1 6 -6 h20 a6 6 0 0 1 6 6 v34 a8 8 0 0 1 -8 8 H30 a8 8 0 0 1 -8 -8 Z"
          fill="#FFFFFF"
          stroke="#0E7C86"
          strokeOpacity="0.5"
          strokeWidth="2.5"
        />
        <path d="M22 66 q8 -6 16 0 t16 0 v16 a8 8 0 0 1 -8 8 H30 a8 8 0 0 1 -8 -8 Z" fill="#0E7C86" opacity="0.35" />
        <circle cx="74" cy="14" r="4" fill="none" stroke="#0E7C86" strokeOpacity="0.55" strokeWidth="2" />
        <circle cx="84" cy="26" r="2.8" fill="none" stroke="#0E7C86" strokeOpacity="0.45" strokeWidth="2" />
        <circle cx="70" cy="30" r="2.2" fill="none" stroke="#0E7C86" strokeOpacity="0.4" strokeWidth="2" />
        <path
          d="M8 20 L9.6 24.4 L14 26 L9.6 27.6 L8 32 L6.4 27.6 L2 26 L6.4 24.4 Z"
          fill="#15919B"
        />
      </g>

      {/* cartões de serviço */}
      <rect x="22" y="154" width="84" height="14" rx="5" fill="#FFFFFF" stroke="#0E7C86" strokeOpacity="0.32" />
      <rect x="114" y="154" width="84" height="14" rx="5" fill="#FFFFFF" stroke="#0E7C86" strokeOpacity="0.32" />
      <rect x="206" y="154" width="84" height="14" rx="5" fill="#FFFFFF" stroke="#0E7C86" strokeOpacity="0.32" />
    </svg>
  );
}
