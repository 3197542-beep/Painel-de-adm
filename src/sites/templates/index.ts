import type React from 'react';
import type { z } from 'zod';
import { SiteConfigSchema, clonarConfig } from '../schema';
import type { SiteConfig, TemplateId } from '../types';
import { ACADEMIA_DEFAULT_CONFIG, AcademiaTemplate, AcademiaThumbnail } from './academia';
import { BARBEARIA_DEFAULT_CONFIG, BarbeariaTemplate, BarbeariaThumbnail } from './barbearia';
import { CLINICA_DEFAULT_CONFIG, ClinicaTemplate, ClinicaThumbnail } from './clinica';
import { IMOBILIARIA_DEFAULT_CONFIG, ImobiliariaTemplate, ImobiliariaThumbnail } from './imobiliaria';
import { LOJA_DEFAULT_CONFIG, LojaVirtualTemplate, LojaVirtualThumbnail } from './lojaVirtual';
import { RESTAURANTE_DEFAULT_CONFIG, RestauranteTemplate, RestauranteThumbnail } from './restaurante';
import { SALAO_DEFAULT_CONFIG, SalaoTemplate, SalaoThumbnail } from './salao';
import { PETSHOP_DEFAULT_CONFIG, PetshopTemplate, PetshopThumbnail } from './petshop';
import { OFICINA_DEFAULT_CONFIG, OficinaTemplate, OficinaThumbnail } from './oficina';
import { CONFEITARIA_DEFAULT_CONFIG, ConfeitariaTemplate, ConfeitariaThumbnail } from './confeitaria';
import { FLORICULTURA_DEFAULT_CONFIG, FloriculturaTemplate, FloriculturaThumbnail } from './floricultura';
import { ESTETICA_AUTOMOTIVA_DEFAULT_CONFIG, EsteticaAutomotivaTemplate, EsteticaAutomotivaThumbnail } from './esteticaAutomotiva';
import { SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG, ServicosResidenciaisTemplate, ServicosResidenciaisThumbnail } from './servicosResidenciais';
import { LIMPEZA_DEFAULT_CONFIG, LimpezaTemplate, LimpezaThumbnail } from './limpeza';
import { FOTOGRAFO_DEFAULT_CONFIG, FotografoTemplate, FotografoThumbnail } from './fotografo';
import type { SiteTemplateProps } from './shared';

export interface TemplateRegistro {
  id: TemplateId;
  version: number;
  nome: string;
  categoria:
    | 'Beleza e Cuidados'
    | 'Esporte e Saúde'
    | 'Saúde'
    | 'Comércio'
    | 'Gastronomia'
    | 'Imóveis'
    | 'Pets'
    | 'Automotivo'
    | 'Serviços';
  descricao: string;
  labelItens: string;
  palavrasChave: string[];
  schema: z.ZodType<SiteConfig>;
  defaultConfig: SiteConfig;
  Component: React.ComponentType<SiteTemplateProps>;
  Thumbnail: React.ComponentType;
}

export const TEMPLATES_LISTA: TemplateRegistro[] = [
  {
    id: 'barbearia',
    version: 3,
    nome: 'Barbearia',
    categoria: 'Beleza e Cuidados',
    descricao:
      'Simples e elegante em preto e dourado discreto: foto de capa, serviços com fotos e preços, equipe de barbeiros, galeria e agendamento online sem espera.',
    labelItens: 'Serviços e preços',
    palavrasChave: ['barbearia', 'barba', 'corte', 'cabelo', 'barbeiro'],
    schema: SiteConfigSchema,
    defaultConfig: BARBEARIA_DEFAULT_CONFIG,
    Component: BarbeariaTemplate,
    Thumbnail: BarbeariaThumbnail,
  },
  {
    id: 'salao',
    version: 2,
    nome: 'Salão de Beleza',
    categoria: 'Beleza e Cuidados',
    descricao:
      'Claro e delicado em rosé suave: foto de capa, unhas, cílios e cabelo com fotos e preços, equipe de especialistas, galeria e agendamento online.',
    labelItens: 'Serviços e preços',
    palavrasChave: [
      'salão de beleza',
      'salao de beleza',
      'salão',
      'salao',
      'manicure',
      'pedicure',
      'unha',
      'unhas',
      'maquiagem',
      'sobrancelha',
      'sobrancelhas',
      'beleza',
      'escova',
      'studio de beleza',
    ],
    schema: SiteConfigSchema,
    defaultConfig: SALAO_DEFAULT_CONFIG,
    Component: SalaoTemplate,
    Thumbnail: SalaoThumbnail,
  },
  {
    id: 'restaurante',
    version: 5,
    nome: 'Restaurante e Lanchonete',
    categoria: 'Gastronomia',
    descricao:
      'Escuro neutro com laranja contido: cardápio estilo delivery com busca, combos em promoção, escolhas obrigatórias, adicionais com contador, carrinho e pedido montado no WhatsApp para entrega ou retirada.',
    labelItens: 'Itens do cardápio',
    palavrasChave: [
      'restaurante',
      'bistrô',
      'bistro',
      'cardápio',
      'cardapio',
      'pizza',
      'pizzaria',
      'lanchonete',
      'hamburgueria',
      'café',
      'cafe',
      'comida',
      'grill',
      'churrascaria',
    ],
    schema: SiteConfigSchema,
    defaultConfig: RESTAURANTE_DEFAULT_CONFIG,
    Component: RestauranteTemplate,
    Thumbnail: RestauranteThumbnail,
  },
  {
    id: 'clinica',
    version: 2,
    nome: 'Clínica Odontológica',
    categoria: 'Saúde',
    descricao:
      'Claro e calmo em azul suave: foto de capa, especialidades com fotos e preços, equipe de dentistas e agendamento por profissional.',
    labelItens: 'Serviços e consultas',
    palavrasChave: [
      'clínica',
      'clinica',
      'odonto',
      'odontologia',
      'dentista',
      'consultório',
      'consultorio',
      'saúde',
      'saude',
      'médico',
      'medico',
      'estética',
      'estetica',
    ],
    schema: SiteConfigSchema,
    defaultConfig: CLINICA_DEFAULT_CONFIG,
    Component: ClinicaTemplate,
    Thumbnail: ClinicaThumbnail,
  },
  {
    id: 'academia',
    version: 2,
    nome: 'Academia',
    categoria: 'Esporte e Saúde',
    descricao:
      'Preto limpo com verde discreto: foto de capa, planos e modalidades com fotos e preços, treinadores e galeria de treino.',
    labelItens: 'Planos e modalidades',
    palavrasChave: [
      'academia',
      'treino',
      'musculação',
      'musculacao',
      'crossfit',
      'pilates',
      'fitness',
      'personal',
    ],
    schema: SiteConfigSchema,
    defaultConfig: ACADEMIA_DEFAULT_CONFIG,
    Component: AcademiaTemplate,
    Thumbnail: AcademiaThumbnail,
  },
  {
    id: 'loja-virtual',
    version: 2,
    nome: 'Loja Virtual',
    categoria: 'Comércio',
    descricao:
      'Vitrine clara e limpa com índigo discreto: foto de capa, catálogo com fotos, preços e categorias, galeria da loja e pedidos no WhatsApp.',
    labelItens: 'Produtos do catálogo',
    palavrasChave: [
      'loja',
      'produto',
      'produtos',
      'vitrine',
      'catálogo',
      'catalogo',
      'comércio',
      'comercio',
      'roupa',
      'eletrônico',
    ],
    schema: SiteConfigSchema,
    defaultConfig: LOJA_DEFAULT_CONFIG,
    Component: LojaVirtualTemplate,
    Thumbnail: LojaVirtualThumbnail,
  },
  {
    id: 'imobiliaria',
    version: 2,
    nome: 'Imobiliária',
    categoria: 'Imóveis',
    descricao:
      'Marfim, verde profundo e dourado discreto: foto de capa, portfólio com fotos, preços e bairros, consultores e visita pelo WhatsApp.',
    labelItens: 'Imóveis e consultoria',
    palavrasChave: [
      'imobiliária',
      'imobiliaria',
      'imóvel',
      'imovel',
      'imóveis',
      'imoveis',
      'casa',
      'apartamento',
      'corretor',
      'aluguel',
    ],
    schema: SiteConfigSchema,
    defaultConfig: IMOBILIARIA_DEFAULT_CONFIG,
    Component: ImobiliariaTemplate,
    Thumbnail: ImobiliariaThumbnail,
  },
  {
    id: 'petshop',
    version: 1,
    nome: 'Pet Shop',
    categoria: 'Pets',
    descricao:
      'Claro e acolhedor em verde-azulado contido: banho e tosa por porte com fotos e preços, equipe de banhistas e tosadoras, galeria e agendamento online sem espera.',
    labelItens: 'Serviços de banho e tosa',
    palavrasChave: [
      'pet shop',
      'petshop',
      'pet',
      'banho e tosa',
      'tosa',
      'cachorro',
      'gato',
      'veterinário',
      'veterinario',
    ],
    schema: SiteConfigSchema,
    defaultConfig: PETSHOP_DEFAULT_CONFIG,
    Component: PetshopTemplate,
    Thumbnail: PetshopThumbnail,
  },
  {
    id: 'oficina',
    version: 1,
    nome: 'Oficina Mecânica',
    categoria: 'Automotivo',
    descricao:
      'Grafite com âmbar contido: serviços com preço de referência, fotos da oficina e solicitação de orçamento organizada que cai pronta no WhatsApp.',
    labelItens: 'Serviços e preços de referência',
    palavrasChave: [
      'oficina',
      'mecânica',
      'mecanica',
      'mecânico',
      'mecanico',
      'auto center',
      'carro',
      'revisão',
      'revisao',
      'troca de óleo',
    ],
    schema: SiteConfigSchema,
    defaultConfig: OFICINA_DEFAULT_CONFIG,
    Component: OficinaTemplate,
    Thumbnail: OficinaThumbnail,
  },
  {
    id: 'confeitaria',
    version: 1,
    nome: 'Confeitaria',
    categoria: 'Gastronomia',
    descricao:
      'Claro e suave em cacau e rosa queimado: catálogo de bolos e doces com montagem de encomenda (tamanho, massa, recheio e adicionais), carrinho e pedido organizado no WhatsApp.',
    labelItens: 'Bolos, doces e kits',
    palavrasChave: [
      'confeitaria',
      'bolo',
      'bolos',
      'doce',
      'doces',
      'brigadeiro',
      'encomenda',
      'festa',
      'cupcake',
    ],
    schema: SiteConfigSchema,
    defaultConfig: CONFEITARIA_DEFAULT_CONFIG,
    Component: ConfeitariaTemplate,
    Thumbnail: ConfeitariaThumbnail,
  },
  {
    id: 'floricultura',
    version: 1,
    nome: 'Floricultura',
    categoria: 'Comércio',
    descricao:
      'Claro e suave em verde-folha e rosa queimado: catálogo de buquês, arranjos e cestas com tamanho e adicionais, carrinho e pedido com entrega organizado no WhatsApp.',
    labelItens: 'Buquês, arranjos e presentes',
    palavrasChave: ['floricultura', 'flores', 'buquê', 'buque', 'arranjo', 'cesta', 'rosas', 'presente'],
    schema: SiteConfigSchema,
    defaultConfig: FLORICULTURA_DEFAULT_CONFIG,
    Component: FloriculturaTemplate,
    Thumbnail: FloriculturaThumbnail,
  },
  {
    id: 'estetica-automotiva',
    version: 1,
    nome: 'Estética Automotiva',
    categoria: 'Automotivo',
    descricao:
      'Escuro neutro com vermelho discreto: lavagem detalhada, higienização, polimento e vitrificação com preços, equipe de detailers e agendamento online.',
    labelItens: 'Serviços de estética',
    palavrasChave: ['estética automotiva', 'estetica automotiva', 'detailing', 'polimento', 'higienização', 'lavagem', 'vitrificação', 'lava jato'],
    schema: SiteConfigSchema,
    defaultConfig: ESTETICA_AUTOMOTIVA_DEFAULT_CONFIG,
    Component: EsteticaAutomotivaTemplate,
    Thumbnail: EsteticaAutomotivaThumbnail,
  },
  {
    id: 'servicos-residenciais',
    version: 1,
    nome: 'Serviços Residenciais',
    categoria: 'Serviços',
    descricao:
      'Grafite com azul contido: eletricista, encanador e reparos com preço de referência, chamado de urgência no WhatsApp e solicitação de orçamento organizada.',
    labelItens: 'Serviços e preços de referência',
    palavrasChave: ['eletricista', 'encanador', 'marido de aluguel', 'reparos', 'desentupimento', 'chuveiro', 'vazamento', 'serviços residenciais'],
    schema: SiteConfigSchema,
    defaultConfig: SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG,
    Component: ServicosResidenciaisTemplate,
    Thumbnail: ServicosResidenciaisThumbnail,
  },
  {
    id: 'limpeza',
    version: 1,
    nome: 'Serviços de Limpeza',
    categoria: 'Serviços',
    descricao:
      'Claro e suave em verde-azulado contido: faxina padrão, pesada e pós-obra com preços e duração, extras na mesma visita, equipe e agendamento online.',
    labelItens: 'Faxinas e extras',
    palavrasChave: ['limpeza', 'faxina', 'diarista', 'pós-obra', 'pos-obra', 'estofados', 'passadoria', 'organização'],
    schema: SiteConfigSchema,
    defaultConfig: LIMPEZA_DEFAULT_CONFIG,
    Component: LimpezaTemplate,
    Thumbnail: LimpezaThumbnail,
  },
  {
    id: 'fotografo',
    version: 1,
    nome: 'Fotógrafo',
    categoria: 'Serviços',
    descricao:
      'Escuro elegante com dourado discreto: pacotes de ensaio com preços e portfólio, reserva de data online e orçamento de casamento e aniversário pelo WhatsApp.',
    labelItens: 'Pacotes de ensaio e eventos',
    palavrasChave: ['fotógrafo', 'fotografo', 'fotografia', 'ensaio', 'casamento', 'newborn', 'gestante', 'retrato'],
    schema: SiteConfigSchema,
    defaultConfig: FOTOGRAFO_DEFAULT_CONFIG,
    Component: FotografoTemplate,
    Thumbnail: FotografoThumbnail,
  },
];

export const TEMPLATES_POR_ID: Record<TemplateId, TemplateRegistro> = {
  barbearia: TEMPLATES_LISTA[0],
  salao: TEMPLATES_LISTA[1],
  restaurante: TEMPLATES_LISTA[2],
  clinica: TEMPLATES_LISTA[3],
  academia: TEMPLATES_LISTA[4],
  'loja-virtual': TEMPLATES_LISTA[5],
  imobiliaria: TEMPLATES_LISTA[6],
  petshop: TEMPLATES_LISTA[7],
  oficina: TEMPLATES_LISTA[8],
  confeitaria: TEMPLATES_LISTA[9],
  floricultura: TEMPLATES_LISTA[10],
  'estetica-automotiva': TEMPLATES_LISTA[11],
  'servicos-residenciais': TEMPLATES_LISTA[12],
  limpeza: TEMPLATES_LISTA[13],
  fotografo: TEMPLATES_LISTA[14],
};

export function obterTemplate(id: TemplateId): TemplateRegistro {
  return TEMPLATES_POR_ID[id] ?? TEMPLATES_POR_ID.barbearia;
}

export function clonarDefaultConfig(id: TemplateId): SiteConfig {
  return clonarConfig(obterTemplate(id).defaultConfig);
}

export function detectarTemplatePorIdeia(texto: string): TemplateId | null {
  const limpo = String(texto || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!limpo) return null;

  for (const tpl of TEMPLATES_LISTA) {
    const match = tpl.palavrasChave.some((kw) => {
      const kwNorm = kw
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return limpo.includes(kwNorm);
    });
    if (match) return tpl.id;
  }
  return null;
}
