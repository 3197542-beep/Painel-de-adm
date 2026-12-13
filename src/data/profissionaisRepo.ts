import {
  DATA_IMAGE_SEGURA_REGEX,
  STORAGE_PATH_SEGURO_REGEX,
  calcularBytesTotaisImagensSite,
  estimarBytesDataUrl,
  excluirImagemStorage,
  MAX_TOTAL_SITE_IMAGENS_BYTES,
} from '../lib/midia';
import { obterMensagemErroSegura, registrarErroSeguro } from '../lib/metricas';
import { appMode, supabase } from '../lib/supabase';
import {
  ProfissionalArmazenadoSchema,
  ProfissionalInputSchema,
  ProfissionalPublicoSchema,
  SiteConfigSchema,
  criarHorariosProfissionalPadrao,
  normalizarSlug,
  validarSlug,
} from '../sites/schema';
import type {
  Agendamento,
  Profissional,
  ProfissionalInput,
  ProfissionalPublico,
  ProfissionalPublicoServicoOverride,
  SiteConfig,
  SiteGerado,
} from '../sites/types';

const STORAGE_PROFISSIONAIS_KEY = 'visaoweb:profissionais';
const STORAGE_SITES_KEY = 'visaoweb:sites';
const STORAGE_AGENDAMENTOS_KEY = 'visaoweb:agendamentos';

export const ERRO_EXCLUSAO_COM_FUTUROS =
  'Há agendamentos futuros; desative ou remarque antes';

function gerarIdUuidLocal(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `prof-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function gerarCodigoPublico(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    return `eq-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  }
  return `eq-${Math.random().toString(36).slice(2, 10)}`;
}

export function lerProfissionaisLocais(): Profissional[] {
  try {
    const bruto = localStorage.getItem(STORAGE_PROFISSIONAIS_KEY);
    if (!bruto) return [];
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return [];
    const validos: Profissional[] = [];
    for (const item of parsed) {
      const res = ProfissionalArmazenadoSchema.safeParse(item);
      if (res.success) {
        validos.push(res.data);
      } else {
        registrarErroSeguro('localStorage_profissional_invalido', res.error);
      }
    }
    return validos;
  } catch (err) {
    registrarErroSeguro('localStorage_profissionais_corrompido', err);
    return [];
  }
}

function salvarProfissionaisLocais(lista: Profissional[]): void {
  try {
    localStorage.setItem(STORAGE_PROFISSIONAIS_KEY, JSON.stringify(lista));
  } catch (err) {
    throw new Error(
      obterMensagemErroSegura(err, 'Não foi possível salvar os profissionais no navegador.'),
    );
  }
}

function lerSiteLocalPorId(siteId: string): SiteGerado | null {
  try {
    const bruto = localStorage.getItem(STORAGE_SITES_KEY);
    if (!bruto) return null;
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return null;
    const encontrado = parsed.find(
      (item) => typeof item === 'object' && item !== null && (item as { id?: string }).id === siteId,
    ) as SiteGerado | undefined;
    if (!encontrado) return null;
    const cfgParsed = SiteConfigSchema.safeParse(encontrado.config);
    if (!cfgParsed.success) return null;
    return { ...encontrado, config: cfgParsed.data };
  } catch {
    return null;
  }
}

function lerAgendamentosSiteLocal(siteId: string): Agendamento[] {
  try {
    const bruto = localStorage.getItem(STORAGE_AGENDAMENTOS_KEY);
    if (!bruto) return [];
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Agendamento =>
        typeof item === 'object' &&
        item !== null &&
        (item as { site_id?: string }).site_id === siteId,
    );
  } catch {
    return [];
  }
}

/**
 * Sincroniza uma projeção pública segura (somente ativas e não excluídas, sem comissões nem ID interno)
 * para `site.config.agenda.profissionais` no modo local para compatibilidade com renderização síncrona.
 */
function sincronizarProjecaoSiteLocal(siteId: string, equipeSite: Profissional[]): void {
  try {
    const bruto = localStorage.getItem(STORAGE_SITES_KEY);
    if (!bruto) return;
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return;
    const idx = parsed.findIndex(
      (item) => typeof item === 'object' && item !== null && (item as { id?: string }).id === siteId,
    );
    if (idx === -1) return;
    const atual = parsed[idx] as SiteGerado;
    const ativas = equipeSite
      .filter((p) => p.site_id === siteId && p.ativo && !p.excluido_em)
      .sort((a, b) => a.ordem - b.ordem);

    const projecao = ativas.map((p) => ({
      id: p.codigo_publico,
      nome: p.nome,
      especialidade: p.especialidade || '',
      foto: p.foto_path || undefined,
      fotoAlt: p.foto_alt || undefined,
    }));

    const configAtualizada: SiteConfig = {
      ...atual.config,
      agenda: {
        ativa: atual.config.agenda?.ativa ?? false,
        passo_min: atual.config.agenda?.passo_min ?? 10,
        intervalo_entre_min: atual.config.agenda?.intervalo_entre_min ?? 0,
        antecedencia_min: atual.config.agenda?.antecedencia_min ?? 60,
        limite_dias: atual.config.agenda?.limite_dias ?? 30,
        pausas: atual.config.agenda?.pausas ?? [],
        dias_bloqueados: atual.config.agenda?.dias_bloqueados ?? [],
        profissionais: projecao,
      },
    };

    const proximos = [...parsed];
    proximos[idx] = {
      ...atual,
      config: configAtualizada,
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_SITES_KEY, JSON.stringify(proximos));
  } catch {
    // Não interrompe operação principal caso projeção falhe
  }
}

/**
 * Migra de forma idempotente (apenas 1x quando o site ainda tem 0 registros no repositório,
 * incluindo excluídos) os profissionais legados gravados em `site.config.agenda.profissionais`.
 */
export function garantirSeedLegadoLocal(site: SiteGerado): Profissional[] {
  const todos = lerProfissionaisLocais();
  const existentes = todos.filter((p) => p.site_id === site.id);
  if (existentes.length > 0) {
    return existentes;
  }

  const legado = site.config.agenda?.profissionais ?? [];
  if (legado.length === 0) {
    return [];
  }

  const agora = new Date().toISOString();
  const todosServicosIds = site.config.servicos.map((s) => s.id);
  const criados: Profissional[] = legado.map((lp, idx) => ({
    id: gerarIdUuidLocal(),
    site_id: site.id,
    codigo_publico: lp.id || gerarCodigoPublico(),
    nome: lp.nome,
    especialidade: (lp.especialidade ?? '').slice(0, 60),
    foto_path: lp.foto ?? '',
    foto_alt: lp.foto ? lp.fotoAlt || `Foto de ${lp.nome}` : '',
    ativo: true,
    ordem: idx,
    horarios: criarHorariosProfissionalPadrao(site.config.horarios),
    comissao_percent: 0,
    servicos: todosServicosIds.map((servico_id) => ({
      servico_id,
      duracao_min: null,
      preco: null,
      comissao_percent: null,
    })),
    excluido_em: null,
    created_at: agora,
    updated_at: agora,
  }));

  salvarProfissionaisLocais([...todos, ...criados]);
  return criados;
}

export function paraProfissionalPublico(prof: Profissional): ProfissionalPublico {
  const overrides: Record<string, ProfissionalPublicoServicoOverride> = {};
  for (const v of prof.servicos) {
    if (v.duracao_min !== null || v.preco !== null) {
      overrides[v.servico_id] = {
        duracao_min: v.duracao_min,
        preco: v.preco,
      };
    }
  }
  return {
    codigo: prof.codigo_publico,
    nome: prof.nome,
    especialidade: prof.especialidade,
    foto: prof.foto_path || undefined,
    fotoAlt: prof.foto_path ? prof.foto_alt || `Foto de ${prof.nome}` : undefined,
    ordem: prof.ordem,
    servicos_ids: prof.servicos.map((v) => v.servico_id),
    servicos_override: Object.keys(overrides).length > 0 ? overrides : undefined,
  };
}

function validarFotoTamanhoSiteLocal(
  site: SiteGerado,
  equipeSite: Profissional[],
  novaFotoPath: string,
  fotoAnteriorPath?: string | null,
): void {
  if (!novaFotoPath || novaFotoPath === fotoAnteriorPath) return;
  const fotosExtras = equipeSite
    .filter((p) => !p.excluido_em && p.foto_path && p.foto_path !== fotoAnteriorPath)
    .map((p) => p.foto_path);
  fotosExtras.push(novaFotoPath);

  const totalBytes = calcularBytesTotaisImagensSite(site.config, undefined, fotosExtras);
  if (totalBytes > MAX_TOTAL_SITE_IMAGENS_BYTES) {
    throw new Error('O total de fotos do site (incluindo equipe) excede o limite de 2 MB.');
  }
  if (DATA_IMAGE_SEGURA_REGEX.test(novaFotoPath)) {
    const bytesFoto = estimarBytesDataUrl(novaFotoPath);
    if (bytesFoto > 300 * 1024) {
      throw new Error('A foto da profissional excede o limite individual de 250 KB.');
    }
  }
}

export async function listarProfissionaisPorSite(
  siteId: string,
  opcoes?: { incluirExcluidos?: boolean },
): Promise<Profissional[]> {
  const incluirExcluidos = Boolean(opcoes?.incluirExcluidos);

  if (appMode === 'local') {
    const site = lerSiteLocalPorId(siteId);
    const lista = site
      ? garantirSeedLegadoLocal(site)
      : lerProfissionaisLocais().filter((p) => p.site_id === siteId);

    return lista
      .filter((p) => incluirExcluidos || !p.excluido_em)
      .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('admin_listar_profissionais', {
    _site_id: siteId,
    _incluir_excluidos: incluirExcluidos,
  });

  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível carregar a equipe do site.'),
    );
  }

  const rows = Array.isArray(data) ? data : [];
  const validos: Profissional[] = [];
  for (const row of rows) {
    const parsed = ProfissionalArmazenadoSchema.safeParse(row);
    if (parsed.success) {
      validos.push(parsed.data);
    }
  }
  return validos.sort((a, b) => a.ordem - b.ordem);
}

export async function listarProfissionaisPublico(params: {
  slug?: string;
  siteId?: string;
}): Promise<ProfissionalPublico[]> {
  if (appMode === 'local') {
    let site: SiteGerado | null = null;
    try {
      const bruto = localStorage.getItem(STORAGE_SITES_KEY);
      if (bruto) {
        const parsed: unknown = JSON.parse(bruto);
        if (Array.isArray(parsed)) {
          const slugAlvo = params.slug ? normalizarSlug(params.slug) : null;
          const found = parsed.find((item) => {
            if (typeof item !== 'object' || item === null) return false;
            const obj = item as { id?: string; slug?: string };
            if (params.siteId && obj.id === params.siteId) return true;
            if (slugAlvo && obj.slug === slugAlvo) return true;
            return false;
          }) as SiteGerado | undefined;
          if (found) {
            const cfg = SiteConfigSchema.safeParse(found.config);
            if (cfg.success) site = { ...found, config: cfg.data };
          }
        }
      }
    } catch {
      site = null;
    }

    if (!site || !site.publicado) return [];
    const lista = garantirSeedLegadoLocal(site);
    return lista
      .filter((p) => p.ativo && !p.excluido_em)
      .sort((a, b) => a.ordem - b.ordem)
      .map(paraProfissionalPublico);
  }

  if (!supabase || !params.slug) return [];
  const slugLimpo = normalizarSlug(params.slug);
  if (!validarSlug(slugLimpo).valido) return [];

  const { data, error } = await supabase.rpc('get_equipe_publica', {
    _slug: slugLimpo,
  });

  if (error) {
    registrarErroSeguro('get_equipe_publica', error);
    return [];
  }

  const rows = Array.isArray(data) ? data : [];
  const validos: ProfissionalPublico[] = [];
  for (const row of rows) {
    const parsed = ProfissionalPublicoSchema.safeParse(row);
    if (parsed.success) {
      validos.push(parsed.data);
    }
  }
  return validos.sort((a, b) => a.ordem - b.ordem);
}

export async function criarProfissional(dados: ProfissionalInput): Promise<Profissional> {
  const parsed = ProfissionalInputSchema.safeParse(dados);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Dados da profissional inválidos.');
  }
  const limpo = parsed.data;

  if (appMode === 'local') {
    const site = lerSiteLocalPorId(limpo.site_id);
    if (!site) {
      throw new Error('Site não encontrado.');
    }

    const todos = lerProfissionaisLocais();
    const equipeSite = todos.filter((p) => p.site_id === site.id);

    // Garante que apenas serviços existentes neste site sejam vinculados
    const servicosSiteIds = new Set(site.config.servicos.map((s) => s.id));
    for (const v of limpo.servicos) {
      if (!servicosSiteIds.has(v.servico_id)) {
        throw new Error('Um ou mais serviços vinculados não pertencem a este site.');
      }
    }

    validarFotoTamanhoSiteLocal(site, equipeSite, limpo.foto_path, null);

    const agora = new Date().toISOString();
    const maxOrdem = equipeSite.reduce((acc, p) => Math.max(acc, p.ordem), -1);
    const novo: Profissional = {
      id: gerarIdUuidLocal(),
      site_id: site.id,
      codigo_publico: gerarCodigoPublico(),
      nome: limpo.nome,
      especialidade: limpo.especialidade,
      foto_path: limpo.foto_path,
      foto_alt: limpo.foto_path ? limpo.foto_alt : '',
      ativo: limpo.ativo,
      ordem: dados.ordem !== undefined ? limpo.ordem : maxOrdem + 1,
      horarios: limpo.horarios,
      comissao_percent: limpo.comissao_percent,
      servicos: limpo.servicos,
      excluido_em: null,
      created_at: agora,
      updated_at: agora,
    };

    const proximos = [...todos, novo];
    salvarProfissionaisLocais(proximos);
    sincronizarProjecaoSiteLocal(site.id, proximos);
    return novo;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('admin_salvar_profissional', {
    _id: null,
    _site_id: limpo.site_id,
    _nome: limpo.nome,
    _especialidade: limpo.especialidade,
    _foto_path: limpo.foto_path,
    _foto_alt: limpo.foto_path ? limpo.foto_alt : '',
    _ativo: limpo.ativo,
    _ordem: limpo.ordem,
    _horarios: limpo.horarios,
    _comissao_percent: limpo.comissao_percent,
    _servicos: limpo.servicos,
  });

  if (error || !data) {
    throw new Error(
      (error as { message?: string } | null)?.message ||
        obterMensagemErroSegura(error, 'Não foi possível adicionar a profissional.'),
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return ProfissionalArmazenadoSchema.parse(row);
}

export async function atualizarProfissional(
  id: string,
  siteId: string,
  dados: Partial<ProfissionalInput>,
): Promise<Profissional> {
  if (appMode === 'local') {
    const todos = lerProfissionaisLocais();
    const idx = todos.findIndex((p) => p.id === id);
    if (idx === -1) {
      throw new Error('Profissional não encontrada.');
    }
    const atual = todos[idx];
    if (atual.site_id !== siteId) {
      throw new Error('Acesso negado: a profissional pertence a outro site.');
    }
    if (atual.excluido_em) {
      throw new Error('Profissional já excluída.');
    }

    const site = lerSiteLocalPorId(siteId);
    if (!site) {
      throw new Error('Site não encontrado.');
    }

    const candidato: ProfissionalInput = {
      site_id: siteId,
      nome: dados.nome ?? atual.nome,
      especialidade: dados.especialidade ?? atual.especialidade,
      foto_path: dados.foto_path ?? atual.foto_path,
      foto_alt: dados.foto_alt ?? atual.foto_alt,
      ativo: dados.ativo ?? atual.ativo,
      ordem: dados.ordem ?? atual.ordem,
      horarios: dados.horarios ?? atual.horarios,
      comissao_percent: dados.comissao_percent ?? atual.comissao_percent,
      servicos: dados.servicos ?? atual.servicos,
    };

    const parsed = ProfissionalInputSchema.safeParse(candidato);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Dados inválidos.');
    }
    const limpo = parsed.data;

    const servicosSiteIds = new Set(site.config.servicos.map((s) => s.id));
    for (const v of limpo.servicos) {
      if (!servicosSiteIds.has(v.servico_id)) {
        throw new Error('Um ou mais serviços vinculados não pertencem a este site.');
      }
    }

    const equipeSite = todos.filter((p) => p.site_id === siteId);
    validarFotoTamanhoSiteLocal(site, equipeSite, limpo.foto_path, atual.foto_path);

    const atualizado: Profissional = {
      ...atual,
      nome: limpo.nome,
      especialidade: limpo.especialidade,
      foto_path: limpo.foto_path,
      foto_alt: limpo.foto_path ? limpo.foto_alt : '',
      ativo: limpo.ativo,
      ordem: limpo.ordem,
      horarios: limpo.horarios,
      comissao_percent: limpo.comissao_percent,
      servicos: limpo.servicos,
      updated_at: new Date().toISOString(),
    };

    const proximos = [...todos];
    proximos[idx] = atualizado;
    salvarProfissionaisLocais(proximos);
    sincronizarProjecaoSiteLocal(siteId, proximos);
    return atualizado;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const lista = await listarProfissionaisPorSite(siteId, { incluirExcluidos: false });
  const atual = lista.find((p) => p.id === id);
  if (!atual) {
    throw new Error('Profissional não encontrada ou pertence a outro site.');
  }

  const candidato: ProfissionalInput = {
    site_id: siteId,
    nome: dados.nome ?? atual.nome,
    especialidade: dados.especialidade ?? atual.especialidade,
    foto_path: dados.foto_path ?? atual.foto_path,
    foto_alt: dados.foto_alt ?? atual.foto_alt,
    ativo: dados.ativo ?? atual.ativo,
    ordem: dados.ordem ?? atual.ordem,
    horarios: dados.horarios ?? atual.horarios,
    comissao_percent: dados.comissao_percent ?? atual.comissao_percent,
    servicos: dados.servicos ?? atual.servicos,
  };

  const parsed = ProfissionalInputSchema.safeParse(candidato);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Dados inválidos.');
  }
  const limpo = parsed.data;

  const { data, error } = await supabase.rpc('admin_salvar_profissional', {
    _id: id,
    _site_id: siteId,
    _nome: limpo.nome,
    _especialidade: limpo.especialidade,
    _foto_path: limpo.foto_path,
    _foto_alt: limpo.foto_path ? limpo.foto_alt : '',
    _ativo: limpo.ativo,
    _ordem: limpo.ordem,
    _horarios: limpo.horarios,
    _comissao_percent: limpo.comissao_percent,
    _servicos: limpo.servicos,
  });

  if (error || !data) {
    throw new Error(
      (error as { message?: string } | null)?.message ||
        obterMensagemErroSegura(error, 'Não foi possível atualizar a profissional.'),
    );
  }

  if (
    atual.foto_path &&
    atual.foto_path !== limpo.foto_path &&
    STORAGE_PATH_SEGURO_REGEX.test(atual.foto_path)
  ) {
    void excluirImagemStorage(atual.foto_path);
  }

  const row = Array.isArray(data) ? data[0] : data;
  return ProfissionalArmazenadoSchema.parse(row);
}

export async function alternarAtivoProfissional(
  id: string,
  siteId: string,
  ativo: boolean,
): Promise<Profissional> {
  return atualizarProfissional(id, siteId, { ativo });
}

export async function reordenarProfissionais(
  siteId: string,
  idsOrdenados: string[],
): Promise<Profissional[]> {
  if (appMode === 'local') {
    const todos = lerProfissionaisLocais();
    const mapaOrdem = new Map(idsOrdenados.map((pid, idx) => [pid, idx]));
    const agora = new Date().toISOString();

    const proximos = todos.map((p) => {
      if (p.site_id !== siteId || p.excluido_em) return p;
      const novaOrdem = mapaOrdem.get(p.id);
      if (novaOrdem === undefined) return p;
      return { ...p, ordem: novaOrdem, updated_at: agora };
    });

    salvarProfissionaisLocais(proximos);
    sincronizarProjecaoSiteLocal(siteId, proximos);
    return proximos
      .filter((p) => p.site_id === siteId && !p.excluido_em)
      .sort((a, b) => a.ordem - b.ordem);
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { error } = await supabase.rpc('admin_reordenar_profissionais', {
    _site_id: siteId,
    _ids_ordenados: idsOrdenados,
  });

  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível reordenar a equipe.'),
    );
  }

  return listarProfissionaisPorSite(siteId);
}

/**
 * Soft delete: bloqueia se houver agendamentos futuros não cancelados;
 * caso contrário grava `excluido_em` preservando todo o histórico e comissões.
 */
export async function excluirProfissional(
  id: string,
  siteId: string,
  agora: Date = new Date(),
): Promise<Profissional> {
  if (appMode === 'local') {
    const todos = lerProfissionaisLocais();
    const idx = todos.findIndex((p) => p.id === id);
    if (idx === -1) {
      throw new Error('Profissional não encontrada.');
    }
    const atual = todos[idx];
    if (atual.site_id !== siteId) {
      throw new Error('Acesso negado: a profissional pertence a outro site.');
    }
    if (atual.excluido_em) {
      return atual;
    }

    const ags = lerAgendamentosSiteLocal(siteId);
    const agoraMs = agora.getTime();
    const temFuturo = ags.some(
      (ag) =>
        ag.status !== 'cancelado' &&
        (ag.profissional_id === atual.id || ag.profissional_id === atual.codigo_publico) &&
        new Date(ag.fim).getTime() > agoraMs,
    );

    if (temFuturo) {
      throw new Error(ERRO_EXCLUSAO_COM_FUTUROS);
    }

    const atualizado: Profissional = {
      ...atual,
      ativo: false,
      excluido_em: agora.toISOString(),
      updated_at: agora.toISOString(),
    };

    const proximos = [...todos];
    proximos[idx] = atualizado;
    salvarProfissionaisLocais(proximos);
    sincronizarProjecaoSiteLocal(siteId, proximos);
    return atualizado;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('admin_excluir_profissional', {
    _id: id,
    _site_id: siteId,
  });

  if (error || !data) {
    const msg = String((error as { message?: string } | null)?.message ?? '');
    if (msg.includes('agendamentos futuros')) {
      throw new Error(ERRO_EXCLUSAO_COM_FUTUROS);
    }
    throw new Error(
      msg || obterMensagemErroSegura(error, 'Não foi possível excluir a profissional.'),
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return ProfissionalArmazenadoSchema.parse(row);
}

export function obterProximoAgendamentoPorProfissional(
  agendamentos: Agendamento[],
  profissional: Pick<Profissional, 'id' | 'codigo_publico'>,
  agora: Date = new Date(),
): Agendamento | null {
  const agoraMs = agora.getTime();
  const futuros = agendamentos
    .filter(
      (ag) =>
        ag.status === 'confirmado' &&
        (ag.profissional_id === profissional.id ||
          ag.profissional_id === profissional.codigo_publico) &&
        new Date(ag.fim).getTime() > agoraMs,
    )
    .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  return futuros[0] ?? null;
}

export function removerProfissionaisDoSiteLocal(siteId: string): void {
  if (appMode !== 'local') return;
  const atuais = lerProfissionaisLocais();
  const filtrados = atuais.filter((p) => p.site_id !== siteId);
  if (filtrados.length !== atuais.length) {
    salvarProfissionaisLocais(filtrados);
  }
}

export function limparProfissionaisLocais(): void {
  if (appMode !== 'local') return;
  try {
    localStorage.removeItem(STORAGE_PROFISSIONAIS_KEY);
  } catch {
    // Ignora erro local
  }
}
