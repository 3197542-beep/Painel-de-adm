import { z } from 'zod';
import { AGENDA_CONFIG_PADRAO } from '../lib/agenda';
import { extrairDigitos } from '../lib/metricas';
import {
  calcularBytesTotaisImagensSite,
  MAX_TOTAL_SITE_IMAGENS_BYTES,
  validarUrlOuCaminhoImagem,
} from '../lib/midia';
import type {
  ProfissionalHorariosConfig,
  SiteConfig,
  SiteHorarioItem,
  TemplateId,
} from './types';

export const TEMPLATE_IDS: readonly TemplateId[] = [
  'barbearia',
  'salao',
  'restaurante',
  'clinica',
  'academia',
  'loja-virtual',
  'imobiliaria',
  'petshop',
  'oficina',
  'confeitaria',
  'floricultura',
  'estetica-automotiva',
  'servicos-residenciais',
  'limpeza',
  'fotografo',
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
    pedidoMinimo: z.coerce.number().finite().min(0).max(10_000).optional().default(0),
  })
  .optional();

export const SiteAdicionalItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  nome: z.string().trim().min(1, 'Informe o nome do adicional.').max(60),
  preco: z.number().finite().min(0).max(10_000),
  maxQuantidade: z.coerce.number().int().min(1).max(20).optional(),
});

export const SiteGrupoEscolhaOpcaoSchema = z.object({
  id: z.string().trim().min(1).max(60),
  nome: z.string().trim().min(1, 'Informe o nome da opção.').max(80),
  precoExtra: z.number().finite().min(0).max(10_000).optional().default(0),
});

export const SiteGrupoEscolhaSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    titulo: z.string().trim().min(1, 'Informe o título do grupo de escolha.').max(80),
    obrigatorio: z.boolean().optional().default(false),
    minEscolhas: z.coerce.number().int().min(0).max(12).optional(),
    maxEscolhas: z.coerce.number().int().min(1).max(12).optional(),
    opcoes: z.array(SiteGrupoEscolhaOpcaoSchema).min(1).max(12),
  })
  .refine(
    (g) => (g.maxEscolhas ?? g.opcoes.length) >= (g.minEscolhas ?? (g.obrigatorio ? 1 : 0)),
    'O máximo de escolhas deve ser maior ou igual ao mínimo.',
  );

export const SiteServicoItemSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    nome: z.string().trim().min(1, 'Informe o nome do item.').max(100),
    descricao: z.string().trim().max(260).default(''),
    preco: z
      .union([z.number().finite().min(0).max(100_000_000), z.null()])
      .optional()
      .transform((v) => (v === undefined ? null : v)),
    preco_a_partir: z.boolean().optional().default(false),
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
    precoPromocional: z
      .union([z.number().finite().min(0).max(100_000_000), z.null()])
      .optional()
      .transform((v) => (v === undefined ? null : v)),
    adicionais: z.array(SiteAdicionalItemSchema).max(12).optional().default([]),
    adicionaisLimite: z.coerce.number().int().min(1).max(50).optional(),
    gruposEscolha: z.array(SiteGrupoEscolhaSchema).max(6).optional().default([]),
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

export const SiteBloqueioIntervaloSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    inicio: z.string().trim().min(1).max(40),
    fim: z.string().trim().min(1).max(40),
    profissional_codigo: z.string().trim().min(1).max(80).nullable().optional().default(null),
    motivo: z.string().trim().max(120).optional().default(''),
  })
  .refine(
    (b) => {
      const ini = Date.parse(b.inicio);
      const fim = Date.parse(b.fim);
      return Number.isFinite(ini) && Number.isFinite(fim) && fim > ini;
    },
    'Bloqueio de horário inválido.',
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
  bloqueios_intervalos: z.array(SiteBloqueioIntervaloSchema).max(120).default([]),
  profissionais: z.array(SiteProfissionalAgendaSchema).max(20).default([]),
});

export const SiteConfigSchema = z
  .object({
    nomeNegocio: z.string().trim().min(1, 'Informe o nome do negócio.').max(120),
    slogan: z.string().trim().max(80).optional(),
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
    servicos: z.array(SiteServicoItemSchema).min(0).max(24),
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
    'salao',
    'academia',
    'loja-virtual',
    'restaurante',
    'imobiliaria',
    'clinica',
    'petshop',
    'oficina',
    'confeitaria',
    'floricultura',
    'estetica-automotiva',
    'servicos-residenciais',
    'limpeza',
    'fotografo',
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
    'salao',
    'academia',
    'loja-virtual',
    'restaurante',
    'imobiliaria',
    'clinica',
    'petshop',
    'oficina',
    'confeitaria',
    'floricultura',
    'estetica-automotiva',
    'servicos-residenciais',
    'limpeza',
    'fotografo',
  ]),
  template_version: z.coerce.number().int().min(1).default(1),
  config: SiteConfigSchema,
  publicado: z.boolean(),
  dominio_proprio: z.string().nullable().optional().default(null),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
});

export function validarPercentual2Casas(valor: number): boolean {
  if (!Number.isFinite(valor) || valor < 0 || valor > 100) return false;
  const arredondado = Math.round(valor * 100) / 100;
  return Math.abs(valor - arredondado) < 1e-9;
}

function horaParaMinSchema(h: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(h);
  if (!m) return -1;
  return Number(m[1]) * 60 + Number(m[2]);
}

export const ProfissionalTurnoSchema = z
  .object({
    inicio: z.string().trim().regex(HORA_REGEX, 'Hora inicial do turno inválida (HH:MM).'),
    fim: z.string().trim().regex(HORA_REGEX, 'Hora final do turno inválida (HH:MM).'),
  })
  .refine(
    (t) => horaParaMinSchema(t.fim) > horaParaMinSchema(t.inicio),
    'A hora final do turno deve ser maior que a hora inicial.',
  );

export const ProfissionalHorarioDiaSchema = z
  .object({
    dia: z.string().trim().min(1).max(30),
    aberto: z.boolean(),
    turnos: z.array(ProfissionalTurnoSchema).max(2, 'Máximo de 2 turnos por dia.').default([]),
  })
  .refine(
    (d) => {
      if (d.turnos.length < 2) return true;
      const [t1, t2] = d.turnos;
      const aIni = horaParaMinSchema(t1.inicio);
      const aFim = horaParaMinSchema(t1.fim);
      const bIni = horaParaMinSchema(t2.inicio);
      const bFim = horaParaMinSchema(t2.fim);
      return !(aIni < bFim && bIni < aFim);
    },
    'Os dois turnos do mesmo dia não podem se sobrepor.',
  );

export const DIAS_SEMANA_PROFISSIONAL = [
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
  'Domingo',
] as const;

export function criarHorariosProfissionalPadrao(
  horariosSalao?: SiteHorarioItem[],
): ProfissionalHorariosConfig {
  const dias = DIAS_SEMANA_PROFISSIONAL.map((diaNome, idx) => {
    const salaoDia = horariosSalao?.[idx];
    const aberto = salaoDia ? Boolean(salaoDia.aberto) : idx < 6;
    const iniOk = salaoDia && HORA_REGEX.test(salaoDia.abre) ? salaoDia.abre : '09:00';
    const fimOk = salaoDia && HORA_REGEX.test(salaoDia.fecha) ? salaoDia.fecha : '18:00';
    const iniMin = horaParaMinSchema(iniOk);
    const fimMin = horaParaMinSchema(fimOk);
    const turno =
      fimMin > iniMin ? { inicio: iniOk, fim: fimOk } : { inicio: '09:00', fim: '18:00' };
    return {
      dia: diaNome,
      aberto,
      turnos: aberto ? [turno] : [],
    };
  });

  return {
    usar_horario_salao: true,
    dias,
    pausas: [],
    dias_bloqueados: [],
  };
}

export const ProfissionalPausaSchema = z
  .object({
    inicio: z.string().trim().regex(HORA_REGEX, 'Hora de início da pausa inválida (HH:MM).'),
    fim: z.string().trim().regex(HORA_REGEX, 'Hora de fim da pausa inválida (HH:MM).'),
  })
  .refine(
    (p) => horaParaMinSchema(p.fim) > horaParaMinSchema(p.inicio),
    'O fim da pausa deve ser maior que o início.',
  );

export const ProfissionalHorariosConfigSchema = z
  .object({
    usar_horario_salao: z.boolean().default(true),
    dias: z.array(ProfissionalHorarioDiaSchema).length(7, 'Informe os 7 dias da semana.'),
    pausas: z.array(ProfissionalPausaSchema).max(6).default([]),
    dias_bloqueados: z
      .array(z.string().trim().regex(DATA_ISO_REGEX, 'Data bloqueada inválida (AAAA-MM-DD).'))
      .max(120)
      .default([]),
  })
  .refine(
    (cfg) =>
      cfg.usar_horario_salao ||
      cfg.dias.every((d) => !d.aberto || (d.turnos && d.turnos.length >= 1)),
    'Todo dia aberto no horário próprio precisa ter pelo menos 1 turno válido.',
  );

export const ProfissionalServicoVinculoSchema = z.object({
  servico_id: z.string().trim().min(1).max(60),
  duracao_min: z
    .union([
      z.null(),
      z.coerce
        .number()
        .int('A duração deve ser um número inteiro de minutos.')
        .min(5, 'Duração mínima de 5 minutos.')
        .max(480, 'Duração máxima de 480 minutos.'),
    ])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
  preco: z
    .union([z.null(), z.coerce.number().finite().min(0).max(100_000_000)])
    .optional()
    .transform((v) => (v === undefined ? null : v === null ? null : Math.round(v * 100) / 100)),
  comissao_percent: z
    .union([
      z.null(),
      z.coerce
        .number()
        .finite()
        .min(0, 'Comissão mínima é 0%.')
        .max(100, 'Comissão máxima é 100%.')
        .refine(validarPercentual2Casas, 'A comissão pode ter no máximo 2 casas decimais.'),
    ])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
});

export const ProfissionalInputSchema = z
  .object({
    site_id: z.string().trim().min(1, 'Site inválido.').max(100),
    nome: z.string().trim().min(1, 'Informe o nome da profissional.').max(80, 'Máximo de 80 caracteres.'),
    especialidade: z.string().trim().max(60, 'Especialidade deve ter no máximo 60 caracteres.').optional().default(''),
    foto_path: ImagemValorSchema.optional().default(''),
    foto_alt: z.string().trim().max(140).optional().default(''),
    ativo: z.boolean().optional().default(true),
    ordem: z.coerce.number().int().min(0).max(1000).optional().default(0),
    horarios: ProfissionalHorariosConfigSchema.optional().default(() =>
      criarHorariosProfissionalPadrao(),
    ),
    comissao_percent: z.coerce
      .number()
      .finite()
      .min(0, 'A comissão mínima é 0%.')
      .max(100, 'A comissão máxima é 100%.')
      .refine(validarPercentual2Casas, 'A comissão pode ter no máximo 2 casas decimais.')
      .optional()
      .default(0),
    servicos: z.array(ProfissionalServicoVinculoSchema).max(30).optional().default([]),
  })
  .refine(
    (p) => !p.foto_path || (p.foto_alt && p.foto_alt.trim().length > 0),
    'Informe o texto alternativo (alt) da foto da profissional.',
  );

export const ProfissionalArmazenadoSchema = z.object({
  id: z.string().min(1).max(100),
  site_id: z.string().min(1).max(100),
  codigo_publico: z.string().min(1).max(64),
  nome: z.string().trim().min(1).max(80),
  especialidade: z.string().trim().max(60).default(''),
  foto_path: ImagemValorSchema.optional().default(''),
  foto_alt: z.string().trim().max(140).default(''),
  ativo: z.boolean().default(true),
  ordem: z.coerce.number().int().min(0).default(0),
  horarios: ProfissionalHorariosConfigSchema.default(() => criarHorariosProfissionalPadrao()),
  comissao_percent: z.coerce.number().finite().min(0).max(100).default(0),
  servicos: z.array(ProfissionalServicoVinculoSchema).default([]),
  excluido_em: z.string().nullable().optional().default(null),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
});

export const ProfissionalPublicoSchema = z.object({
  codigo: z.string().trim().min(1).max(64),
  nome: z.string().trim().min(1).max(80),
  especialidade: z.string().trim().max(60).default(''),
  foto: ImagemValorSchema.optional(),
  fotoAlt: z.string().trim().max(140).optional(),
  ordem: z.coerce.number().int().min(0).default(0),
  servicos_ids: z.array(z.string().trim().min(1).max(60)).default([]),
  servicos_override: z
    .record(
      z.string().min(1),
      z.object({
        duracao_min: z.number().int().min(5).max(480).nullable().optional(),
        preco: z.number().finite().min(0).nullable().optional(),
      }),
    )
    .optional(),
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
    servicos: config.servicos.map((s) => ({
      ...s,
      adicionais: s.adicionais ? s.adicionais.map((a) => ({ ...a })) : undefined,
      gruposEscolha: s.gruposEscolha
        ? s.gruposEscolha.map((g) => ({
            ...g,
            opcoes: g.opcoes.map((o) => ({ ...o })),
          }))
        : undefined,
    })),
    horarios: config.horarios.map((h) => ({ ...h })),
    agenda: config.agenda
      ? {
          ...AGENDA_CONFIG_PADRAO,
          ...config.agenda,
          pausas: config.agenda.pausas.map((p) => ({ ...p })),
          dias_bloqueados: [...config.agenda.dias_bloqueados],
          bloqueios_intervalos: (config.agenda.bloqueios_intervalos ?? []).map((b) => ({
            ...b,
          })),
          profissionais: config.agenda.profissionais.map((pr) => ({ ...pr })),
        }
      : undefined,
  };
}
