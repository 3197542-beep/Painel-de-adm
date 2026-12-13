import { z } from 'zod';
import { appMode, supabase } from '../lib/supabase';
import {
  duplicarImagensStorageParaNovoSite,
  excluirImagemStorage,
  limparPastaImagensSiteStorage,
  listarUrlsImagensConfig,
  STORAGE_PATH_SEGURO_REGEX,
} from '../lib/midia';
import { obterMensagemErroSegura, registrarErroSeguro } from '../lib/metricas';
import {
  SiteConfigSchema,
  SiteGeradoArmazenadoSchema,
  SiteGeradoInputSchema,
  TEMPLATE_IDS,
  clonarConfig,
  normalizarSlug,
  validarSlug,
} from '../sites/schema';
import type { SiteConfig, SiteGerado, SiteGeradoInput, SitePublicoResultado, TemplateId } from '../sites/types';
import { removerAgendamentosDoSiteLocal } from './agendamentosRepo';
import {
  garantirSeedLegadoLocal,
  listarProfissionaisPublico,
  removerProfissionaisDoSiteLocal,
} from './profissionaisRepo';

const STORAGE_SITES_KEY = 'visaoweb:sites';
const STORAGE_CLIENTES_KEY = 'visaoweb:clientes';

function gerarIdLocal(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `site-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function lerSitesLocais(): SiteGerado[] {
  try {
    const bruto = localStorage.getItem(STORAGE_SITES_KEY);
    if (!bruto) return [];
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return [];

    const validos: SiteGerado[] = [];
    for (const item of parsed) {
      const res = SiteGeradoArmazenadoSchema.safeParse(item);
      if (res.success) {
        validos.push(res.data);
      } else {
        registrarErroSeguro('localStorage_site_invalido', res.error);
      }
    }
    return validos;
  } catch (err) {
    registrarErroSeguro('localStorage_sites_corrompido', err);
    return [];
  }
}

function salvarSitesLocais(lista: SiteGerado[]): void {
  try {
    localStorage.setItem(STORAGE_SITES_KEY, JSON.stringify(lista));
  } catch (err) {
    throw new Error(
      obterMensagemErroSegura(err, 'Não foi possível salvar os sites no navegador.'),
    );
  }
}

function verificarClienteSuspensoLocal(clienteId: string): boolean {
  try {
    const bruto = localStorage.getItem(STORAGE_CLIENTES_KEY);
    if (!bruto) return false;
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return false;
    const cliente = parsed.find(
      (item) => typeof item === 'object' && item !== null && (item as { id?: string }).id === clienteId,
    ) as { status?: string } | undefined;
    return cliente?.status === 'suspenso';
  } catch {
    return false;
  }
}

export async function listarSites(): Promise<SiteGerado[]> {
  if (appMode === 'local') {
    return lerSitesLocais().sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase
    .from('sites_gerados')
    .select('id, cliente_id, user_id, slug, template_id, template_version, config, publicado, dominio_proprio, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível carregar os sites gerados.'),
    );
  }

  const validos: SiteGerado[] = [];
  for (const row of data ?? []) {
    const parsed = SiteGeradoArmazenadoSchema.safeParse(row);
    if (parsed.success) {
      validos.push(parsed.data);
    } else {
      registrarErroSeguro('supabase_site_invalido', parsed.error);
    }
  }
  return validos;
}

export async function obterSitePorId(id: string): Promise<SiteGerado | null> {
  const sites = await listarSites();
  return sites.find((s) => s.id === id) ?? null;
}

export async function verificarSlugDisponivel(
  slugBruto: string,
  excludeId?: string,
): Promise<{ disponivel: boolean; erro?: string }> {
  const slug = normalizarSlug(slugBruto);
  const check = validarSlug(slug);
  if (!check.valido) {
    return { disponivel: false, erro: check.erro };
  }

  if (appMode === 'local') {
    const existe = lerSitesLocais().some((s) => s.slug === slug && s.id !== excludeId);
    return {
      disponivel: !existe,
      erro: existe ? 'Este slug já está em uso por outro site.' : undefined,
    };
  }

  if (!supabase) {
    return { disponivel: false, erro: 'Serviço indisponível no momento.' };
  }

  const { data, error } = await supabase
    .from('sites_gerados')
    .select('id')
    .eq('slug', slug)
    .limit(1);

  if (error) {
    return {
      disponivel: false,
      erro: obterMensagemErroSegura(error, 'Não foi possível verificar a disponibilidade do slug.'),
    };
  }

  const conflito = (data ?? []).some((row) => row.id !== excludeId);
  return {
    disponivel: !conflito,
    erro: conflito ? 'Este slug já está em uso por outro site.' : undefined,
  };
}

export async function criarSite(dados: SiteGeradoInput): Promise<SiteGerado> {
  const slugLimpo = normalizarSlug(dados.slug);
  const slugCheck = validarSlug(slugLimpo);
  if (!slugCheck.valido) {
    throw new Error(slugCheck.erro || 'Slug inválido.');
  }

  const parsed = SiteGeradoInputSchema.safeParse({
    ...dados,
    slug: slugLimpo,
    config: clonarConfig(dados.config),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Configuração do site inválida.');
  }

  const limpo = parsed.data;
  const agora = new Date().toISOString();

  if (appMode === 'local') {
    const atuais = lerSitesLocais();
    if (atuais.some((s) => s.slug === limpo.slug)) {
      throw new Error('Este slug já está em uso por outro site.');
    }

    const novo: SiteGerado = {
      id: gerarIdLocal(),
      cliente_id: limpo.cliente_id,
      user_id: null,
      slug: limpo.slug,
      template_id: limpo.template_id,
      template_version: limpo.template_version,
      config: clonarConfig(limpo.config),
      publicado: limpo.publicado,
      dominio_proprio: null,
      created_at: agora,
      updated_at: agora,
    };

    salvarSitesLocais([novo, ...atuais]);
    if ((novo.config.agenda?.profissionais?.length ?? 0) > 0) {
      garantirSeedLegadoLocal(novo);
    }
    return novo;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error('Sua sessão expirou. Faça login novamente.');
  }

  const { data, error } = await supabase
    .from('sites_gerados')
    .insert({
      cliente_id: limpo.cliente_id,
      user_id: userData.user.id,
      slug: limpo.slug,
      template_id: limpo.template_id,
      template_version: limpo.template_version,
      config: limpo.config,
      publicado: limpo.publicado,
    })
    .select('id, cliente_id, user_id, slug, template_id, template_version, config, publicado, dominio_proprio, created_at, updated_at')
    .single();

  if (error || !data) {
    if ((error as { code?: string } | null)?.code === '23505') {
      throw new Error('Este slug já está em uso por outro site.');
    }
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível criar o site. Verifique os dados e permissões.'),
    );
  }

  const criado = SiteGeradoArmazenadoSchema.parse(data);
  if ((criado.config.agenda?.profissionais?.length ?? 0) > 0 && supabase) {
    // Migração inicial opcional no modo Supabase pode ser sincronizada via ProfissionaisPage
  }
  return criado;
}

export async function editarSite(
  id: string,
  dados: Partial<SiteGeradoInput>,
): Promise<SiteGerado> {
  const atualizacoes: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (dados.cliente_id !== undefined) {
    const cid = dados.cliente_id.trim();
    if (!cid) throw new Error('Selecione um cliente.');
    atualizacoes.cliente_id = cid;
  }

  if (dados.slug !== undefined) {
    const slugLimpo = normalizarSlug(dados.slug);
    const check = validarSlug(slugLimpo);
    if (!check.valido) {
      throw new Error(check.erro || 'Slug inválido.');
    }
    atualizacoes.slug = slugLimpo;
  }

  if (dados.template_id !== undefined) {
    atualizacoes.template_id = dados.template_id;
  }

  if (dados.template_version !== undefined) {
    atualizacoes.template_version = dados.template_version;
  }

  if (dados.config !== undefined) {
    const cfgParsed = SiteConfigSchema.safeParse(clonarConfig(dados.config));
    if (!cfgParsed.success) {
      throw new Error(cfgParsed.error.issues[0]?.message || 'Configuração inválida.');
    }
    atualizacoes.config = cfgParsed.data;
  }

  if (dados.publicado !== undefined) {
    atualizacoes.publicado = Boolean(dados.publicado);
  }

  if (appMode === 'local') {
    const atuais = lerSitesLocais();
    const idx = atuais.findIndex((s) => s.id === id);
    if (idx === -1) {
      throw new Error('Site não encontrado.');
    }

    if (
      typeof atualizacoes.slug === 'string' &&
      atuais.some((s) => s.slug === atualizacoes.slug && s.id !== id)
    ) {
      throw new Error('Este slug já está em uso por outro site.');
    }

    const atualizado: SiteGerado = {
      ...atuais[idx],
      ...(atualizacoes as Partial<SiteGerado>),
      config:
        atualizacoes.config !== undefined
          ? clonarConfig(atualizacoes.config as SiteConfig)
          : clonarConfig(atuais[idx].config),
      updated_at: new Date().toISOString(),
    };

    const proximos = [...atuais];
    proximos[idx] = atualizado;
    salvarSitesLocais(proximos);
    return atualizado;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  let caminhosAnteriores: string[] = [];
  if (atualizacoes.config !== undefined) {
    const anterior = await obterSitePorId(id);
    if (anterior) {
      caminhosAnteriores = listarUrlsImagensConfig(anterior.config).filter((u) =>
        STORAGE_PATH_SEGURO_REGEX.test(u),
      );
    }
  }

  const { data, error } = await supabase
    .from('sites_gerados')
    .update(atualizacoes)
    .eq('id', id)
    .select('id, cliente_id, user_id, slug, template_id, template_version, config, publicado, dominio_proprio, created_at, updated_at')
    .single();

  if (error || !data) {
    if ((error as { code?: string } | null)?.code === '23505') {
      throw new Error('Este slug já está em uso por outro site.');
    }
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível atualizar o site.'),
    );
  }

  const salvo = SiteGeradoArmazenadoSchema.parse(data);
  if (caminhosAnteriores.length > 0 && atualizacoes.config !== undefined) {
    const novosCaminhos = new Set(
      listarUrlsImagensConfig(salvo.config).filter((u) => STORAGE_PATH_SEGURO_REGEX.test(u)),
    );
    for (const antigo of caminhosAnteriores) {
      if (!novosCaminhos.has(antigo)) {
        void excluirImagemStorage(antigo);
      }
    }
  }

  return salvo;
}

export async function publicarSite(id: string, publicado: boolean): Promise<SiteGerado> {
  return editarSite(id, { publicado });
}

export async function duplicarSite(id: string): Promise<SiteGerado> {
  const atual = await obterSitePorId(id);
  if (!atual) {
    throw new Error('Site original não encontrado.');
  }

  const existentes = await listarSites();
  const baseSlug = normalizarSlug(`${atual.slug}-copia`).slice(0, 34) || 'site-copia';
  let candidato = baseSlug;
  let contador = 2;
  while (
    !validarSlug(candidato).valido ||
    existentes.some((s) => s.slug === candidato)
  ) {
    candidato = normalizarSlug(`${baseSlug.slice(0, 34)}-${contador}`);
    contador += 1;
    if (contador > 999) {
      throw new Error('Não foi possível gerar um slug único para a cópia.');
    }
  }

  const configCopia = clonarConfig(atual.config);
  const sufixo = ' (Cópia)';
  configCopia.nomeNegocio =
    configCopia.nomeNegocio.length + sufixo.length <= 120
      ? `${configCopia.nomeNegocio}${sufixo}`
      : configCopia.nomeNegocio;

  const criado = await criarSite({
    cliente_id: atual.cliente_id,
    slug: candidato,
    template_id: atual.template_id,
    template_version: atual.template_version,
    config: configCopia,
    publicado: false,
  });

  if (appMode === 'supabase') {
    const configComImagensCopiadas = await duplicarImagensStorageParaNovoSite(
      criado.config,
      criado.id,
    );
    return editarSite(criado.id, { config: configComImagensCopiadas });
  }

  return criado;
}

export async function excluirSite(id: string): Promise<void> {
  if (appMode === 'local') {
    const atuais = lerSitesLocais();
    salvarSitesLocais(atuais.filter((s) => s.id !== id));
    removerAgendamentosDoSiteLocal(id);
    removerProfissionaisDoSiteLocal(id);
    return;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  await limparPastaImagensSiteStorage(id);

  const { error } = await supabase.from('sites_gerados').delete().eq('id', id);
  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível excluir o site.'),
    );
  }
}

export function removerSitesDoClienteLocal(clienteId: string): void {
  if (appMode !== 'local') return;
  const atuais = lerSitesLocais();
  const removidos = atuais.filter((s) => s.cliente_id === clienteId);
  const filtrados = atuais.filter((s) => s.cliente_id !== clienteId);
  if (filtrados.length !== atuais.length) {
    salvarSitesLocais(filtrados);
    for (const site of removidos) {
      removerAgendamentosDoSiteLocal(site.id);
      removerProfissionaisDoSiteLocal(site.id);
    }
  }
}

export async function obterSitePublico(slugBruto: string): Promise<SitePublicoResultado> {
  const slug = normalizarSlug(slugBruto);
  if (!validarSlug(slug).valido) {
    return { encontrado: false, suspenso: false };
  }

  if (appMode === 'local') {
    const lista = lerSitesLocais();
    const encontrado = lista.find((s) => s.slug === slug && s.publicado === true);
    if (!encontrado) {
      return { encontrado: false, suspenso: false };
    }

    if (verificarClienteSuspensoLocal(encontrado.cliente_id)) {
      return { encontrado: true, suspenso: true };
    }

    const cfgParsed = SiteConfigSchema.safeParse(encontrado.config);
    if (!cfgParsed.success) {
      return { encontrado: false, suspenso: false };
    }

    const profissionais = await listarProfissionaisPublico({ siteId: encontrado.id });

    return {
      encontrado: true,
      suspenso: false,
      site_id: encontrado.id,
      template_id: encontrado.template_id,
      template_version: encontrado.template_version,
      config: cfgParsed.data,
      profissionais,
    };
  }

  if (!supabase) {
    return { encontrado: false, suspenso: false };
  }

  const { data, error } = await supabase.rpc('get_site_publico', { _slug: slug });
  if (error) {
    registrarErroSeguro('get_site_publico', error);
    return { encontrado: false, suspenso: false };
  }

  const rows = Array.isArray(data) ? data : [];
  if (rows.length === 0) {
    return { encontrado: false, suspenso: false };
  }

  const row = rows[0] as {
    site_id?: string;
    template_id?: string;
    template_version?: number;
    cliente_status?: string;
    config?: unknown;
  };

  if (row.cliente_status === 'suspenso') {
    return { encontrado: true, suspenso: true };
  }

  if (row.cliente_status !== 'ativo') {
    return { encontrado: false, suspenso: false };
  }

  const tplCheck = z
    .enum(TEMPLATE_IDS as [TemplateId, ...TemplateId[]])
    .safeParse(row.template_id);
  const cfgCheck = SiteConfigSchema.safeParse(row.config);

  if (!tplCheck.success || !cfgCheck.success) {
    registrarErroSeguro('site_publico_schema_invalido', cfgCheck.error);
    return { encontrado: false, suspenso: false };
  }

  const profissionais = await listarProfissionaisPublico({ slug });

  return {
    encontrado: true,
    suspenso: false,
    site_id: typeof row.site_id === 'string' ? row.site_id : undefined,
    template_id: tplCheck.data,
    template_version: Number(row.template_version) || 1,
    config: cfgCheck.data,
    profissionais,
  };
}
