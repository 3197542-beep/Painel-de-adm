import { z } from 'zod';
import {
  AGENDA_CONFIG_PADRAO,
  calcularDuracaoTotalMin,
  calcularFim,
  clampDuracaoMin,
  diffDiasCalendario,
  obterExpedienteParaData,
  obterPartesSaoPaulo,
  parseHoraParaMinutos,
  somarDiasIso,
  spParaUtcDate,
  temConflito,
} from '../lib/agenda';
import { extrairDigitos, obterMensagemErroSegura, registrarErroSeguro } from '../lib/metricas';
import { appMode, supabase } from '../lib/supabase';
import { SiteConfigSchema, normalizarSlug, validarSlug } from '../sites/schema';
import type {
  Agendamento,
  AgendamentoServicoSnapshot,
  AgendamentoStatus,
  HorarioLivreSlot,
  SiteAgendaConfig,
  SiteGerado,
} from '../sites/types';

const STORAGE_AGENDAMENTOS_KEY = 'visaoweb:agendamentos';
const STORAGE_SITES_KEY = 'visaoweb:sites';
const STORAGE_CLIENTES_KEY = 'visaoweb:clientes';

const AgendamentoSnapshotSchema = z.object({
  id: z.string().min(1).max(60),
  nome: z.string().min(1).max(120),
  duracao_min: z.coerce.number().int().min(5).max(480),
  intervalo_min: z.coerce.number().int().min(0).max(30).optional().default(0),
  preco: z.union([z.number().finite().min(0).max(100_000_000), z.null()]).optional().default(null),
});

const AgendamentoArmazenadoSchema = z.object({
  id: z.string().min(1).max(100),
  site_id: z.string().min(1).max(100),
  profissional_id: z.string().nullable().optional().default(null),
  profissional_nome: z.string().nullable().optional().default(null),
  nome_cliente: z.string().min(1).max(80),
  telefone: z.string().min(10).max(15),
  servicos: z.array(AgendamentoSnapshotSchema).min(1).max(12),
  duracao_total_min: z.coerce.number().int().min(5).max(2000),
  preco_total: z.coerce.number().finite().min(0).max(1_000_000_000).default(0),
  inicio: z.string().min(1),
  fim: z.string().min(1),
  status: z.enum(['confirmado', 'cancelado', 'concluido', 'faltou']),
  observacao: z.string().max(200).optional().default(''),
  token_hash: z.string().nullable().optional().default(null),
  created_at: z.string().min(1),
});

const bookingQueues = new Map<string, Promise<unknown>>();

function withBookingLock<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
  const anterior = bookingQueues.get(lockKey) ?? Promise.resolve();
  const proximo = anterior.catch(() => undefined).then(task);
  bookingQueues.set(lockKey, proximo);
  return proximo.finally(() => {
    if (bookingQueues.get(lockKey) === proximo) {
      bookingQueues.delete(lockKey);
    }
  });
}

function gerarIdLocal(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ag-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function gerarCodigoSecreto(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`.toUpperCase();
}

export async function hashCodigoSecreto(codigo: string): Promise<string> {
  const limpo = String(codigo ?? '').trim().toUpperCase();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(limpo);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback determinístico caso crypto.subtle não exista no ambiente
  let h1 = 0x811c9dc5;
  for (let i = 0; i < limpo.length; i++) {
    h1 ^= limpo.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fb-${(h1 >>> 0).toString(16).padStart(8, '0')}-${limpo.length}`;
}

function lerAgendamentosLocais(): Agendamento[] {
  try {
    const bruto = localStorage.getItem(STORAGE_AGENDAMENTOS_KEY);
    if (!bruto) return [];
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return [];
    const validos: Agendamento[] = [];
    for (const item of parsed) {
      const res = AgendamentoArmazenadoSchema.safeParse(item);
      if (res.success) {
        validos.push(res.data);
      } else {
        registrarErroSeguro('localStorage_agendamento_invalido', res.error);
      }
    }
    return validos;
  } catch (err) {
    registrarErroSeguro('localStorage_agendamentos_corrompido', err);
    return [];
  }
}

function salvarAgendamentosLocais(lista: Agendamento[]): void {
  try {
    localStorage.setItem(STORAGE_AGENDAMENTOS_KEY, JSON.stringify(lista));
  } catch (err) {
    throw new Error(
      obterMensagemErroSegura(err, 'Não foi possível salvar os agendamentos no navegador.'),
    );
  }
}

function buscarSiteLocalPorSlugOuId(params: { slug?: string; siteId?: string }): SiteGerado | null {
  try {
    const bruto = localStorage.getItem(STORAGE_SITES_KEY);
    if (!bruto) return null;
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return null;
    const slugAlvo = params.slug ? normalizarSlug(params.slug) : null;
    const encontrado = parsed.find((item) => {
      if (typeof item !== 'object' || item === null) return false;
      const obj = item as { id?: string; slug?: string };
      if (params.siteId && obj.id === params.siteId) return true;
      if (slugAlvo && obj.slug === slugAlvo) return true;
      return false;
    }) as SiteGerado | undefined;
    if (!encontrado) return null;
    const cfgCheck = SiteConfigSchema.safeParse(encontrado.config);
    if (!cfgCheck.success) return null;
    return { ...encontrado, config: cfgCheck.data };
  } catch {
    return null;
  }
}

function clienteEstaAtivoLocal(clienteId: string): 'ativo' | 'suspenso' | 'desconhecido' {
  try {
    const bruto = localStorage.getItem(STORAGE_CLIENTES_KEY);
    if (!bruto) return 'desconhecido';
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return 'desconhecido';
    const cli = parsed.find(
      (item) => typeof item === 'object' && item !== null && (item as { id?: string }).id === clienteId,
    ) as { status?: string } | undefined;
    if (!cli) return 'desconhecido';
    return cli.status === 'suspenso' ? 'suspenso' : 'ativo';
  } catch {
    return 'desconhecido';
  }
}

function obterAgendaConfig(site: SiteGerado): SiteAgendaConfig {
  return {
    ...AGENDA_CONFIG_PADRAO,
    ...(site.config.agenda ?? {}),
  };
}

function normalizarTelefoneAgendamento(telefoneBruto: string): string {
  const digitos = extrairDigitos(telefoneBruto);
  const semDdi =
    digitos.startsWith('55') && (digitos.length === 12 || digitos.length === 13)
      ? digitos.slice(2)
      : digitos;
  if (semDdi.length !== 10 && semDdi.length !== 11) {
    throw new Error('Informe um WhatsApp válido com DDD (10 ou 11 dígitos).');
  }
  return semDdi;
}

function normalizarNomeCliente(nomeBruto: string): string {
  const limpo = String(nomeBruto ?? '').trim();
  if (!limpo) throw new Error('Informe seu nome para confirmar o agendamento.');
  if (limpo.length > 80) throw new Error('O nome deve ter no máximo 80 caracteres.');
  return limpo;
}

function resolverServicosSnapshot(
  site: SiteGerado,
  servicoIds: string[],
  intervaloEntreMin: number,
): {
  snapshots: AgendamentoServicoSnapshot[];
  duracaoTotalMin: number;
  precoTotal: number;
} {
  if (!Array.isArray(servicoIds) || servicoIds.length === 0) {
    throw new Error('Selecione pelo menos um serviço.');
  }
  const unicos = Array.from(new Set(servicoIds.map((id) => String(id).trim()).filter(Boolean)));
  if (unicos.length === 0) {
    throw new Error('Selecione pelo menos um serviço.');
  }

  const snapshots: AgendamentoServicoSnapshot[] = [];
  for (const id of unicos) {
    const srv = site.config.servicos.find((s) => s.id === id);
    if (!srv) {
      throw new Error('Um ou mais serviços selecionados não existem neste site.');
    }
    snapshots.push({
      id: srv.id,
      nome: srv.nome,
      duracao_min: clampDuracaoMin(srv.duracao_min, 30),
      intervalo_min: Math.max(0, Math.min(30, Math.trunc(Number(srv.intervalo_min ?? 0)))),
      preco: srv.preco ?? null,
    });
  }

  const duracaoTotalMin = calcularDuracaoTotalMin(snapshots, intervaloEntreMin);
  const precoTotal =
    Math.round(
      snapshots.reduce((acc, s) => acc + (typeof s.preco === 'number' ? s.preco : 0), 0) * 100,
    ) / 100;

  return { snapshots, duracaoTotalMin, precoTotal };
}

function validarJanelaExpedienteEPausas(params: {
  site: SiteGerado;
  agendaCfg: SiteAgendaConfig;
  inicio: Date;
  fim: Date;
  agora: Date;
  exigirAntecedencia?: boolean;
}): void {
  const { site, agendaCfg, inicio, fim, agora, exigirAntecedencia = true } = params;
  const spIni = obterPartesSaoPaulo(inicio);
  const spFim = obterPartesSaoPaulo(fim);
  const hojeSP = obterPartesSaoPaulo(agora).dataIso;

  if (exigirAntecedencia) {
    const diffDias = diffDiasCalendario(spIni.dataIso, hojeSP);
    if (!Number.isFinite(diffDias) || diffDias < 0 || diffDias > agendaCfg.limite_dias) {
      throw new Error(`Agendamentos disponíveis apenas para os próximos ${agendaCfg.limite_dias} dia(s).`);
    }

    const minPermitido = agora.getTime() + agendaCfg.antecedencia_min * 60_000;
    if (inicio.getTime() < minPermitido) {
      throw new Error(
        `Este horário exige antecedência mínima de ${agendaCfg.antecedencia_min} minuto(s).`,
      );
    }
  }

  const resolverJanelaDia = (dataBaseIso: string) => {
    if (agendaCfg.dias_bloqueados.includes(dataBaseIso)) return null;
    const exp = obterExpedienteParaData(site.config.horarios, dataBaseIso);
    if (!exp || !exp.aberto) return null;
    const aMin = parseHoraParaMinutos(exp.abre);
    const fMin = parseHoraParaMinutos(exp.fecha);
    if (aMin === null || fMin === null || fMin === aMin) return null;
    const ehVirada = fMin < aMin;
    const dataFim = ehVirada ? somarDiasIso(dataBaseIso, 1) : dataBaseIso;
    return {
      dataBaseIso,
      abreMin: aMin,
      ehVirada,
      expInicio: spParaUtcDate(dataBaseIso, exp.abre),
      expFim: spParaUtcDate(dataFim, exp.fecha),
    };
  };

  const janelaHoje = resolverJanelaDia(spIni.dataIso);
  let janelaAtiva =
    janelaHoje &&
    inicio.getTime() >= janelaHoje.expInicio.getTime() &&
    fim.getTime() <= janelaHoje.expFim.getTime()
      ? janelaHoje
      : null;

  if (!janelaAtiva) {
    const ontemIso = somarDiasIso(spIni.dataIso, -1);
    const janelaOntem = resolverJanelaDia(ontemIso);
    if (
      janelaOntem &&
      janelaOntem.ehVirada &&
      inicio.getTime() >= janelaOntem.expInicio.getTime() &&
      fim.getTime() <= janelaOntem.expFim.getTime()
    ) {
      janelaAtiva = janelaOntem;
    }
  }

  if (!janelaAtiva) {
    if (agendaCfg.dias_bloqueados.includes(spIni.dataIso)) {
      throw new Error('Não há atendimento nesta data (dia bloqueado).');
    }
    const exp = obterExpedienteParaData(site.config.horarios, spIni.dataIso);
    if (!exp || !exp.aberto) {
      throw new Error('O estabelecimento está fechado neste dia da semana.');
    }
    throw new Error('O serviço selecionado ultrapassa o horário de funcionamento.');
  }

  for (const p of agendaCfg.pausas) {
    const pIniMin = parseHoraParaMinutos(p.inicio);
    const pFimMin = parseHoraParaMinutos(p.fim);
    if (pIniMin !== null && pFimMin !== null && pFimMin !== pIniMin) {
      const dataIniPausa =
        janelaAtiva.ehVirada && pIniMin < janelaAtiva.abreMin
          ? somarDiasIso(janelaAtiva.dataBaseIso, 1)
          : janelaAtiva.dataBaseIso;
      const dataFimPausa =
        pFimMin < pIniMin ? somarDiasIso(dataIniPausa, 1) : dataIniPausa;
      const pIniUtc = spParaUtcDate(dataIniPausa, p.inicio);
      const pFimUtc = spParaUtcDate(dataFimPausa, p.fim);
      if (temConflito({ inicio, fim }, { inicio: pIniUtc, fim: pFimUtc })) {
        throw new Error('O horário selecionado invade o intervalo de pausa do estabelecimento.');
      }
    }
  }
}

export async function listarHorariosLivresPublico(params: {
  slug?: string;
  siteId?: string;
  data: string;
  servicoIds: string[];
  profissionalId?: string | null;
  agora?: Date;
}): Promise<HorarioLivreSlot[]> {
  if (appMode === 'local') {
    const site = buscarSiteLocalPorSlugOuId({ slug: params.slug, siteId: params.siteId });
    if (!site || !site.publicado) return [];
    if (clienteEstaAtivoLocal(site.cliente_id) === 'suspenso') return [];

    const agendaCfg = obterAgendaConfig(site);
    const { duracaoTotalMin } = resolverServicosSnapshot(
      site,
      params.servicoIds,
      agendaCfg.intervalo_entre_min,
    );
    const expediente = obterExpedienteParaData(site.config.horarios, params.data);
    const agendamentosSite = lerAgendamentosLocais().filter((ag) => ag.site_id === site.id);

    const { gerarHorariosLivres } = await import('../lib/agenda');
    return gerarHorariosLivres({
      data: params.data,
      duracaoTotal: duracaoTotalMin,
      expediente,
      pausas: agendaCfg.pausas,
      agendamentos: agendamentosSite,
      passo: agendaCfg.passo_min,
      antecedencia: agendaCfg.antecedencia_min,
      limiteDias: agendaCfg.limite_dias,
      bloqueios: agendaCfg.dias_bloqueados,
      profissionalId: params.profissionalId ?? null,
      agora: params.agora,
    });
  }

  if (!supabase || !params.slug) return [];
  const slugLimpo = normalizarSlug(params.slug);
  if (!validarSlug(slugLimpo).valido) return [];

  const { data, error } = await supabase.rpc('get_horarios_livres', {
    _slug: slugLimpo,
    _data: params.data,
    _servico_ids: params.servicoIds,
    _profissional_id: params.profissionalId ?? null,
  });

  if (error) {
    registrarErroSeguro('get_horarios_livres', error);
    return [];
  }

  const rows = Array.isArray(data) ? data : [];
  return rows.map((r: { hora: string; inicio: string; fim: string }) => ({
    hora: String(r.hora),
    inicioIso: String(r.inicio),
    fimIso: String(r.fim),
  }));
}

export async function criarAgendamentoPublico(params: {
  slug?: string;
  siteId?: string;
  servicoIds: string[];
  inicioIso: string;
  nomeCliente: string;
  telefone: string;
  profissionalId?: string | null;
  observacao?: string;
  agora?: Date;
}): Promise<{ agendamento: Agendamento; codigo_cancelamento: string }> {
  const nomeCliente = normalizarNomeCliente(params.nomeCliente);
  const telefone = normalizarTelefoneAgendamento(params.telefone);
  const observacao = String(params.observacao ?? '').trim().slice(0, 200);
  const inicioDate = new Date(params.inicioIso);
  if (Number.isNaN(inicioDate.getTime())) {
    throw new Error('Horário de início inválido.');
  }

  if (appMode === 'local') {
    const sitePre = buscarSiteLocalPorSlugOuId({ slug: params.slug, siteId: params.siteId });
    if (!sitePre) {
      throw new Error('Site não encontrado para agendamento.');
    }
    const profId = params.profissionalId ?? null;
    const lockKey = `${sitePre.id}:${profId ?? 'geral'}`;

    return withBookingLock(lockKey, async () => {
      const site = buscarSiteLocalPorSlugOuId({ siteId: sitePre.id });
      if (!site || !site.publicado) {
        throw new Error('Este site não está disponível para agendamentos no momento.');
      }
      if (clienteEstaAtivoLocal(site.cliente_id) === 'suspenso') {
        throw new Error('Site temporariamente suspenso. Entre em contato com o suporte.');
      }

      const agendaCfg = obterAgendaConfig(site);
      const { snapshots, duracaoTotalMin, precoTotal } = resolverServicosSnapshot(
        site,
        params.servicoIds,
        agendaCfg.intervalo_entre_min,
      );

      const agora = params.agora ? new Date(params.agora.getTime()) : new Date();
      const fimDate = calcularFim(inicioDate, duracaoTotalMin);

      validarJanelaExpedienteEPausas({
        site,
        agendaCfg,
        inicio: inicioDate,
        fim: fimDate,
        agora,
        exigirAntecedencia: true,
      });

      const todos = lerAgendamentosLocais();
      const doSite = todos.filter((ag) => ag.site_id === site.id && ag.status !== 'cancelado');

      // Limite de abuso: no máximo 3 agendamentos futuros ativos por telefone por site
      const futurosTelefone = doSite.filter(
        (ag) => ag.telefone === telefone && new Date(ag.fim).getTime() > agora.getTime(),
      );
      if (futurosTelefone.length >= 3) {
        throw new Error(
          'Limite de 3 agendamentos futuros ativos atingido para este telefone neste site.',
        );
      }

      // Trava contra sobreposição por site e profissional
      const conflito = doSite.some(
        (ag) =>
          (ag.profissional_id ?? null) === profId &&
          temConflito({ inicio: inicioDate, fim: fimDate }, ag),
      );
      if (conflito) {
        throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
      }

      const profObj = profId
        ? agendaCfg.profissionais.find((p) => p.id === profId) ?? null
        : null;

      const codigo = gerarCodigoSecreto();
      const tokenHash = await hashCodigoSecreto(codigo);

      const novo: Agendamento = {
        id: gerarIdLocal(),
        site_id: site.id,
        profissional_id: profId,
        profissional_nome: profObj?.nome ?? null,
        nome_cliente: nomeCliente,
        telefone,
        servicos: snapshots,
        duracao_total_min: duracaoTotalMin,
        preco_total: precoTotal,
        inicio: inicioDate.toISOString(),
        fim: fimDate.toISOString(),
        status: 'confirmado',
        observacao,
        token_hash: tokenHash,
        created_at: agora.toISOString(),
      };

      salvarAgendamentosLocais([novo, ...todos]);
      return { agendamento: novo, codigo_cancelamento: codigo };
    });
  }

  if (!supabase || !params.slug) {
    throw new Error('Serviço de agendamento indisponível no momento.');
  }

  const slugLimpo = normalizarSlug(params.slug);
  const { data, error } = await supabase.rpc('criar_agendamento_publico', {
    _slug: slugLimpo,
    _servico_ids: params.servicoIds,
    _inicio: inicioDate.toISOString(),
    _nome: nomeCliente,
    _telefone: telefone,
    _profissional_id: params.profissionalId ?? null,
    _observacao: observacao,
  });

  if (error || !data) {
    const msg = String(error?.message ?? '');
    if (msg.includes('acabou de ser ocupado') || error?.code === '23P01') {
      throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
    }
    throw new Error(
      msg || obterMensagemErroSegura(error, 'Não foi possível concluir seu agendamento.'),
    );
  }

  const row = (Array.isArray(data) ? data[0] : data) as {
    agendamento?: Agendamento;
    codigo_cancelamento?: string;
    id?: string;
    site_id?: string;
    profissional_id?: string | null;
    nome_cliente?: string;
    telefone?: string;
    servicos?: AgendamentoServicoSnapshot[];
    duracao_total_min?: number;
    preco_total?: number;
    inicio?: string;
    fim?: string;
    status?: AgendamentoStatus;
    observacao?: string;
    created_at?: string;
  };

  const ag = row.agendamento ?? AgendamentoArmazenadoSchema.parse(row);
  return {
    agendamento: ag,
    codigo_cancelamento: String(row.codigo_cancelamento ?? ''),
  };
}

export async function cancelarAgendamentoPorCodigo(params: {
  slug?: string;
  siteId?: string;
  codigo: string;
}): Promise<Agendamento> {
  const codigoLimpo = String(params.codigo ?? '').trim().toUpperCase();
  if (!codigoLimpo) {
    throw new Error('Informe o código de cancelamento.');
  }

  if (appMode === 'local') {
    const site = buscarSiteLocalPorSlugOuId({ slug: params.slug, siteId: params.siteId });
    if (!site) throw new Error('Site não encontrado.');

    const hash = await hashCodigoSecreto(codigoLimpo);
    const todos = lerAgendamentosLocais();
    const idx = todos.findIndex(
      (ag) => ag.site_id === site.id && ag.token_hash === hash && ag.status !== 'cancelado',
    );
    if (idx === -1) {
      throw new Error('Código inválido ou agendamento já cancelado.');
    }

    const atualizado: Agendamento = { ...todos[idx], status: 'cancelado' };
    const proximos = [...todos];
    proximos[idx] = atualizado;
    salvarAgendamentosLocais(proximos);
    return atualizado;
  }

  if (!supabase || !params.slug) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('cancelar_agendamento_publico', {
    _slug: normalizarSlug(params.slug),
    _codigo: codigoLimpo,
  });

  if (error || !data) {
    throw new Error(
      error?.message || obterMensagemErroSegura(error, 'Não foi possível cancelar o agendamento.'),
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return AgendamentoArmazenadoSchema.parse(row);
}

export async function remarcarAgendamentoPorCodigo(params: {
  slug?: string;
  siteId?: string;
  codigo: string;
  novoInicioIso: string;
  profissionalId?: string | null;
  agora?: Date;
}): Promise<Agendamento> {
  const codigoLimpo = String(params.codigo ?? '').trim().toUpperCase();
  if (!codigoLimpo) {
    throw new Error('Informe o código do agendamento.');
  }
  const novoInicio = new Date(params.novoInicioIso);
  if (Number.isNaN(novoInicio.getTime())) {
    throw new Error('Novo horário inválido.');
  }

  if (appMode === 'local') {
    const site = buscarSiteLocalPorSlugOuId({ slug: params.slug, siteId: params.siteId });
    if (!site || !site.publicado) throw new Error('Site não disponível.');
    if (clienteEstaAtivoLocal(site.cliente_id) === 'suspenso') {
      throw new Error('Site temporariamente suspenso.');
    }

    const hash = await hashCodigoSecreto(codigoLimpo);
    const lockKey = `${site.id}:${params.profissionalId ?? 'geral'}`;

    return withBookingLock(lockKey, async () => {
      const todos = lerAgendamentosLocais();
      const idx = todos.findIndex(
        (ag) => ag.site_id === site.id && ag.token_hash === hash && ag.status !== 'cancelado',
      );
      if (idx === -1) {
        throw new Error('Código inválido ou agendamento cancelado.');
      }

      const atual = todos[idx];
      const profId =
        params.profissionalId !== undefined ? params.profissionalId : atual.profissional_id;
      const agendaCfg = obterAgendaConfig(site);
      const novoFim = calcularFim(novoInicio, atual.duracao_total_min);
      const agora = params.agora ? new Date(params.agora.getTime()) : new Date();

      validarJanelaExpedienteEPausas({
        site,
        agendaCfg,
        inicio: novoInicio,
        fim: novoFim,
        agora,
        exigirAntecedencia: true,
      });

      const conflito = todos.some(
        (ag) =>
          ag.id !== atual.id &&
          ag.site_id === site.id &&
          ag.status !== 'cancelado' &&
          (ag.profissional_id ?? null) === (profId ?? null) &&
          temConflito({ inicio: novoInicio, fim: novoFim }, ag),
      );
      if (conflito) {
        throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
      }

      const atualizado: Agendamento = {
        ...atual,
        profissional_id: profId ?? null,
        inicio: novoInicio.toISOString(),
        fim: novoFim.toISOString(),
      };

      const proximos = [...todos];
      proximos[idx] = atualizado;
      salvarAgendamentosLocais(proximos);
      return atualizado;
    });
  }

  if (!supabase || !params.slug) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('remarcar_agendamento_publico', {
    _slug: normalizarSlug(params.slug),
    _codigo: codigoLimpo,
    _novo_inicio: novoInicio.toISOString(),
    _profissional_id: params.profissionalId ?? null,
  });

  if (error || !data) {
    throw new Error(
      error?.message || obterMensagemErroSegura(error, 'Não foi possível remarcar o agendamento.'),
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return AgendamentoArmazenadoSchema.parse(row);
}

// =============================================================================
// FUNÇÕES ADMINISTRATIVAS (Painel Admin)
// =============================================================================

export async function listarAgendamentosPorSite(siteId: string): Promise<Agendamento[]> {
  if (appMode === 'local') {
    return lerAgendamentosLocais()
      .filter((ag) => ag.site_id === siteId)
      .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase
    .from('agendamentos')
    .select(
      'id, site_id, profissional_id, nome_cliente, telefone, servicos, duracao_total_min, preco_total, inicio, fim, status, observacao, created_at',
    )
    .eq('site_id', siteId)
    .order('inicio', { ascending: true });

  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível carregar os agendamentos do site.'),
    );
  }

  const validos: Agendamento[] = [];
  for (const row of data ?? []) {
    const parsed = AgendamentoArmazenadoSchema.safeParse(row);
    if (parsed.success) {
      validos.push(parsed.data);
    }
  }
  return validos;
}

export async function criarAgendamentoAdmin(params: {
  siteId: string;
  servicoIds: string[];
  inicioIso: string;
  nomeCliente: string;
  telefone: string;
  profissionalId?: string | null;
  observacao?: string;
}): Promise<Agendamento> {
  const nomeCliente = normalizarNomeCliente(params.nomeCliente);
  const telefone = normalizarTelefoneAgendamento(params.telefone);
  const observacao = String(params.observacao ?? '').trim().slice(0, 200);
  const inicioDate = new Date(params.inicioIso);
  if (Number.isNaN(inicioDate.getTime())) {
    throw new Error('Horário inicial inválido.');
  }

  if (appMode === 'local') {
    const profId = params.profissionalId ?? null;
    const lockKey = `${params.siteId}:${profId ?? 'geral'}`;

    return withBookingLock(lockKey, async () => {
      const site = buscarSiteLocalPorSlugOuId({ siteId: params.siteId });
      if (!site) throw new Error('Site não encontrado.');

      const agendaCfg = obterAgendaConfig(site);
      const { snapshots, duracaoTotalMin, precoTotal } = resolverServicosSnapshot(
        site,
        params.servicoIds,
        agendaCfg.intervalo_entre_min,
      );
      const fimDate = calcularFim(inicioDate, duracaoTotalMin);

      validarJanelaExpedienteEPausas({
        site,
        agendaCfg,
        inicio: inicioDate,
        fim: fimDate,
        agora: new Date(),
        exigirAntecedencia: false,
      });

      const todos = lerAgendamentosLocais();
      const conflito = todos.some(
        (ag) =>
          ag.site_id === site.id &&
          ag.status !== 'cancelado' &&
          (ag.profissional_id ?? null) === profId &&
          temConflito({ inicio: inicioDate, fim: fimDate }, ag),
      );
      if (conflito) {
        throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
      }

      const profObj = profId
        ? agendaCfg.profissionais.find((p) => p.id === profId) ?? null
        : null;

      const codigo = gerarCodigoSecreto();
      const novo: Agendamento = {
        id: gerarIdLocal(),
        site_id: site.id,
        profissional_id: profId,
        profissional_nome: profObj?.nome ?? null,
        nome_cliente: nomeCliente,
        telefone,
        servicos: snapshots,
        duracao_total_min: duracaoTotalMin,
        preco_total: precoTotal,
        inicio: inicioDate.toISOString(),
        fim: fimDate.toISOString(),
        status: 'confirmado',
        observacao,
        token_hash: await hashCodigoSecreto(codigo),
        created_at: new Date().toISOString(),
      };

      salvarAgendamentosLocais([novo, ...todos]);
      return novo;
    });
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data: siteRow, error: siteErr } = await supabase
    .from('sites_gerados')
    .select('id, cliente_id, slug, config')
    .eq('id', params.siteId)
    .single();

  if (siteErr || !siteRow) {
    throw new Error('Site não encontrado.');
  }

  const parsedCfg = SiteConfigSchema.parse(siteRow.config);
  const fakeSite: SiteGerado = {
    id: siteRow.id,
    cliente_id: siteRow.cliente_id,
    user_id: null,
    slug: siteRow.slug,
    template_id: 'barbearia',
    template_version: 1,
    config: parsedCfg,
    publicado: true,
    dominio_proprio: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const agendaCfg = obterAgendaConfig(fakeSite);
  const { snapshots, duracaoTotalMin, precoTotal } = resolverServicosSnapshot(
    fakeSite,
    params.servicoIds,
    agendaCfg.intervalo_entre_min,
  );
  const fimDate = calcularFim(inicioDate, duracaoTotalMin);
  const profId = params.profissionalId ?? null;

  const { data, error } = await supabase
    .from('agendamentos')
    .insert({
      site_id: params.siteId,
      cliente_id: siteRow.cliente_id,
      profissional_id: profId,
      nome_cliente: nomeCliente,
      nome_contato: nomeCliente,
      telefone,
      servicos: snapshots,
      duracao_total_min: duracaoTotalMin,
      preco_total: precoTotal,
      inicio: inicioDate.toISOString(),
      fim: fimDate.toISOString(),
      data_hora: inicioDate.toISOString(),
      status: 'confirmado',
      observacao,
      token_hash: await hashCodigoSecreto(gerarCodigoSecreto()),
    })
    .select(
      'id, site_id, profissional_id, nome_cliente, telefone, servicos, duracao_total_min, preco_total, inicio, fim, status, observacao, created_at',
    )
    .single();

  if (error || !data) {
    if ((error as { code?: string } | null)?.code === '23P01') {
      throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
    }
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível criar o agendamento.'),
    );
  }

  return AgendamentoArmazenadoSchema.parse(data);
}

export async function alterarStatusAgendamento(
  id: string,
  status: AgendamentoStatus,
): Promise<Agendamento> {
  if (appMode === 'local') {
    const todos = lerAgendamentosLocais();
    const idx = todos.findIndex((ag) => ag.id === id);
    if (idx === -1) throw new Error('Agendamento não encontrado.');
    const atualizado: Agendamento = { ...todos[idx], status };
    const proximos = [...todos];
    proximos[idx] = atualizado;
    salvarAgendamentosLocais(proximos);
    return atualizado;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase
    .from('agendamentos')
    .update({ status })
    .eq('id', id)
    .select(
      'id, site_id, profissional_id, nome_cliente, telefone, servicos, duracao_total_min, preco_total, inicio, fim, status, observacao, created_at',
    )
    .single();

  if (error || !data) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível atualizar o status do agendamento.'),
    );
  }

  return AgendamentoArmazenadoSchema.parse(data);
}

export async function remarcarAgendamentoAdmin(
  id: string,
  novoInicioIso: string,
  profissionalId?: string | null,
): Promise<Agendamento> {
  const novoInicio = new Date(novoInicioIso);
  if (Number.isNaN(novoInicio.getTime())) {
    throw new Error('Novo horário inválido.');
  }

  if (appMode === 'local') {
    const todos = lerAgendamentosLocais();
    const idx = todos.findIndex((ag) => ag.id === id);
    if (idx === -1) throw new Error('Agendamento não encontrado.');

    const atual = todos[idx];
    const site = buscarSiteLocalPorSlugOuId({ siteId: atual.site_id });
    if (!site) throw new Error('Site não encontrado.');

    const profId = profissionalId !== undefined ? profissionalId : atual.profissional_id;
    const novoFim = calcularFim(novoInicio, atual.duracao_total_min);

    const conflito = todos.some(
      (ag) =>
        ag.id !== atual.id &&
        ag.site_id === atual.site_id &&
        ag.status !== 'cancelado' &&
        (ag.profissional_id ?? null) === (profId ?? null) &&
        temConflito({ inicio: novoInicio, fim: novoFim }, ag),
    );
    if (conflito) {
      throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
    }

    const atualizado: Agendamento = {
      ...atual,
      profissional_id: profId ?? null,
      inicio: novoInicio.toISOString(),
      fim: novoFim.toISOString(),
      status: 'confirmado',
    };

    const proximos = [...todos];
    proximos[idx] = atualizado;
    salvarAgendamentosLocais(proximos);
    return atualizado;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data: atualRow, error: getErr } = await supabase
    .from('agendamentos')
    .select('id, duracao_total_min, profissional_id')
    .eq('id', id)
    .single();

  if (getErr || !atualRow) {
    throw new Error('Agendamento não encontrado.');
  }

  const novoFim = calcularFim(novoInicio, Number(atualRow.duracao_total_min));
  const { data, error } = await supabase
    .from('agendamentos')
    .update({
      inicio: novoInicio.toISOString(),
      fim: novoFim.toISOString(),
      data_hora: novoInicio.toISOString(),
      profissional_id: profissionalId !== undefined ? profissionalId : atualRow.profissional_id,
      status: 'confirmado',
    })
    .eq('id', id)
    .select(
      'id, site_id, profissional_id, nome_cliente, telefone, servicos, duracao_total_min, preco_total, inicio, fim, status, observacao, created_at',
    )
    .single();

  if (error || !data) {
    if ((error as { code?: string } | null)?.code === '23P01') {
      throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
    }
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível remarcar o agendamento.'),
    );
  }

  return AgendamentoArmazenadoSchema.parse(data);
}

export function removerAgendamentosDoSiteLocal(siteId: string): void {
  if (appMode !== 'local') return;
  const atuais = lerAgendamentosLocais();
  const filtrados = atuais.filter((ag) => ag.site_id !== siteId);
  if (filtrados.length !== atuais.length) {
    salvarAgendamentosLocais(filtrados);
  }
}

export function limparAgendamentosLocais(): void {
  if (appMode !== 'local') return;
  try {
    localStorage.removeItem(STORAGE_AGENDAMENTOS_KEY);
  } catch {
    // Ignora erro local
  }
}
