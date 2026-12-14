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
import './floricultura.css';

/**
 * Template Floricultura — tema claro suave, verde-folha + rosa queimado
 * contido. Catálogo de buquês, arranjos, cestas e plantas reaproveitando o
 * motor de cardápio/carrinho do restaurante: montagem do presente (tamanho
 * obrigatório, cor/paleta, adicionais como cartão, chocolate, pelúcia e
 * balão), entrega/retirada e pedido organizado no WhatsApp. O prazo vai em
 * `tempoEstimado` ("mesmo dia"), que o motor exibe como chip no topo e como
 * "Entrega estimada" no carrinho. Como o motor não tem campo de data nem de
 * cartão, os textos orientam escrever a mensagem do cartão, a data/horário
 * da entrega e o nome de quem recebe na observação do pedido.
 * Fotos de demonstração servidas do próprio app em
 * /assets/templates/floricultura/, sem imagem externa. Números e depoimentos
 * nascem desligados/vazios de propósito. Sem agenda.
 */

/** Tamanho do buquê: o P já está incluso no preço base. */
const GRUPO_TAMANHO_BUQUE: SiteGrupoEscolha = {
  id: 'grupo-tamanho-buque',
  titulo: 'Escolha o tamanho do buquê',
  obrigatorio: true,
  minEscolhas: 1,
  maxEscolhas: 1,
  opcoes: [
    { id: 'buque-p', nome: 'P — 12 hastes (incluso)', precoExtra: 0 },
    { id: 'buque-m', nome: 'M — 18 hastes', precoExtra: 40 },
    { id: 'buque-g', nome: 'G — 24 hastes', precoExtra: 80 },
  ],
};

const GRUPO_TAMANHO_ARRANJO: SiteGrupoEscolha = {
  id: 'grupo-tamanho-arranjo',
  titulo: 'Escolha o tamanho do arranjo',
  obrigatorio: true,
  minEscolhas: 1,
  maxEscolhas: 1,
  opcoes: [
    { id: 'arranjo-p', nome: 'P — mesa de centro (incluso)', precoExtra: 0 },
    { id: 'arranjo-m', nome: 'M — mesa de jantar', precoExtra: 50 },
    { id: 'arranjo-g', nome: 'G — entrada/recepção', precoExtra: 100 },
  ],
};

const GRUPO_PALETA: SiteGrupoEscolha = {
  id: 'grupo-paleta-cores',
  titulo: 'Escolha a paleta de cores',
  obrigatorio: true,
  minEscolhas: 1,
  maxEscolhas: 1,
  opcoes: [
    { id: 'paleta-tons-rosa', nome: 'Tons de rosa e champanhe', precoExtra: 0 },
    { id: 'paleta-vermelho', nome: 'Vermelho clássico', precoExtra: 0 },
    { id: 'paleta-branco-verde', nome: 'Branco e verde (clean)', precoExtra: 0 },
    { id: 'paleta-colorido', nome: 'Colorido alegre', precoExtra: 0 },
  ],
};

/** Complementos clássicos para acompanhar as flores. */
const ADICIONAIS_PRESENTE: SiteAdicionalItem[] = [
  { id: 'adic-cartao', nome: 'Cartão personalizado escrito à mão', preco: 8, maxQuantidade: 1 },
  { id: 'adic-chocolate', nome: 'Caixa de chocolates finos (150 g)', preco: 25, maxQuantidade: 3 },
  { id: 'adic-pelucia', nome: 'Pelúcia para acompanhar', preco: 45, maxQuantidade: 2 },
  { id: 'adic-balao', nome: 'Balão metalizado com mensagem', preco: 20, maxQuantidade: 3 },
  { id: 'adic-vaso-vidro', nome: 'Vaso de vidro para as flores', preco: 35, maxQuantidade: 1 },
];

export const FLORICULTURA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Flor de Lis Floricultura',
  slogan: 'Buquês, arranjos e presentes com entrega no mesmo dia',
  heroSelo: 'Entrega no mesmo dia na cidade',
  heroPalavraDestaque: 'emocionar',
  fraseDestaque:
    'Buquês montados na hora com flores frescas, arranjos para a casa e cestas para presentear. Escolha, monte do seu jeito e finalize no WhatsApp — a gente entrega com cartão de mensagem.',
  sobre:
    'A Flor de Lis é a floricultura do bairro: montamos cada buquê na hora do pedido, com as flores mais frescas que chegaram da feira da semana. Atendemos aniversários, pedidos de desculpa, agradecimentos e aquele "só porque sim", com entrega no mesmo dia na cidade e retirada na loja. Para o presente chegar perfeito, escreva na observação do pedido a mensagem do cartão, a data e o horário da entrega e o nome de quem vai receber.',
  corPrincipal: '#2F4531',
  corDestaque: '#9C5B54',
  tema: 'claro',
  logo: null,
  heroFoto: {
    url: '/assets/templates/floricultura/hero-buque.webp',
    alt: 'Pessoa segurando buquê de rosas claras e laranjas embrulhado em papel',
  },
  galeria: [
    {
      id: 'flor-g1',
      url: '/assets/templates/floricultura/buque-rosas-vermelhas.webp',
      alt: 'Buquê de rosas vermelhas, champanhe e brancas embrulhado em papel',
    },
    {
      id: 'flor-g2',
      url: '/assets/templates/floricultura/hero-buque.webp',
      alt: 'Pessoa segurando buquê de rosas claras e laranjas embrulhado em papel',
    },
    {
      id: 'flor-g3',
      url: '/assets/templates/floricultura/arranjo-vaso-vidro.webp',
      alt: 'Arranjo colorido de rosas e tulipas em vaso',
    },
    {
      id: 'flor-g4',
      url: '/assets/templates/floricultura/caixa-floral-chocolates.webp',
      alt: 'Caixa presenteável com flores em tons de rosa, champanhe e verde',
    },
    {
      id: 'flor-g5',
      url: '/assets/templates/floricultura/orquidea-vaso.webp',
      alt: 'Orquídeas brancas floridas em detalhe',
    },
    {
      id: 'flor-g6',
      url: '/assets/templates/floricultura/buque-peonias-rosas.webp',
      alt: 'Peônias e rosas cor-de-rosa em detalhe',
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
      id: 'flor-d1',
      ativo: true,
      titulo: 'Entrega no Mesmo Dia',
      subtitulo: 'Pediu de manhã, chega ainda hoje na cidade',
      icone: 'truck',
    },
    {
      id: 'flor-d2',
      ativo: true,
      titulo: 'Flores Frescas',
      subtitulo: 'Buquê montado na hora, com as flores da semana',
      icone: 'sparkles',
    },
    {
      id: 'flor-d3',
      ativo: true,
      titulo: 'Cartão de Mensagem',
      subtitulo: 'Escreva a mensagem na observação que a gente escreve à mão',
      icone: 'heart',
    },
    {
      id: 'flor-d4',
      ativo: true,
      titulo: 'Pedido pelo WhatsApp',
      subtitulo: 'Você monta aqui e confirma data e horário direto com a gente',
      icone: 'headphones',
    },
  ],
  numeros: [],
  depoimentos: [],
  restaurante: {
    taxaEntrega: 15,
    categorias: ['Buquês', 'Arranjos', 'Cestas e Presentes', 'Plantas e Vasos'],
    formasPagamento: ['Pix', 'Cartão na entrega', 'Dinheiro'],
    // Prazo de entrega: o motor exibe "Entrega estimada: mesmo dia".
    tempoEstimado: 'mesmo dia',
    permitirReservaMesa: false,
    pedidoMinimo: 50,
  },
  servicos: [
    {
      id: 'buque-rosas',
      nome: 'Buquê de Rosas',
      descricao:
        'A partir de R$ 129 (12 hastes). O clássico que nunca erra, embrulhado em papel e fita de cetim. Escolha tamanho e cor; a mensagem do cartão e a data da entrega vão na observação.',
      preco: 129,
      preco_a_partir: true,
      duracao_min: 30,
      categoria: 'Buquês',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/floricultura/buque-rosas-vermelhas.webp',
      fotoAlt: 'Buquê de rosas vermelhas, champanhe e brancas embrulhado em papel',
      adicionais: ADICIONAIS_PRESENTE,
      adicionaisLimite: 6,
      gruposEscolha: [
        GRUPO_TAMANHO_BUQUE,
        {
          id: 'grupo-cor-rosas',
          titulo: 'Escolha a cor das rosas',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'rosas-vermelhas', nome: 'Vermelhas', precoExtra: 0 },
            { id: 'rosas-cor-de-rosa', nome: 'Cor-de-rosa', precoExtra: 0 },
            { id: 'rosas-brancas', nome: 'Brancas', precoExtra: 0 },
            { id: 'rosas-champanhe', nome: 'Champanhe', precoExtra: 10 },
            { id: 'rosas-mistas', nome: 'Mistas (vermelha, champanhe e branca)', precoExtra: 0 },
          ],
        },
      ],
    },
    {
      id: 'buque-misto-campo',
      nome: 'Buquê Misto do Campo',
      descricao:
        'A partir de R$ 99 (12 hastes). Flores da estação em tons suaves com folhagem verde, no estilo jardim. Cada buquê sai um pouquinho diferente, do jeito que a natureza manda.',
      preco: 99,
      preco_a_partir: true,
      duracao_min: 30,
      categoria: 'Buquês',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/floricultura/buque-misto-campo.webp',
      fotoAlt: 'Buquê misto de flores em tons de rosa, champanhe e verde',
      adicionais: ADICIONAIS_PRESENTE,
      adicionaisLimite: 6,
      gruposEscolha: [GRUPO_TAMANHO_BUQUE, GRUPO_PALETA],
    },
    {
      id: 'buque-girassois',
      nome: 'Buquê de Girassóis',
      descricao:
        'A partir de R$ 89. Girassóis grandes e alegres com folhagem, para aniversário, formatura e para levantar o astral de quem você gosta.',
      preco: 89,
      preco_a_partir: true,
      duracao_min: 30,
      categoria: 'Buquês',
      esgotado: false,
      foto: '/assets/templates/floricultura/buque-girassois.webp',
      fotoAlt: 'Girassol amarelo florido em detalhe',
      adicionais: ADICIONAIS_PRESENTE,
      adicionaisLimite: 6,
      gruposEscolha: [
        {
          id: 'grupo-tamanho-girassol',
          titulo: 'Escolha o tamanho do buquê',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'girassol-p', nome: 'P — 5 girassóis (incluso)', precoExtra: 0 },
            { id: 'girassol-m', nome: 'M — 8 girassóis', precoExtra: 35 },
            { id: 'girassol-g', nome: 'G — 12 girassóis', precoExtra: 70 },
          ],
        },
      ],
    },
    {
      id: 'buque-peonias-rosas',
      nome: 'Buquê de Peônias e Rosas',
      descricao:
        'A partir de R$ 169. Peônias cor-de-rosa com rosas em tons suaves — o buquê mais delicado da loja, sujeito à disponibilidade da estação.',
      preco: 169,
      preco_a_partir: true,
      duracao_min: 40,
      categoria: 'Buquês',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/floricultura/buque-peonias-rosas.webp',
      fotoAlt: 'Peônias e rosas cor-de-rosa em detalhe',
      adicionais: ADICIONAIS_PRESENTE,
      adicionaisLimite: 6,
      gruposEscolha: [GRUPO_TAMANHO_BUQUE],
    },
    {
      id: 'arranjo-vaso-vidro',
      nome: 'Arranjo em Vaso de Vidro',
      descricao:
        'A partir de R$ 119. Flores da estação já arrumadas no vaso de vidro, prontas para a mesa de centro ou para presentear sem precisar de vaso em casa.',
      preco: 119,
      preco_a_partir: true,
      duracao_min: 40,
      categoria: 'Arranjos',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/floricultura/arranjo-vaso-vidro.webp',
      fotoAlt: 'Arranjo colorido de rosas e tulipas em vaso',
      adicionais: [
        { id: 'adic-cartao-arranjo', nome: 'Cartão personalizado escrito à mão', preco: 8, maxQuantidade: 1 },
        { id: 'adic-chocolate-arranjo', nome: 'Caixa de chocolates finos (150 g)', preco: 25, maxQuantidade: 3 },
        { id: 'adic-balao-arranjo', nome: 'Balão metalizado com mensagem', preco: 20, maxQuantidade: 3 },
      ],
      adicionaisLimite: 5,
      gruposEscolha: [GRUPO_TAMANHO_ARRANJO, GRUPO_PALETA],
    },
    {
      id: 'arranjo-anturios-rosas',
      nome: 'Arranjo de Antúrios e Rosas',
      descricao:
        'Antúrios e rosas em tons quentes, arranjo marcante para recepção, escritório ou para presentear quem gosta de presença.',
      preco: 149,
      duracao_min: 40,
      categoria: 'Arranjos',
      esgotado: false,
      foto: '/assets/templates/floricultura/arranjo-anturios.webp',
      fotoAlt: 'Arranjo de antúrios e rosas em tons de rosa e vermelho',
      adicionais: [
        { id: 'adic-cartao-anturio', nome: 'Cartão personalizado escrito à mão', preco: 8, maxQuantidade: 1 },
        { id: 'adic-chocolate-anturio', nome: 'Caixa de chocolates finos (150 g)', preco: 25, maxQuantidade: 3 },
      ],
      adicionaisLimite: 4,
    },
    {
      id: 'centro-de-mesa-eventos',
      nome: 'Centro de Mesa para Eventos',
      descricao:
        'A partir de R$ 99 por mesa. Arranjos baixos que não atrapalham a conversa, nas cores da sua festa. Conte na observação a data do evento e quantas mesas são.',
      preco: 99,
      preco_a_partir: true,
      duracao_min: 60,
      categoria: 'Arranjos',
      esgotado: false,
      foto: '/assets/templates/floricultura/centro-de-mesa.webp',
      fotoAlt: 'Mesa de festa posta com arranjos de flores e castiçais',
      adicionais: [
        { id: 'adic-velas', nome: 'Velas decorativas por mesa (par)', preco: 15, maxQuantidade: 10 },
        { id: 'adic-petalas', nome: 'Pétalas espalhadas na mesa', preco: 12, maxQuantidade: 10 },
      ],
      adicionaisLimite: 20,
      gruposEscolha: [
        {
          id: 'grupo-estilo-evento',
          titulo: 'Escolha o estilo do arranjo',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'estilo-rustico', nome: 'Rústico (madeira e flores do campo)', precoExtra: 0 },
            { id: 'estilo-classico', nome: 'Clássico (rosas e folhagem)', precoExtra: 0 },
            { id: 'estilo-clean', nome: 'Clean (branco e verde)', precoExtra: 0 },
          ],
        },
      ],
    },
    {
      id: 'caixa-floral-chocolates',
      nome: 'Caixa Presente com Flores e Chocolates',
      descricao:
        'Caixa presenteável com flores frescas de um lado e chocolates do outro, fechada com laço. Escolha o tamanho e o chocolate; a mensagem do cartão vai na observação.',
      preco: 139,
      duracao_min: 40,
      categoria: 'Cestas e Presentes',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/floricultura/caixa-floral-chocolates.webp',
      fotoAlt: 'Caixa presenteável com flores em tons de rosa, champanhe e verde',
      adicionais: [
        { id: 'adic-cartao-caixa', nome: 'Cartão personalizado escrito à mão', preco: 8, maxQuantidade: 1 },
        { id: 'adic-pelucia-caixa', nome: 'Pelúcia para acompanhar', preco: 45, maxQuantidade: 1 },
        { id: 'adic-balao-caixa', nome: 'Balão metalizado com mensagem', preco: 20, maxQuantidade: 2 },
      ],
      adicionaisLimite: 4,
      gruposEscolha: [
        {
          id: 'grupo-tamanho-caixa',
          titulo: 'Escolha o tamanho da caixa',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'caixa-p', nome: 'P — flores + 8 bombons (incluso)', precoExtra: 0 },
            { id: 'caixa-m', nome: 'M — flores + 16 bombons', precoExtra: 45 },
            { id: 'caixa-g', nome: 'G — flores + 24 bombons e pelúcia pequena', precoExtra: 90 },
          ],
        },
        {
          id: 'grupo-chocolate-caixa',
          titulo: 'Escolha o chocolate',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'choc-ao-leite', nome: 'Ao leite', precoExtra: 0 },
            { id: 'choc-meio-amargo', nome: 'Meio amargo', precoExtra: 0 },
            { id: 'choc-misto', nome: 'Misto (ao leite e meio amargo)', precoExtra: 0 },
          ],
        },
        GRUPO_PALETA,
      ],
    },
    {
      id: 'box-floral',
      nome: 'Box Floral',
      descricao:
        'A partir de R$ 159. Flores arrumadas em caixa redonda elegante, sem precisar de vaso — é só colocar na mesa. Ótimo para aniversário e agradecimento.',
      preco: 159,
      preco_a_partir: true,
      duracao_min: 40,
      categoria: 'Cestas e Presentes',
      esgotado: false,
      foto: '/assets/templates/floricultura/box-floral.webp',
      fotoAlt: 'Box redondo com flores em tons de laranja, rosa e verde sendo segurado',
      adicionais: [
        { id: 'adic-cartao-box', nome: 'Cartão personalizado escrito à mão', preco: 8, maxQuantidade: 1 },
        { id: 'adic-chocolate-box', nome: 'Caixa de chocolates finos (150 g)', preco: 25, maxQuantidade: 2 },
        { id: 'adic-balao-box', nome: 'Balão metalizado com mensagem', preco: 20, maxQuantidade: 2 },
      ],
      adicionaisLimite: 5,
      gruposEscolha: [
        {
          id: 'grupo-tamanho-box',
          titulo: 'Escolha o tamanho do box',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'box-p', nome: 'P (incluso)', precoExtra: 0 },
            { id: 'box-m', nome: 'M', precoExtra: 60 },
            { id: 'box-g', nome: 'G', precoExtra: 120 },
          ],
        },
        GRUPO_PALETA,
      ],
    },
    {
      id: 'kit-romantico',
      nome: 'Kit Romântico: Buquê + Chocolates',
      descricao:
        'Buquê de rosas em tons suaves com caixa de chocolates e cartão, para aniversário de namoro, pedido de desculpa ou só para surpreender. Escreva a mensagem do cartão e o nome de quem recebe na observação.',
      preco: 199,
      precoPromocional: 179,
      duracao_min: 40,
      categoria: 'Cestas e Presentes',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/floricultura/kit-romantico.webp',
      fotoAlt: 'Buquê de rosas em tons de rosa e champanhe em detalhe',
      adicionais: [
        { id: 'adic-pelucia-kit', nome: 'Pelúcia para acompanhar', preco: 45, maxQuantidade: 1 },
        { id: 'adic-balao-kit', nome: 'Balão metalizado com mensagem', preco: 20, maxQuantidade: 2 },
        { id: 'adic-petalas-kit', nome: 'Pétalas de rosa para espalhar', preco: 15, maxQuantidade: 2 },
      ],
      adicionaisLimite: 5,
      gruposEscolha: [
        {
          id: 'grupo-bebida-kit',
          titulo: 'Escolha a bebida do kit',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'bebida-suco', nome: 'Suco de uva integral (incluso)', precoExtra: 0 },
            { id: 'bebida-espumante-sem-alcool', nome: 'Espumante sem álcool', precoExtra: 35 },
            { id: 'bebida-vinho', nome: 'Vinho tinto suave', precoExtra: 59 },
            { id: 'bebida-sem', nome: 'Sem bebida', precoExtra: 0 },
          ],
        },
        {
          id: 'grupo-cor-kit',
          titulo: 'Escolha a cor das rosas',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'kit-tons-rosa', nome: 'Tons de rosa e champanhe', precoExtra: 0 },
            { id: 'kit-vermelhas', nome: 'Vermelhas clássicas', precoExtra: 0 },
          ],
        },
      ],
    },
    {
      id: 'orquidea-vaso',
      nome: 'Orquídea no Vaso',
      descricao:
        'Orquídea phalaenopsis florida em vaso, com haste cheia de botões para durar semanas. Vai com cartão de cuidados. Escolha a cor na montagem.',
      preco: 119,
      duracao_min: 20,
      categoria: 'Plantas e Vasos',
      destaque: true,
      esgotado: false,
      foto: '/assets/templates/floricultura/orquidea-vaso.webp',
      fotoAlt: 'Orquídeas brancas floridas em detalhe',
      adicionais: [
        { id: 'adic-cachepo-ceramica', nome: 'Cachepô de cerâmica', preco: 30, maxQuantidade: 1 },
        { id: 'adic-cartao-orquidea', nome: 'Cartão personalizado escrito à mão', preco: 8, maxQuantidade: 1 },
        { id: 'adic-chocolate-orquidea', nome: 'Caixa de chocolates finos (150 g)', preco: 25, maxQuantidade: 2 },
      ],
      adicionaisLimite: 4,
      gruposEscolha: [
        {
          id: 'grupo-cor-orquidea',
          titulo: 'Escolha a cor da orquídea',
          obrigatorio: true,
          minEscolhas: 1,
          maxEscolhas: 1,
          opcoes: [
            { id: 'orquidea-branca', nome: 'Branca', precoExtra: 0 },
            { id: 'orquidea-lilas', nome: 'Lilás', precoExtra: 0 },
            { id: 'orquidea-rosa', nome: 'Rosa', precoExtra: 0 },
          ],
        },
      ],
    },
    {
      id: 'trio-cactos-suculentas',
      nome: 'Trio de Cactos e Suculentas',
      descricao:
        'Três vasinhos de barro com cactos e suculentas, para mesa de trabalho, janela da cozinha ou lembrancinha. Quase não dão trabalho: um pouquinho de água por semana.',
      preco: 59,
      duracao_min: 15,
      categoria: 'Plantas e Vasos',
      esgotado: false,
      foto: '/assets/templates/floricultura/trio-cactos-suculentas.webp',
      fotoAlt: 'Três cactos em vasinhos de barro enfileirados',
      adicionais: [
        { id: 'adic-cartao-cactos', nome: 'Cartão personalizado escrito à mão', preco: 8, maxQuantidade: 1 },
        { id: 'adic-caixa-presente-cactos', nome: 'Caixa presenteável com laço', preco: 12, maxQuantidade: 1 },
      ],
      adicionaisLimite: 2,
    },
    {
      id: 'kit-temperos-vaso',
      nome: 'Kit de Temperos no Vaso',
      descricao:
        'Vasinhos de barro com temperos vivos para a cozinha — manjericão, alecrim e hortelã conforme a estação. Presente útil e cheiroso.',
      preco: 69,
      duracao_min: 15,
      categoria: 'Plantas e Vasos',
      esgotado: false,
      foto: '/assets/templates/floricultura/kit-temperos-vaso.webp',
      fotoAlt: 'Vasinhos de barro com plantas verdes sobre mesa de madeira',
      adicionais: [
        { id: 'adic-cartao-temperos', nome: 'Cartão personalizado escrito à mão', preco: 8, maxQuantidade: 1 },
        { id: 'adic-caixa-presente-temperos', nome: 'Caixa presenteável com laço', preco: 12, maxQuantidade: 1 },
      ],
      adicionaisLimite: 2,
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Terça-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '08:00', fecha: '18:00' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '14:00' },
    { dia: 'Domingo', aberto: true, abre: '08:00', fecha: '12:00' },
  ],
  whatsapp: '5531999999999',
  mensagemWhatsapp: 'Olá! Quero pedir flores para entrega.',
  endereco: 'Rua das Hortênsias, 456 — Centro, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Rua+das+Hort%C3%AAnsias,+456,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/flordelis.floricultura.demo',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
  },
};

export function FloriculturaTemplate({
  siteId,
  config,
  modoPreview = false,
}: SiteTemplateProps) {
  const { itens, setItens, quantidadeTotal } = usarCarrinhoRestaurante(siteId);
  const temGaleria = (config.galeria?.length ?? 0) > 0 && config.secoes?.galeria !== false;
  const temDepo = (config.depoimentos?.length ?? 0) > 0 && config.secoes?.depoimentos === true;

  const navLinks = [
    { href: '#topo', label: 'Início' },
    ...(config.secoes?.cardapio !== false ? [{ href: '#cardapio', label: 'Catálogo' }] : []),
    ...(config.secoes?.sobre !== false ? [{ href: '#sobre', label: 'Sobre' }] : []),
    ...(temGaleria ? [{ href: '#galeria', label: 'Galeria' }] : []),
    ...(temDepo ? [{ href: '#avaliacoes', label: 'Avaliações' }] : []),
    ...(config.secoes?.contato !== false ? [{ href: '#contato', label: 'Contato' }] : []),
  ];

  const tituloHero =
    config.nomeNegocio === FLORICULTURA_DEFAULT_CONFIG.nomeNegocio
      ? 'Flores frescas para emocionar'
      : config.nomeNegocio;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      data-site-modelo="floricultura"
      className="vw-site-root vw-site-modelo-floricultura"
      style={construirVariaveisSite(config)}
    >
      <SiteHeader
        config={config}
        modelo="floricultura"
        navLinks={navLinks}
        ctaLabel="Pedir Flores"
        ctaHref="#cardapio"
        cartCount={config.secoes?.cardapio !== false ? quantidadeTotal : undefined}
      />

      <main id="topo">
        <SiteHero
          config={config}
          modelo="floricultura"
          tituloPrincipal={tituloHero}
          ctaPrimarioLabel="Ver Catálogo e Pedir"
          ctaPrimarioHref="#cardapio"
          ctaSecundarioLabel="Horários e Local"
          ctaSecundarioHref="#contato"
          modoPreview={modoPreview}
        />

        <SiteDestaques config={config} />

        <SiteServicosGrid
          config={config}
          modelo="floricultura"
          sectionId="destaques-flores"
          titulo="Os Mais Pedidos"
          subtitulo="Os buquês e presentes que mais saem da loja, montados na hora para você."
          apenasDestaques={true}
          acaoHref="#cardapio"
          acaoLabel="Pedir"
        />

        <SiteCardapioCarrinho
          siteId={siteId}
          config={config}
          itensCarrinho={itens}
          onAlterarCarrinho={setItens}
          titulo="Catálogo"
          subtitulo="Buquês, arranjos e presentes montados na hora. Monte seu pedido."
          placeholderBusca="Buscar buquê ou arranjo..."
          pedirDataEntrega
          rotuloDataEntrega="Data e horário da entrega"
          placeholderObservacaoItem="Mensagem do cartão e nome de quem vai receber..."
          placeholderObservacaoPedido="Nome de quem recebe, referência do endereço..."
        />

        <SiteGaleriaCarousel
          config={config}
          titulo="Flores que Saíram da Loja"
          subtitulo="Buquês e arranjos recentes, do jeitinho que chegam para quem recebe."
        />

        <SiteNumeros config={config} />
        <SiteDepoimentos config={config} />

        <SiteSobreHorariosContatoRodape
          config={config}
          tituloSobre="Nossa Floricultura"
          tituloContato="Peça pelo WhatsApp"
          subtituloContato="Monte seu pedido no catálogo e escreva na observação a mensagem do cartão, a data e o horário da entrega e o nome de quem vai receber."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function FloriculturaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbFlorBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F7F8F2" />
          <stop offset="55%" stopColor="#EEF2E6" />
          <stop offset="100%" stopColor="#E4EBD8" />
        </linearGradient>
        <linearGradient id="thumbFlorRosa" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#B87A70" />
          <stop offset="55%" stopColor="#9C5B54" />
          <stop offset="100%" stopColor="#7E463F" />
        </linearGradient>
        <radialGradient id="thumbFlorGlow" cx="0.78" cy="0.3" r="0.55">
          <stop offset="0%" stopColor="#9C5B54" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#9C5B54" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill="url(#thumbFlorBg)" />
      <rect width="320" height="180" fill="url(#thumbFlorGlow)" />
      <rect x="6" y="6" width="308" height="168" rx="10" fill="none" stroke="#2F4531" strokeOpacity="0.35" />

      {/* topo / marca: flor simples */}
      <g transform="translate(16, 12)">
        <circle cx="15" cy="6" r="5" fill="#B87A70" />
        <circle cx="7" cy="12" r="5" fill="#C99A8F" />
        <circle cx="23" cy="12" r="5" fill="#C99A8F" />
        <circle cx="10" cy="19" r="5" fill="#B87A70" />
        <circle cx="20" cy="19" r="5" fill="#B87A70" />
        <circle cx="15" cy="13" r="4" fill="#E8C87A" />
      </g>
      <rect x="52" y="20" width="70" height="7" rx="3.5" fill="#2F4531" opacity="0.92" />
      <rect x="52" y="31" width="46" height="4" rx="2" fill="#6E7F6A" opacity="0.8" />
      <rect x="230" y="18" width="66" height="16" rx="8" fill="url(#thumbFlorRosa)" />
      <rect x="244" y="24" width="38" height="4" rx="2" fill="#F7F8F2" opacity="0.92" />

      {/* título */}
      <rect x="22" y="58" width="146" height="13" rx="4" fill="#2F4531" />
      <rect x="22" y="77" width="96" height="13" rx="4" fill="url(#thumbFlorRosa)" />
      <rect x="22" y="99" width="138" height="5" rx="2.5" fill="#6E7F6A" opacity="0.8" />
      <rect x="22" y="109" width="110" height="5" rx="2.5" fill="#6E7F6A" opacity="0.55" />
      <rect x="22" y="124" width="92" height="20" rx="10" fill="url(#thumbFlorRosa)" />
      <rect x="122" y="124" width="72" height="20" rx="10" fill="none" stroke="#2F4531" strokeOpacity="0.5" />

      {/* buquê à direita: três flores, caules e papel */}
      <g transform="translate(212, 44)">
        <path d="M42 46 L30 78 M42 46 L42 80 M42 46 L54 78" stroke="#4A6B4F" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M34 62 C24 58 18 62 16 70 C24 72 31 70 34 62 Z" fill="#5F8263" />
        <path d="M50 62 C60 58 66 62 68 70 C60 72 53 70 50 62 Z" fill="#4A6B4F" />
        <circle cx="26" cy="30" r="11" fill="#C99A8F" />
        <circle cx="58" cy="30" r="11" fill="#B87A70" />
        <circle cx="42" cy="16" r="13" fill="url(#thumbFlorRosa)" />
        <circle cx="42" cy="16" r="5" fill="#E8C87A" />
        <circle cx="26" cy="30" r="4" fill="#E8C87A" />
        <circle cx="58" cy="30" r="4" fill="#E8C87A" />
        <path d="M22 74 L62 74 L52 100 L32 100 Z" fill="#EFE6D8" stroke="#D8C6AC" strokeLinejoin="round" />
        <path d="M22 74 L42 88 L62 74" fill="none" stroke="#D8C6AC" strokeLinejoin="round" />
      </g>

      {/* cartões de categoria */}
      <rect x="22" y="154" width="84" height="14" rx="7" fill="#FDFEFA" stroke="#2F4531" strokeOpacity="0.3" />
      <rect x="114" y="154" width="84" height="14" rx="7" fill="#FDFEFA" stroke="#2F4531" strokeOpacity="0.3" />
      <rect x="206" y="154" width="84" height="14" rx="7" fill="#FDFEFA" stroke="#2F4531" strokeOpacity="0.3" />
    </svg>
  );
}
