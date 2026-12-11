import { z } from 'zod';
import { AGENDA_CONFIG_PADRAO } from '../lib/agenda';
import { extrairDigitos } from '../lib/metricas';
import {
  calcularBytesTotaisImagensSite,
  MAX_TOTAL_SITE_IMAGENS_BYTES,
  validarUrlOuCaminhoImagem,
} from '../lib/midia';
import type { SiteConfig, TemplateId } from './types';

export const TEMPLATE_IDS: readonly TemplateId[] = [
  'barbearia',
  'restaurante',
  'clinica',
  'academia',
  'loja-virtual',
  'imobiliaria',
] as const;

export const RESERVED_SLUGS = new Set([
  'admin',
  'login',
  'painel',
  'api',
  's',
  'site',
  'sites',
  'assets',
  'gerador',
  'clientes',
  'financeiro',
  'relatorios',
  'assinaturas',
  'meus-apps',
  'suporte',
  'configuracoes',
  'templates',
  'dominios',
  'analytics',
  'modelo-cliente',
  'public',
  'static',
  'root',
  'auth',
  'oauth',
  'webhook',
]);

export const HEX_COR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const HORA_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export const DATA_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function normalizarSlug(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function validarSlug(slug: string): { valido: boolean; erro?: string } {
  const limpo = String(slug ?? '').trim().toLowerCase();
  if (limpo.length < 3 || limpo.length > 40) {
    return { valido: false, erro: 'O slug deve ter entre 3 e 40 caracteres.' };
  }
  if (!SLUG_REGEX.test(limpo)) {
    return {
      valido: false,
      erro: 'Use apenas letras minúsculas, números e hífen (sem hífen no início ou fim).',
    };
  }
  if (RESERVED_SLUGS.has(limpo)) {
    return { valido: false, erro: `O slug "${limpo}" é reservado pelo sistema.` };
  }
  return { valido: true };
}

export function validarLinkHttps(rawUrl: string, maxLen = 255): boolean {
  const texto = String(rawUrl ?? '').trim();
  if (!texto) return true;
  if (texto.length > maxLen || /\s/.test(texto)) return false;
  if (!/^https:\/\//i.test(texto)) return false;
  try {
    const url = new URL(texto);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname);
  } catch {
    return false;
  }
}

export function linkHttpsSeguro(rawUrl: string, maxLen = 255): string | null {
  const texto = String(rawUrl ?? '').trim();
  if (!texto || !validarLinkHttps(texto, maxLen)) return null;
  try {
    return new URL(texto).href;
  } catch {
    return null;
  }
}

export function linkWhatsappSite(whatsapp: string, mensagem: string): string | null {
  const digitos = extrairDigitos(whatsapp);
  if (digitos.length < 10 || digitos.length > 15) return null;
  const comDdi = digitos.startsWith('55') && digitos.length >= 12 ? digitos : `55${digitos}`;
  const msg = String(mensagem ?? '').trim().slice(0, 1200);
  const query = msg ? `?text=${encodeURIComponent(msg)}` : '';
  return linkHttpsSeguro(`https://wa.me/${comDdi}${query}`, 3800);
}

const ImagemValorSchema = z
  .string()
  .trim()
  .max(420_000)
  .refine((v) => validarUrlOuCaminhoImagem(v), 'Formato ou caminho de imagem inválido.');

export const SiteImagemSchema = z
  .object({
    url: ImagemValorSchema.refine((v) => v.length > 0, 'Imagem inválida.'),
    alt: z.string().trim().min(1, 'Informe o texto alternativo (alt) da imagem.').max(140),
  });

export const SiteGaleriaItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  url: ImagemValorSchema.refine((v) => v.length > 0, 'Imagem inválida.'),
  alt: z.string().trim().min(1, 'Informe o texto alternativo (alt) da foto da galeria.').max(140),
});

export const SiteDestaqueCardSchema = z.object({
  id: z.string().trim().min(1).max(60),
  ativo: z.boolean().default(true),
  titulo: z.string().trim().min(1, 'Informe o título do cartão.').max(60),
  subtitulo: z.string().trim().max(110).default(''),
  icone: z
    .enum([
      'crown',
      'gem',
      'zap',
      'shield',
      'truck',
      'star',
      'headphones',
      'sparkles',
      'heart',
      'award',
      'clock',
      'check',
    ])
    .optional(),
});

export const SiteNumeroItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  valor: z.string().trim().min(1).max(24),
  rotulo: z.string().trim().min(1).max(60),
});

export const SiteDepoimentoItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  autor: z.string().trim().min(1).max(80),
  texto: z.string().trim().min(1).max(280),
  detalhe: z.string().trim().max(60).optional().default(''),
});

export const SiteSecoesVisibilidadeSchema = z
  .object({
    sobre: z.boolean().optional(),
    destaques: z.boolean().optional(),
    servicos: z.boolean().optional(),
    agendamento: z.boolean().optional(),
    cardapio: z.boolean().optional(),
    galeria: z.boolean().optional(),
    depoimentos: z.boolean().optional(),
    numeros: z.boolean().optional(),
    especialistas: z.boolean().optional(),
    horarios: z.boolean().optional(),
    localizacao: z.boolean().optional(),
    contato: z.boolean().optional(),
  })
  .optional();

export const SiteRestauranteConfigSchema = z
  .object({
    taxaEntrega: z.coerce.number().finite().min(0).max(500).default(0),
    categorias: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
    formasPagamento: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
    tempoEstimado: z.string().trim().max(40).default('30 a 45 min'),
    permitirReservaMesa: z.boolean().default(true),
  })
  .optional();

export const SiteServicoItemSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    nome: z.string().trim().min(1, 'Informe o nome do item.').max(100),
    descricao: z.string().trim().max(260).default(''),
    preco: z
      .union([z.number().finite().min(0).max(100_000_000), z.null()])
      .optional()
      .transform((v) => (v === undefined ? null : v)),
    duracao_min: z.coerce
      .number()
      .int('A duração deve ser um número inteiro de minutos.')
      .min(5, 'Duração mínima de 5 minutos.')
      .max(480, 'Duração máxima de 480 minutos.')
      .optional()
      .default(30),
    intervalo_min: z.coerce.number().int().min(0).max(30).optional().default(0),
    categoria: z.string().trim().max(40).optional(),
    esgotado: z.boolean().optional().default(false),
    destaque: z.boolean().optional().default(false),
    foto: ImagemValorSchema.optional(),
    fotoAlt: z.string().trim().max(140).optional(),
  })
  .refine(
    (s) => !s.foto || (s.fotoAlt && s.fotoAlt.trim().length > 0),
    'Informe o texto alternativo (alt) para a foto do item.',
  );

export const SiteHorarioItemSchema = z.object({
  dia: z.string().trim().min(1).max(30),
  aberto: z.boolean(),
  abre: z.string().trim().max(10).default(''),
  fecha: z.string().trim().max(10).default(''),
});

export const SitePausaAgendaSchema = z.object({
  inicio: z.string().trim().regex(HORA_REGEX, 'Hora de início da pausa inválida (HH:MM).'),
  fim: z.string().trim().regex(HORA_REGEX, 'Hora de fim da pausa inválida (HH:MM).'),
});

export const SiteProfissionalAgendaSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    nome: z.string().trim().min(1, 'Informe o nome do profissional.').max(80),
    especialidade: z.string().trim().max(80).optional().default(''),
    foto: ImagemValorSchema.optional(),
    fotoAlt: z.string().trim().max(140).optional(),
  })
  .refine(
    (pr) => !pr.foto || (pr.fotoAlt && pr.fotoAlt.trim().length > 0),
    'Informe o texto alternativo (alt) da foto do profissional.',
  );

export const SiteAgendaConfigSchema = z.object({
  ativa: z.boolean().default(false),
  passo_min: z
    .union([z.literal(5), z.literal(10), z.literal(15), z.literal(30)])
    .default(10),
  intervalo_entre_min: z.coerce.number().int().min(0).max(30).default(0),
  antecedencia_min: z.coerce.number().int().min(0).max(10080).default(60),
  limite_dias: z.coerce.number().int().min(1).max(365).default(30),
  pausas: z.array(SitePausaAgendaSchema).max(6).default([]),
  dias_bloqueados: z
    .array(z.string().trim().regex(DATA_ISO_REGEX, 'Data bloqueada inválida (AAAA-MM-DD).'))
    .max(120)
    .default([]),
  profissionais: z.array(SiteProfissionalAgendaSchema).max(20).default([]),
});

export const SiteConfigSchema = z
  .object({
    nomeNegocio: z.string().trim().min(1, 'Informe o nome do negócio.').max(120),
    fraseDestaque: z.string().trim().min(1, 'Informe a frase de destaque.').max(220),
    heroSelo: z.string().trim().max(80).optional(),
    heroPalavraDestaque: z.string().trim().max(60).optional(),
    sobre: z.string().trim().min(1, 'Informe o texto Sobre.').max(1200),
    corPrincipal: z.string().trim().regex(HEX_COR_REGEX, 'Cor principal inválida (#RRGGBB).'),
    corDestaque: z.string().trim().regex(HEX_COR_REGEX, 'Cor de destaque inválida (#RRGGBB).'),
    tema: z.enum(['escuro', 'claro']),
    logo: SiteImagemSchema.nullable().optional(),
    heroFoto: SiteImagemSchema.nullable().optional(),
    galeria: z.array(SiteGaleriaItemSchema).max(12).optional().default([]),
    secoes: SiteSecoesVisibilidadeSchema,
    destaques: z.array(SiteDestaqueCardSchema).max(6).optional(),
    numeros: z.array(SiteNumeroItemSchema).max(6).optional().default([]),
    depoimentos: z.array(SiteDepoimentoItemSchema).max(6).optional().default([]),
    restaurante: SiteRestauranteConfigSchema,
    servicos: z.array(SiteServicoItemSchema).min(0).max(12),
    horarios: z.array(SiteHorarioItemSchema).length(7, 'Informe os 7 dias da semana.'),
    whatsapp: z
      .string()
      .trim()
      .refine((v) => {
        const d = extrairDigitos(v);
        return d.length >= 10 && d.length <= 15;
      }, 'WhatsApp inválido (10 a 15 dígitos).'),
    mensagemWhatsapp: z.string().trim().max(250).default(''),
    endereco: z.string().trim().min(1, 'Informe o endereço.').max(255),
    linkMapa: z
      .string()
      .trim()
      .max(255)
      .default('')
      .refine((v) => validarLinkHttps(v, 255), 'O link do mapa deve começar com https://'),
    instagram: z
      .string()
      .trim()
      .max(255)
      .default('')
      .refine((v) => validarLinkHttps(v, 255), 'O Instagram deve começar com https://'),
    agenda: SiteAgendaConfigSchema.optional(),
  })
  .refine(
    (cfg) => calcularBytesTotaisImagensSite(cfg as SiteConfig) <= MAX_TOTAL_SITE_IMAGENS_BYTES,
    'O total de fotos do site excede o limite de 2 MB.',
  );

export const SiteGeradoInputSchema = z.object({
  cliente_id: z.string().trim().min(1).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine((s) => validarSlug(s).valido, 'Slug inválido ou reservado.'),
  template_id: z.enum([
    'barbearia',
    'academia',
    'loja-virtual',
    'restaurante',
    'imobiliaria',
    'clinica',
  ]),
  template_version: z.number().int().min(1).max(1000),
  config: SiteConfigSchema,
  publicado: z.boolean(),
});

export const SiteGeradoArmazenadoSchema = z.object({
  id: z.string().min(1).max(100),
  cliente_id: z.string().min(1).max(100),
  user_id: z.string().nullable().optional().default(null),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine((s) => validarSlug(s).valido),
  template_id: z.enum([
    'barbearia',
    'academia',
    'loja-virtual',
    'restaurante',
    'imobiliaria',
    'clinica',
  ]),
  template_version: z.coerce.number().int().min(1).default(1),
  config: SiteConfigSchema,
  publicado: z.boolean(),
  dominio_proprio: z.string().nullable().optional().default(null),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
});

export function clonarConfig(config: SiteConfig): SiteConfig {
  return {
    ...config,
    logo: config.logo ? { ...config.logo } : null,
    heroFoto: config.heroFoto ? { ...config.heroFoto } : null,
    galeria: config.galeria ? config.galeria.map((g) => ({ ...g })) : [],
    secoes: config.secoes ? { ...config.secoes } : undefined,
    destaques: config.destaques ? config.destaques.map((d) => ({ ...d })) : undefined,
    numeros: config.numeros ? config.numeros.map((n) => ({ ...n })) : [],
    depoimentos: config.depoimentos ? config.depoimentos.map((d) => ({ ...d })) : [],
    restaurante: config.restaurante
      ? {
          ...config.restaurante,
          categorias: [...config.restaurante.categorias],
          formasPagamento: [...config.restaurante.formasPagamento],
        }
      : undefined,
    servicos: config.servicos.map((s) => ({ ...s })),
    horarios: config.horarios.map((h) => ({ ...h })),
    agenda: config.agenda
      ? {
          ...AGENDA_CONFIG_PADRAO,
          ...config.agenda,
          pausas: config.agenda.pausas.map((p) => ({ ...p })),
          dias_bloqueados: [...config.agenda.dias_bloqueados],
          profissionais: config.agenda.profissionais.map((pr) => ({ ...pr })),
        }
      : undefined,
  };
}
