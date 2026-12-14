import { AGENDA_CONFIG_PADRAO } from '../../lib/agenda';
import {
  SiteCardapioCarrinho,
  SiteDepoimentos,
  SiteDestaques,
  SiteGaleriaCarousel,
  SiteHeader,
  SiteHero,
  SiteNumeros,
  SiteServicosGrid,
  SiteSobreHorariosContatoRodape,
  usarCarrinhoRestaurante,
} from '../sections';
import type { SiteAdicionalItem, SiteConfig, SiteGrupoEscolha } from '../types';
import { construirVariaveisSite, type SiteTemplateProps } from './shared';
import './confeitaria.css';

/**
 * Template Confeitaria — tema claro suave, cacau + rosa queimado contido.
 * Encomendas de bolos e doces reaproveitando o motor de cardápio/carrinho
 * do restaurante: catálogo por categorias, montagem da encomenda (tamanho/
 * peso, massa e recheio obrigatórios, adicionais com contador, observação
 * para a escrita no bolo), entrega programada/retirada e pedido organizado
 * no WhatsApp. Prazo de encomenda vai em `tempoEstimado` ("2 dias"), que o
 * motor exibe como chip no topo e como "Entrega estimada" no carrinho.
 * Fotos de demonstração servidas do próprio app em
 * /assets/templates/confeitaria/, sem imagem externa. Números e depoimentos
 * nascem desligados/vazios de propósito. Sem agenda.
 */

/** Tamanho/peso do bolo de festa: 1 kg incluso no preço base. */
const GRUPO_TAMANHO_BOLO: SiteGrupoEscolha = {
  id: 'grupo-tamanho-bolo',
  titulo: 'Escolha o tamanho do bolo',
  obrigatorio: true,
  minEscolhas: 1,
  maxEscolhas: 1,
  opcoes: [
    { id: 'bolo-1kg', nome: '1 kg (serve 10 a 12 fatias)', precoExtra: 0 },
    { id: 'bolo-2kg', nome: '2 kg (serve 20 a 24 fatias)', precoExtra: 70 },
    { id: 'bolo-3kg', nome: '3 kg (serve 30 a 36 fatias)', precoExtra: 140 },
  ],
};

const GRUPO_MASSA: SiteGrupoEscolha = {
  id: 'grupo-massa',
  titulo: 'Escolha a massa',
  obrigatorio: true,
  minEscolhas: 1,
  maxEscolhas: 1,
  opcoes: [
    { id: 'massa-chocolate', nome: 'Chocolate', precoExtra: 0 },
    { id: 'massa-baunilha', nome: 'Baunilha', precoExtra: 0 },
    { id: 'massa-red-velvet', nome: 'Red velvet', precoExtra: 10 },
    { id: 'massa-cenoura', nome: 'Cenoura', precoExtra: 0 },
  ],
};

const GRUPO_RECHEIO: SiteGrupoEscolha = {
  id: 'grupo-recheio',
  titulo: 'Escolha o recheio',
  obrigatorio: true,
  minEscolhas: 1,
  maxEscolhas: 1,
  opcoes: [
    { id: 'recheio-brigadeiro', nome: 'Brigadeiro gourmet', precoExtra: 0 },
    { id: 'recheio-ninho-morango', nome: 'Leite ninho com morango', precoExtra: 8 },
    { id: 'recheio-doce-leite', nome: 'Doce de leite', precoExtra: 0 },
    { id: 'recheio-beijinho', nome: 'Beijinho de coco', precoExtra: 0 },
  ],
};

const ADICIONAIS_BOLO: SiteAdicionalItem[] = [
  { id: 'adic-topo', nome: 'Topo de bolo personalizado', preco: 15, maxQuantidade: 1 },
  { id: 'adic-morangos', nome: 'Morangos frescos na decoração', preco: 12, maxQuantidade: 2 },
  { id: 'adic-flores', nome: 'Flores comestíveis', preco: 18, maxQuantidade: 1 },
  { id: 'adic-vela', nome: 'Vela de aniversário', preco: 6, maxQuantidade: 3 },
];

const GRUPOS_BOLO_FESTA: SiteGrupoEscolha[] = [GRUPO_TAMANHO_BOLO, GRUPO_MASSA, GRUPO_RECHEIO];

export const CONFEITARIA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Doce Amor Confeitaria',
  slogan: 'Bolos e doces sob encomenda',
  heroSelo: 'Encomendas com 2 dias de antecedência',
  heroPalavraDestaque: 'com carinho!',
  fraseDestaque:
    'Bolo de festa montado do seu jeito — tamanho, massa e recheio —, brigadeiros enrolados um a um e kits completos para a sua comemoração. Monte a encomenda aqui e finalize no WhatsApp.',
  sobre:
    'A Doce Amor nasceu na cozinha de casa, fazendo bolo para a família e para os vizinhos. Hoje atendemos aniversários, casamentos e aquele café da tarde especial, sempre sob encomenda: nada fica pronto esperando na prateleira. Trabalhamos com chocolate de verdade, frutas frescas e recheios generosos, e combinamos a entrega programada para o bolo chegar no horário da festa. Escreva a frase que vai no bolo na observação do pedido que a gente capricha na letra.',
  corPrincipal: '#46302A',
  corDestaque: '#B65C70',
  tema: 'claro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/confeitaria/hero-bolo-chocolate.webp',
    alt: 'Bolo de chocolate com cobertura escorrendo e rosas de brigadeiro no topo',
  },
  galeria: [
    {
      id: 'conf-g1',
      url: '/assets/templates/confeitaria/bolo-frutas-vermelhas.webp',
      alt: 'Bolo branco de dois andares decorado com morangos e frutas vermelhas',
    },
    {
      id: 'conf-g2',
      url: '/assets/templates/confeitaria/hero-bolo-chocolate.webp',
      alt: 'Bolo de chocolate com cobertura escorrendo e rosas de brigadeiro no topo',
    },
    {
      id: 'conf-g3',
      url: '/assets/templates/confeitaria/kit-festa.webp',
      alt: 'Bolo de aniversário colorido com confeitos e fatia cortada mostrando as camadas',
    },
    {
      id: 'conf-g4',
      url: '/assets/templates/confeitaria/cupcakes.webp',
      alt: 'Cupcakes de chocolate com cobertura cremosa em forminhas',
    },
    {
      id: 'conf-g5',
      url: '/assets/templates/confeitaria/macarons.webp',
      alt: 'Macarons coloridos enfileirados',
    },
    {
      id: 'conf-g6',
      url: '/assets/templates/confeitaria/bolo-casamento.webp',
      alt: 'Bolo de casamento branco de três andares com flores claras',
    },
  ],
  secoes: {
    destaques: true,
    servicos: true,
    cardapio: true,
    sobre: true,
    galeria: true,
    horarios: true,
    localizacao: true,
    contato: true,
    agendamento: false,
    especialistas: false,
    depoimentos: false,
    numeros: false,
  },
  destaques: [
    {
      id: 'conf-d1',
      ativo: true,
      titulo: 'Encomenda Personalizada',
      subtitulo: 'Tamanho, massa, recheio e topo do seu jeito',
      icone: 'sparkles',
    },
    {
      id: 'conf-d2',
      ativo: true,
      titulo: 'Feito sob Encomenda',
      subtitulo: 'Produzimos para o dia da sua festa, sem estoque parado',
      icone: 'heart',
    },
    {
      id: 'conf-d3',
      ativo: true,
      titulo: 'Entrega Programada',
      subtitulo: 'Combinamos dia e horário para chegar na hora da comemoração',
      icone: 'truck',
    },
    {
      id: 'conf-d4',
      ativo: true,
      titulo: 'Pedido pelo WhatsApp',
      subtitulo: 'Você monta aqui e confirma os detalhes direto com a gente',
      icone: 'headphones',
    },
  ],
  numeros: [],
  depoimentos: [],
  restaurante: {
    taxaEntrega: 12,
    categorias: ['Bolos de Festa', 'Bolos Caseiros', 'Doces e Brigadeiros', 'Kits e Combos'],
    formasPagamento: ['Pix', 'Cartão na entrega', 'Dinheiro'],
    // Prazo de encomenda: o motor exibe "Entrega estimada: 2 dias".
    tempoEstimado: '2 dias',
    permitirReservaMesa: false,
    pedidoMinimo: 40,
  },
  servicos: [
    {
      id: 'bolo-chocolate-belga',
      nome: 'Bolo de Chocolate Belga',
      descricao:
        'A partir de R$ 85 (1 kg). Massa fofinha, recheio generoso e cobertura de chocolate escorrendo. Escolha tamanho, massa e recheio; a frase do bolo vai na observação.',
      preco: 85,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Bolos de Festa',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/confeitaria/hero-bolo-chocolate.webp',
      fotoAlt: 'Bolo de chocolate com cobertura escorrendo e rosas de brigadeiro no topo',
      adicionais: ADICIONAIS_BOLO,
      adicionaisLimite: 5,
      gruposEscolha: GRUPOS_BOLO_FESTA,
    },
    {
      id: 'bolo-frutas-vermelhas',
      nome: 'Bolo de Frutas Vermelhas',
      descricao:
        'A partir de R$ 95 (1 kg). Chantininho leve com morangos e frutas vermelhas frescas na decoração. Escolha tamanho, massa e recheio.',
      preco: 95,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Bolos de Festa',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/confeitaria/bolo-frutas-vermelhas.webp',
      fotoAlt: 'Bolo branco de dois andares decorado com morangos e frutas vermelhas',
      adicionais: ADICIONAIS_BOLO,
      adicionaisLimite: 5,
      gruposEscolha: GRUPOS_BOLO_FESTA,
    },
    {
      id: 'bolo-floresta-negra',
      nome: 'Bolo Floresta Negra',
      descricao:
        'A partir de R$ 90 (1 kg). Chocolate com chantilly, cerejas e raspas de chocolate — o clássico das festas em família.',
      preco: 90,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Bolos de Festa',
      esgotado: false,
      foto: '/assets/templates/confeitaria/bolo-floresta-negra.webp',
      fotoAlt: 'Bolo floresta negra com cerejas e camadas de chocolate e chantilly',
      adicionais: ADICIONAIS_BOLO,
      adicionaisLimite: 5,
      gruposEscolha: [GRUPO_TAMANHO_BOLO, GRUPO_MASSA],
    },
    {
      id: 'bolo-casamento',
      nome: 'Bolo de Casamento e 15 Anos',
      descricao:
        'A partir de R$ 450 (2 andares). Projeto sob medida com degustação dos sabores antes de fechar. Conte a data e o tema na observação.',
      preco: 450,
      preco_a_partir: true,
      duracao_min: 120,
      categoria: 'Bolos de Festa',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/confeitaria/bolo-casamento.webp',
      fotoAlt: 'Bolo de casamento branco de três andares com flores claras',
      adicionais: [
        { id: 'adic-topo-noivos', nome: 'Topo personalizado (noivos/debutante)', preco: 45, maxQuantidade: 1 },
        { id: 'adic-flores-naturais', nome: 'Flores naturais na decoração', preco: 60, maxQuantidade: 1 },
        { id: 'adic-degustacao', nome: 'Caixa de degustação de sabores', preco: 35, maxQuantidade: 2 },
      ],
      adicionaisLimite: 4,
      gruposEscolha: [
        {
          id: 'grupo-andares',
          titulo: 'Escolha os andares',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'andares-2', nome: '2 andares (serve cerca de 40 fatias)', precoExtra: 0 },
            { id: 'andares-3', nome: '3 andares (serve cerca de 70 fatias)', precoExtra: 180 },
          ],
        },
        {
          id: 'grupo-sabor-casamento',
          titulo: 'Escolha o sabor principal',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'sabor-ninho-morango', nome: 'Baunilha com leite ninho e morango', precoExtra: 0 },
            { id: 'sabor-chocolate-nozes', nome: 'Chocolate com nozes', precoExtra: 30 },
            { id: 'sabor-red-velvet', nome: 'Red velvet com cream cheese', precoExtra: 30 },
            { id: 'sabor-abacaxi-coco', nome: 'Abacaxi com coco', precoExtra: 0 },
          ],
        },
      ],
    },
    {
      id: 'bolo-caseiro-chocolate',
      nome: 'Bolo Caseiro com Cobertura de Chocolate',
      descricao:
        'Aquele bolo de vó, macio e com cobertura generosa de chocolate. Serve 10 a 12 fatias, perfeito para o café da tarde.',
      preco: 45,
      duracao_min: 40,
      categoria: 'Bolos Caseiros',
      esgotado: false,
      foto: '/assets/templates/confeitaria/bolo-caseiro-chocolate.webp',
      fotoAlt: 'Bolo caseiro branco com cobertura de chocolate escorrendo',
      adicionais: [
        { id: 'adic-granulado', nome: 'Granulado belga por cima', preco: 6, maxQuantidade: 1 },
        { id: 'adic-morangos-caseiro', nome: 'Morangos frescos por cima', preco: 12, maxQuantidade: 1 },
      ],
      adicionaisLimite: 2,
    },
    {
      id: 'bolo-morango-chantininho',
      nome: 'Bolo de Morango com Chantininho',
      descricao:
        'Massa de baunilha, recheio de leite ninho com morangos frescos e chantininho leve. Serve 10 a 12 fatias.',
      preco: 58,
      duracao_min: 40,
      categoria: 'Bolos Caseiros',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/confeitaria/bolo-morango.webp',
      fotoAlt: 'Fatia de bolo de morango com chantininho e morangos frescos',
    },
    {
      id: 'torta-maca',
      nome: 'Torta de Maçã Caseira',
      descricao:
        'Massa amanteigada com maçãs e canela, trançado feito à mão. Serve 8 a 10 fatias; ótima morna com sorvete.',
      preco: 48,
      duracao_min: 40,
      categoria: 'Bolos Caseiros',
      esgotado: false,
      foto: '/assets/templates/confeitaria/torta-maca.webp',
      fotoAlt: 'Torta de maçã caseira com trançado de massa ao lado de maçãs',
    },
    {
      id: 'cento-brigadeiros',
      nome: 'Cento de Brigadeiros Gourmet',
      descricao:
        '100 docinhos enrolados um a um, em forminhas coloridas ou neutras. Escolha até 4 sabores para o cento.',
      preco: 120,
      duracao_min: 60,
      categoria: 'Doces e Brigadeiros',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/confeitaria/brigadeiros.webp',
      fotoAlt: 'Brigadeiros de chocolate enfileirados vistos de cima',
      adicionais: [
        { id: 'adic-caixa-presente', nome: 'Caixa presenteável com laço', preco: 15, maxQuantidade: 1 },
        { id: 'adic-forminha-luxo', nome: 'Forminhas douradas', preco: 10, maxQuantidade: 1 },
      ],
      adicionaisLimite: 2,
      gruposEscolha: [
        {
          id: 'grupo-sabores-brigadeiro',
          titulo: 'Escolha até 4 sabores do cento',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 4,
          opcoes: [
            { id: 'brig-tradicional', nome: 'Brigadeiro tradicional', precoExtra: 0 },
            { id: 'brig-beijinho', nome: 'Beijinho de coco', precoExtra: 0 },
            { id: 'brig-ninho', nome: 'Leite ninho', precoExtra: 0 },
            { id: 'brig-bicho-pe', nome: 'Bicho de pé (morango)', precoExtra: 0 },
            { id: 'brig-ninho-nutella', nome: 'Leite ninho com Nutella', precoExtra: 15 },
            { id: 'brig-pistache', nome: 'Pistache', precoExtra: 20 },
          ],
        },
      ],
    },
    {
      id: 'caixa-bombons',
      nome: 'Caixa de Bombons Finos',
      descricao:
        'Bombons artesanais de chocolate ao leite e meio amargo, com recheios variados. Pronta para presentear.',
      preco: 65,
      duracao_min: 30,
      categoria: 'Doces e Brigadeiros',
      esgotado: false,
      foto: '/assets/templates/confeitaria/bombons.webp',
      fotoAlt: 'Caixa aberta de bombons finos de chocolate variados',
      adicionais: [
        { id: 'adic-cartao', nome: 'Cartão com mensagem escrita à mão', preco: 5, maxQuantidade: 1 },
      ],
      adicionaisLimite: 1,
      gruposEscolha: [
        {
          id: 'grupo-tamanho-caixa',
          titulo: 'Escolha o tamanho da caixa',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'caixa-12', nome: '12 bombons', precoExtra: 0 },
            { id: 'caixa-24', nome: '24 bombons', precoExtra: 55 },
          ],
        },
      ],
    },
    {
      id: 'cupcakes-decorados',
      nome: 'Cupcakes Decorados (caixa com 12)',
      descricao:
        'Cupcakes macios com cobertura cremosa, decorados nas cores da sua festa. Escolha massa e cobertura.',
      preco: 72,
      duracao_min: 40,
      categoria: 'Doces e Brigadeiros',
      esgotado: false,
      foto: '/assets/templates/confeitaria/cupcakes.webp',
      fotoAlt: 'Cupcakes de chocolate com cobertura cremosa em forminhas',
      adicionais: [
        { id: 'adic-topper-cupcake', nome: 'Toppers personalizados (12 un.)', preco: 12, maxQuantidade: 1 },
      ],
      adicionaisLimite: 1,
      gruposEscolha: [
        {
          id: 'grupo-massa-cupcake',
          titulo: 'Escolha a massa dos cupcakes',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'cup-chocolate', nome: 'Chocolate', precoExtra: 0 },
            { id: 'cup-baunilha', nome: 'Baunilha', precoExtra: 0 },
            { id: 'cup-red-velvet', nome: 'Red velvet', precoExtra: 8 },
          ],
        },
        {
          id: 'grupo-cobertura-cupcake',
          titulo: 'Escolha a cobertura',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'cob-chocolate', nome: 'Brigadeiro cremoso', precoExtra: 0 },
            { id: 'cob-chantininho', nome: 'Chantininho', precoExtra: 0 },
            { id: 'cob-morango', nome: 'Morango', precoExtra: 0 },
          ],
        },
      ],
    },
    {
      id: 'macarons',
      nome: 'Macarons (caixa com 12)',
      descricao:
        'Macarons crocantes por fora e macios por dentro, em sabores variados e cores suaves. Ideais para mesa de doces e lembrancinhas.',
      preco: 68,
      duracao_min: 30,
      categoria: 'Doces e Brigadeiros',
      esgotado: false,
      foto: '/assets/templates/confeitaria/macarons.webp',
      fotoAlt: 'Macarons coloridos enfileirados',
    },
    {
      id: 'kit-festa-completo',
      nome: 'Kit Festa Completo',
      descricao:
        'Bolo de festa + docinhos + salgadinhos para você só se preocupar em comemorar. Monte o tamanho de cada parte do kit.',
      preco: 329,
      precoPromocional: 289,
      duracao_min: 90,
      categoria: 'Kits e Combos',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/confeitaria/kit-festa.webp',
      fotoAlt: 'Bolo de aniversário colorido com confeitos e fatia cortada mostrando as camadas',
      adicionais: [
        { id: 'adic-topo-kit', nome: 'Topo de bolo personalizado', preco: 15, maxQuantidade: 1 },
        { id: 'adic-refrigerante', nome: 'Refrigerante 2 litros', preco: 12, maxQuantidade: 6 },
        { id: 'adic-vela-kit', nome: 'Vela de aniversário', preco: 6, maxQuantidade: 3 },
      ],
      adicionaisLimite: 8,
      gruposEscolha: [
        {
          id: 'grupo-kit-bolo',
          titulo: 'Tamanho do bolo do kit',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'kit-bolo-1kg', nome: 'Bolo de 1 kg (10 a 12 fatias)', precoExtra: 0 },
            { id: 'kit-bolo-2kg', nome: 'Bolo de 2 kg (20 a 24 fatias)', precoExtra: 70 },
            { id: 'kit-bolo-3kg', nome: 'Bolo de 3 kg (30 a 36 fatias)', precoExtra: 140 },
          ],
        },
        {
          id: 'grupo-kit-doces',
          titulo: 'Quantidade de docinhos',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'kit-doces-50', nome: '50 docinhos variados', precoExtra: 0 },
            { id: 'kit-doces-100', nome: '100 docinhos variados', precoExtra: 60 },
          ],
        },
        {
          id: 'grupo-kit-salgados',
          titulo: 'Quantidade de salgadinhos',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'kit-salg-50', nome: '50 salgadinhos variados', precoExtra: 0 },
            { id: 'kit-salg-100', nome: '100 salgadinhos variados', precoExtra: 55 },
            { id: 'kit-salg-0', nome: 'Sem salgadinhos', precoExtra: 0 },
          ],
        },
      ],
    },
    {
      id: 'kit-cafe-tarde',
      nome: 'Kit Café da Tarde',
      descricao:
        'Bolo caseiro + muffins + cookies para receber a família sem ir para a cozinha. Escolha o sabor do bolo e a bebida.',
      preco: 99,
      precoPromocional: 89,
      duracao_min: 50,
      categoria: 'Kits e Combos',
      esgotado: false,
      foto: '/assets/templates/confeitaria/kit-cafe.webp',
      fotoAlt: 'Muffins dourados em prato branco para o café da tarde',
      adicionais: [
        { id: 'adic-cookies-extra', nome: 'Cookies extras (6 un.)', preco: 18, maxQuantidade: 3 },
      ],
      adicionaisLimite: 3,
      gruposEscolha: [
        {
          id: 'grupo-kit-cafe-bolo',
          titulo: 'Sabor do bolo caseiro',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'cafe-chocolate', nome: 'Chocolate com cobertura', precoExtra: 0 },
            { id: 'cafe-cenoura', nome: 'Cenoura com cobertura de chocolate', precoExtra: 0 },
            { id: 'cafe-laranja', nome: 'Laranja com calda', precoExtra: 0 },
            { id: 'cafe-fuba', nome: 'Fubá com goiabada', precoExtra: 0 },
          ],
        },
        {
          id: 'grupo-kit-cafe-bebida',
          titulo: 'Bebida para acompanhar',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'cafe-coado', nome: 'Café coado (garrafa térmica 1 litro)', precoExtra: 0 },
            { id: 'cafe-suco', nome: 'Suco natural de laranja (1 litro)', precoExtra: 8 },
            { id: 'cafe-sem-bebida', nome: 'Sem bebida', precoExtra: 0 },
          ],
        },
      ],
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: false, abre: '', fecha: '' },
    { dia: 'Terça-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '09:00', fecha: '18:00' },
    { dia: 'Sábado', aberto: true, abre: '09:00', fecha: '16:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Quero fazer uma encomenda de bolo/doces.',
  endereco: 'Rua das Flores, 123 — Centro, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Rua+das+Flores,+123,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/doceamor.confeitaria.demo',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
  },
};

export function ConfeitariaTemplate({
  siteId,
  config,
  modoPreview = false,
}: SiteTemplateProps) {
  const { itens, setItens, quantidadeTotal } = usarCarrinhoRestaurante(siteId);
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.cardapio !== false ? [{ href: '#cardapio', label: 'Encomendas' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === CONFEITARIA_DEFAULT_CONFIG.nomeNegocio
      ? 'Bolo de festa feito com carinho!'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="confeitaria"
      className="vw-site-root vw-site-modelo-confeitaria"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="confeitaria"
        navLinks={navLinks}
        ctaLabel="Fazer Encomenda"
        ctaHref="#cardapio"
        cartCount={config.secoes?.cardapio !== false ? quantidadeTotal : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="confeitaria"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel="Ver Encomendas e Pedir"
          ctaPrimarioHref="#cardapio"
          ctaSecundarioLabel="Horários e Local"
          ctaSecundarioHref="#contato"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="confeitaria"
          sectionId="destaques-encomendas"
          titulo="Os Queridinhos das Festas"
          subtitulo="Os mais encomendados, feitos sob medida para a sua comemoração."
          apenasDestaques={true}
          acaoHref="#cardapio"
          acaoLabel="Encomendar"
        />

        <SiteCardapioCarrinho
          siteId={siteId}
          config={config}
          itensCarrinho={itens}
          onAlterarCarrinho={setItens}
          titulo="Encomendas"
          subtitulo="Bolos e doces feitos sob encomenda para a sua festa. Monte seu pedido."
          placeholderBusca="Buscar bolo ou doce..."
          pedirDataEntrega
          rotuloDataEntrega="Data da festa/entrega"
          placeholderObservacaoItem="Frase escrita no bolo, tema da festa..."
          placeholderObservacaoPedido="Referência do endereço, troco, detalhes da festa..."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Saindo do Nosso Forno"
          subtitulo="Bolos e doces de encomendas recentes, do jeitinho que chegam na festa."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Nossa Confeitaria"
          tituloContato="Encomende pelo WhatsApp"
          subtituloContato="Monte sua encomenda no catálogo ou chame direto no WhatsApp — encomendas com 2 dias de antecedência."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function ConfeitariaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbConfBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FBF4EE" />
          <stop offset="55%" stopColor="#F7E9E2" />
          <stop offset="100%" stopColor="#F1DCD4" />
        </linearGradient>
        <linearGradient id="thumbConfRosa" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#C97A8C" />
          <stop offset="55%" stopColor="#B65C70" />
          <stop offset="100%" stopColor="#9C4759" />
        </linearGradient>
        <radialGradient id="thumbConfGlow" cx="0.78" cy="0.3" r="0.55">
          <stop offset="0%" stopColor="#B65C70" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#B65C70" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbConfBg)" />
      <rect width="320" height="180" fill="url(#thumbConfGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#B65C70" strokeOpacity="0.4" />

      {/* topo / marca: cupcake simples */}
      <g transform="translate(16, 12)" fill="none" stroke="#9C4759" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M6 16 C2 12 5 6 10 7 C10 3 14 1 15 4 C16 1 20 3 20 7 C25 6 28 12 24 16 Z" />
        <path d="M6 19 H24 L21.5 29 H8.5 Z" />
        <circle cx="15" cy="2.5" r="1.6" fill="#B65C70" stroke="none" />
      </g>
      <rect x="52" y="20" width="70" height="7" rx="3.5" fill="#46302A" opacity="0.92" />
      <rect x="52" y="31" width="46" height="4" rx="2" fill="#8A6A5E" opacity="0.75" />
      <rect x="230" y="18" width="66" height="16" rx="8" fill="url(#thumbConfRosa)" />
      <rect x="244" y="24" width="38" height="4" rx="2" fill="#FBF4EE" opacity="0.92" />

      {/* título */}
      <rect x="22" y="58" width="146" height="13" rx="4" fill="#46302A" />
      <rect x="22" y="77" width="96" height="13" rx="4" fill="url(#thumbConfRosa)" />
      <rect x="22" y="99" width="138" height="5" rx="2.5" fill="#8A6A5E" opacity="0.75" />
      <rect x="22" y="109" width="110" height="5" rx="2.5" fill="#8A6A5E" opacity="0.55" />
      <rect x="22" y="124" width="92" height="20" rx="10" fill="url(#thumbConfRosa)" />
      <rect x="122" y="124" width="72" height="20" rx="10" fill="none" stroke="#B65C70" strokeOpacity="0.65" />

      {/* bolo de dois andares à direita */}
      <g transform="translate(212, 46)">
        <circle cx="42" cy="6" r="5" fill="#B65C70" />
        <path d="M42 11 C42 15 42 17 42 19" stroke="#7A8B5A" strokeWidth="2" fill="none" />
        <rect x="20" y="19" width="44" height="20" rx="4" fill="#FFF9F4" stroke="#D9BBAE" />
        <path d="M20 23 C26 28 30 21 36 26 C42 31 46 22 52 26 C57 29 61 27 64 23 L64 19 L20 19 Z" fill="url(#thumbConfRosa)" opacity="0.9" />
        <rect x="10" y="41" width="64" height="24" rx="4" fill="#FFF9F4" stroke="#D9BBAE" />
        <path d="M10 45 C17 51 22 43 29 48 C36 53 41 44 48 48 C55 52 60 46 65 49 C69 51 72 49 74 45 L74 41 L10 41 Z" fill="#6B4636" opacity="0.92" />
        <rect x="4" y="67" width="76" height="4" rx="2" fill="#C9A68F" />
        <path d="M36 71 H48 L52 80 H32 Z" fill="#C9A68F" />
      </g>

      {/* cartões de categoria */}
      <rect x="22" y="154" width="84" height="14" rx="7" fill="#FFF9F4" stroke="#B65C70" strokeOpacity="0.4" />
      <rect x="114" y="154" width="84" height="14" rx="7" fill="#FFF9F4" stroke="#B65C70" strokeOpacity="0.4" />
      <rect x="206" y="154" width="84" height="14" rx="7" fill="#FFF9F4" stroke="#B65C70" strokeOpacity="0.4" />
    </svg>
  );
}
