import { z } from 'zod';
import {
  AGENDA_CONFIG_PADRAO,
  calcularDuracaoTotalMin,
  calcularFim,
  diffDiasCalendario,
  gerarHorariosLivresEquipe,
  obterPartesSaoPaulo,
  profissionalRealizaTodosServicos,
  resolverServicosComOverrides,
  temConflito,
  unirHorariosLivres,
  validarEscalaIntervaloProfissional,
  type GerarHorariosLivresEquipeResult,
} from '../lib/agenda';
import { calcularSnapshotComissao } from '../lib/comissao';
import { extrairDigitos, obterMensagemErroSegura, registrarErroSeguro } from '../lib/metricas';
import { appMode, supabase } from '../lib/supabase';
import { SiteConfigSchema, normalizarSlug, validarSlug } from '../sites/schema';
import type {
  Agendamento,
  AgendamentoServicoSnapshot,
  AgendamentoStatus,
  HorarioLivreSlot,
  Profissional,
  SiteAgendaConfig,
  SiteGerado,
} from '../sites/types';
import {
  garantirSeedLegadoLocal,
  lerProfissionaisLocais,
  listarProfissionaisPublico,
} from './profissionaisRepo';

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
  valor_servico: z.union([z.null(), z.coerce.number().finite().min(0)]).optional().default(null),
  comissao_percent: z.union([z.null(), z.coerce.number().finite().min(0).max(100)]).optional().default(null),
  comissao_valor: z.union([z.null(), z.coerce.number().finite().min(0)]).optional().default(null),
  comissao_paga: z.boolean().optional().default(false),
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

function validarAntecedenciaELimite(params: {
  agendaCfg: SiteAgendaConfig;
  inicio: Date;
  agora: Date;
}): void {
  const { agendaCfg, inicio, agora } = params;
  const spIni = obterPartesSaoPaulo(inicio);
  const hojeSP = obterPartesSaoPaulo(agora).dataIso;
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

/**
 * Converte um Agendamento armazenado em DTO público seguro:
 * - Substitui `profissional_id` interno (UUID) pelo `codigo_publico`
 * - Remove `token_hash` e todos os campos financeiros de comissão
 */
function sanitizarAgendamentoPublico(
  ag: Agendamento,
  profCodigoPublico?: string | null,
): Agendamento {
  return {
    id: ag.id,
    site_id: ag.site_id,
    profissional_id: profCodigoPublico ?? null,
    profissional_nome: ag.profissional_nome ?? null,
    nome_cliente: ag.nome_cliente,
    telefone: ag.telefone,
    servicos: ag.servicos.map((s) => ({ ...s })),
    duracao_total_min: ag.duracao_total_min,
    preco_total: ag.preco_total,
    inicio: ag.inicio,
    fim: ag.fim,
    status: ag.status,
    observacao: ag.observacao,
    created_at: ag.created_at,
  };
}

function conflitaComProfissional(
  ag: Pick<Agendamento, 'profissional_id' | 'inicio' | 'fim' | 'status'>,
  prof: Pick<Profissional, 'id' | 'codigo_publico'>,
  intervalo: { inicio: Date; fim: Date },
): boolean {
  if (ag.status === 'cancelado') return false;
  const pertence =
    (ag.profissional_id ?? null) === prof.id ||
    (ag.profissional_id ?? null) === prof.codigo_publico;
  return pertence && temConflito(intervalo, ag);
}

export async function listarHorariosLivresPublicoDetalhado(params: {
  slug?: string;
  siteId?: string;
  data: string;
  servicoIds: string[];
  profissionalId?: string | null;
  agora?: Date;
}): Promise<GerarHorariosLivresEquipeResult> {
  if (appMode === 'local') {
    const site = buscarSiteLocalPorSlugOuId({ slug: params.slug, siteId: params.siteId });
    if (!site || !site.publicado) {
      return { slots: [], semProfissionalCompativel: false };
    }
    if (clienteEstaAtivoLocal(site.cliente_id) === 'suspenso') {
      return { slots: [], semProfissionalCompativel: false };
    }

    const agendaCfg = obterAgendaConfig(site);
    const equipe = garantirSeedLegadoLocal(site);
    const agendamentosSite = lerAgendamentosLocais().filter((ag) => ag.site_id === site.id);
    const profReq =
      params.profissionalId === 'qualquer' ? null : (params.profissionalId ?? null);

    // No fluxo público, aceita somente codigo_publico (não aceita UUID interno direto)
    let profInternoResolvido: string | null = null;
    if (profReq) {
      const encontrado = equipe.find((p) => p.codigo_publico === profReq && p.ativo && !p.excluido_em);
      if (!encontrado) {
        return {
          slots: [],
          semProfissionalCompativel: true,
          motivoIndisponivel: 'Profissional indisponível para novos agendamentos.',
        };
      }
      profInternoResolvido = encontrado.id;
    }

    return gerarHorariosLivresEquipe({
      data: params.data,
      horariosSalao: site.config.horarios,
      agendaCfg,
      servicosSite: site.config.servicos,
      servicoIds: params.servicoIds,
      agendamentos: agendamentosSite,
      equipe,
      profissionalIdSelecionado: profInternoResolvido,
      agora: params.agora,
    });
  }

  if (!supabase || !params.slug) {
    return { slots: [], semProfissionalCompativel: false };
  }
  const slugLimpo = normalizarSlug(params.slug);
  if (!validarSlug(slugLimpo).valido) {
    return { slots: [], semProfissionalCompativel: false };
  }
  const profRpc =
    params.profissionalId === 'qualquer' ? null : (params.profissionalId ?? null);

  const { data, error } = await supabase.rpc('get_horarios_livres', {
    _slug: slugLimpo,
    _data: params.data,
    _servico_ids: params.servicoIds,
    _profissional_id: profRpc,
  });

  if (error) {
    registrarErroSeguro('get_horarios_livres', error);
    // "Qualquer profissional": se a consulta agregada falhar no banco, monta a
    // união consultando cada profissional compatível separadamente, para o
    // cliente nunca ficar sem horários por erro interno.
    if (profRpc === null) {
      const equipe = await listarProfissionaisPublico({ slug: slugLimpo });
      const compativeis = equipe.filter((p) =>
        profissionalRealizaTodosServicos(p.servicos_ids, params.servicoIds),
      );
      if (equipe.length > 0 && compativeis.length === 0) {
        return {
          slots: [],
          semProfissionalCompativel: true,
          motivoIndisponivel:
            'Nenhuma profissional realiza todos os serviços selecionados juntos.',
        };
      }
      if (compativeis.length > 0) {
        const sb = supabase;
        const listas = await Promise.all(
          compativeis.map(async (p) => {
            const { data: dataProf, error: erroProf } = await sb.rpc(
              'get_horarios_livres',
              {
                _slug: slugLimpo,
                _data: params.data,
                _servico_ids: params.servicoIds,
                _profissional_id: p.codigo,
              },
            );
            if (erroProf) {
              registrarErroSeguro('get_horarios_livres_profissional', erroProf);
              return [] as HorarioLivreSlot[];
            }
            const rowsProf = Array.isArray(dataProf) ? dataProf : [];
            return rowsProf.map(
              (r: { hora: string; inicio: string; fim: string }) => ({
                hora: String(r.hora),
                inicioIso: String(r.inicio),
                fimIso: String(r.fim),
              }),
            );
          }),
        );
        return { slots: unirHorariosLivres(listas), semProfissionalCompativel: false };
      }
    }
    return { slots: [], semProfissionalCompativel: false };
  }

  const rows = Array.isArray(data) ? data : [];
  const slots: HorarioLivreSlot[] = rows.map((r: { hora: string; inicio: string; fim: string }) => ({
    hora: String(r.hora),
    inicioIso: String(r.inicio),
    fimIso: String(r.fim),
  }));
  return { slots, semProfissionalCompativel: false };
}

export async function listarHorariosLivresPublico(params: {
  slug?: string;
  siteId?: string;
  data: string;
  servicoIds: string[];
  profissionalId?: string | null;
  agora?: Date;
}): Promise<HorarioLivreSlot[]> {
  const res = await listarHorariosLivresPublicoDetalhado(params);
  return res.slots;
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
  honeypot?: string;
  /** ISO de quando o formulário de agendamento abriu (anti-bot no banco). */
  formAbertoEm?: string;
  agora?: Date;
}): Promise<{ agendamento: Agendamento; codigo_cancelamento: string }> {
  if (typeof params.honeypot === 'string' && params.honeypot.trim().length > 0) {
    throw new Error('Solicitação recusada pela verificação de segurança.');
  }
  const nomeCliente = normalizarNomeCliente(params.nomeCliente);
  const telefone = normalizarTelefoneAgendamento(params.telefone);
  const observacao = String(params.observacao ?? '').trim().slice(0, 200);
  const inicioDate = new Date(params.inicioIso);
  if (Number.isNaN(inicioDate.getTime())) {
    throw new Error('Horário de início inválido.');
  }
  const profReq =
    params.profissionalId === 'qualquer' ? null : (params.profissionalId ?? null);

  if (appMode === 'local') {
    const sitePre = buscarSiteLocalPorSlugOuId({ slug: params.slug, siteId: params.siteId });
    if (!sitePre) {
      throw new Error('Site não encontrado para agendamento.');
    }
    const lockKey = sitePre.id;

    return withBookingLock(lockKey, async () => {
      const site = buscarSiteLocalPorSlugOuId({ siteId: sitePre.id });
      if (!site || !site.publicado) {
        throw new Error('Este site não está disponível para agendamentos no momento.');
      }
      if (clienteEstaAtivoLocal(site.cliente_id) === 'suspenso') {
        throw new Error('Site temporariamente suspenso. Entre em contato com o suporte.');
      }

      const agendaCfg = obterAgendaConfig(site);
      const equipe = garantirSeedLegadoLocal(site);
      const equipeAtiva = equipe
        .filter((p) => p.ativo && !p.excluido_em)
        .sort((a, b) => a.ordem - b.ordem);
      const agora = params.agora ? new Date(params.agora.getTime()) : new Date();

      validarAntecedenciaELimite({ agendaCfg, inicio: inicioDate, agora });

      const todos = lerAgendamentosLocais();
      const doSite = todos.filter((ag) => ag.site_id === site.id && ag.status !== 'cancelado');

      const futurosTelefone = doSite.filter(
        (ag) => ag.telefone === telefone && new Date(ag.fim).getTime() > agora.getTime(),
      );
      if (futurosTelefone.length >= 3) {
        throw new Error(
          'Limite de 3 agendamentos futuros ativos atingido para este telefone neste site.',
        );
      }

      let profEscolhida: Profissional | null = null;
      let snapshots: AgendamentoServicoSnapshot[];
      let duracaoTotalMin: number;
      let precoTotal: number;
      let fimDate: Date;

      if (profReq) {
        // Garante isolamento entre sites e bloqueia inativas/excluídas
        const encontrada = equipe.find((p) => p.codigo_publico === profReq);
        if (!encontrada || encontrada.site_id !== site.id || !encontrada.ativo || encontrada.excluido_em) {
          throw new Error('Profissional selecionada não está disponível neste site.');
        }

        if (
          !profissionalRealizaTodosServicos(
            encontrada.servicos.map((v) => v.servico_id),
            params.servicoIds,
          )
        ) {
          throw new Error('A profissional selecionada não realiza todos os serviços escolhidos.');
        }

        const resSrv = resolverServicosComOverrides({
          servicosSite: site.config.servicos,
          servicoIds: params.servicoIds,
          intervaloEntreMin: agendaCfg.intervalo_entre_min,
          profissional: encontrada,
        });
        snapshots = resSrv.snapshots;
        duracaoTotalMin = resSrv.duracaoTotalMin;
        precoTotal = resSrv.precoTotal;
        fimDate = calcularFim(inicioDate, duracaoTotalMin);

        const erroEscala = validarEscalaIntervaloProfissional({
          horariosSalao: site.config.horarios,
          agendaCfg,
          profissional: encontrada,
          inicio: inicioDate,
          fim: fimDate,
        });
        if (erroEscala) {
          throw new Error(erroEscala);
        }

        const conflito = doSite.some((ag) =>
          conflitaComProfissional(ag, encontrada, { inicio: inicioDate, fim: fimDate }),
        );
        if (conflito) {
          throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
        }
        profEscolhida = encontrada;
      } else if (equipe.length > 0) {
        if (equipeAtiva.length === 0) {
          throw new Error('Nenhuma profissional ativa disponível no momento.');
        }
        const candidatas = equipeAtiva.filter((p) =>
          profissionalRealizaTodosServicos(
            p.servicos.map((v) => v.servico_id),
            params.servicoIds,
          ),
        );
        if (candidatas.length === 0) {
          throw new Error(
            'Nenhuma profissional realiza todos os serviços selecionados juntos.',
          );
        }

        let primeiroErroEscala: string | null = null;
        let achouLivre: {
          prof: Profissional;
          snapshots: AgendamentoServicoSnapshot[];
          duracaoTotalMin: number;
          precoTotal: number;
          fimDate: Date;
        } | null = null;

        for (const cand of candidatas) {
          const resCand = resolverServicosComOverrides({
            servicosSite: site.config.servicos,
            servicoIds: params.servicoIds,
            intervaloEntreMin: agendaCfg.intervalo_entre_min,
            profissional: cand,
          });
          const fimCand = calcularFim(inicioDate, resCand.duracaoTotalMin);
          const erroEscala = validarEscalaIntervaloProfissional({
            horariosSalao: site.config.horarios,
            agendaCfg,
            profissional: cand,
            inicio: inicioDate,
            fim: fimCand,
          });
          if (erroEscala) {
            if (!primeiroErroEscala) primeiroErroEscala = erroEscala;
            continue;
          }
          const conflito = doSite.some((ag) =>
            conflitaComProfissional(ag, cand, { inicio: inicioDate, fim: fimCand }),
          );
          if (!conflito) {
            achouLivre = {
              prof: cand,
              snapshots: resCand.snapshots,
              duracaoTotalMin: resCand.duracaoTotalMin,
              precoTotal: resCand.precoTotal,
              fimDate: fimCand,
            };
            break;
          }
        }

        if (!achouLivre) {
          throw new Error(
            primeiroErroEscala || 'Esse horário acabou de ser ocupado, escolha outro.',
          );
        }

        profEscolhida = achouLivre.prof;
        snapshots = achouLivre.snapshots;
        duracaoTotalMin = achouLivre.duracaoTotalMin;
        precoTotal = achouLivre.precoTotal;
        fimDate = achouLivre.fimDate;
      } else {
        // Site sem equipe cadastrada: usa regras do estabelecimento
        const resSrv = resolverServicosComOverrides({
          servicosSite: site.config.servicos,
          servicoIds: params.servicoIds,
          intervaloEntreMin: agendaCfg.intervalo_entre_min,
        });
        snapshots = resSrv.snapshots;
        duracaoTotalMin = resSrv.duracaoTotalMin;
        precoTotal = resSrv.precoTotal;
        fimDate = calcularFim(inicioDate, duracaoTotalMin);

        const erroEscala = validarEscalaIntervaloProfissional({
          horariosSalao: site.config.horarios,
          agendaCfg,
          profissional: null,
          inicio: inicioDate,
          fim: fimDate,
        });
        if (erroEscala) {
          throw new Error(erroEscala);
        }

        const conflito = doSite.some(
          (ag) =>
            (ag.profissional_id ?? null) === null &&
            temConflito({ inicio: inicioDate, fim: fimDate }, ag),
        );
        if (conflito) {
          throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
        }
      }

      const codigo = gerarCodigoSecreto();
      const tokenHash = await hashCodigoSecreto(codigo);

      const novoArmazenado: Agendamento = {
        id: gerarIdLocal(),
        site_id: site.id,
        profissional_id: profEscolhida ? profEscolhida.id : null,
        profissional_nome: profEscolhida ? profEscolhida.nome : null,
        nome_cliente: nomeCliente,
        telefone,
        servicos: snapshots,
        duracao_total_min: duracaoTotalMin,
        preco_total: precoTotal,
        valor_servico: null,
        comissao_percent: null,
        comissao_valor: null,
        comissao_paga: false,
        inicio: inicioDate.toISOString(),
        fim: fimDate.toISOString(),
        status: 'confirmado',
        observacao,
        token_hash: tokenHash,
        created_at: agora.toISOString(),
      };

      salvarAgendamentosLocais([novoArmazenado, ...todos]);
      return {
        agendamento: sanitizarAgendamentoPublico(
          novoArmazenado,
          profEscolhida?.codigo_publico ?? null,
        ),
        codigo_cancelamento: codigo,
      };
    });
  }

  if (!supabase || !params.slug) {
    throw new Error('Serviço de agendamento indisponível no momento.');
  }

  const slugLimpo = normalizarSlug(params.slug);
  const paramsBase = {
    _slug: slugLimpo,
    _servico_ids: params.servicoIds,
    _inicio: inicioDate.toISOString(),
    _nome: nomeCliente,
    _telefone: telefone,
    _profissional_id: profReq,
    _observacao: observacao,
  };
  // Contrato anti-bot: _honeypot (vazio para humano) e _form_aberto_em.
  // Se o banco ainda tiver a assinatura antiga (SQL de segurança não
  // rodou), a chamada com parâmetros novos falha — repete sem eles.
  let { data, error } = await supabase.rpc('criar_agendamento_publico', {
    ...paramsBase,
    _honeypot: params.honeypot ?? '',
    _form_aberto_em: params.formAbertoEm ?? null,
  });
  if (
    error &&
    (error.code === 'PGRST202' ||
      /could not find the function|function .* does not exist|schema cache|_honeypot|_form_aberto_em/i.test(
        error.message ?? '',
      ))
  ) {
    ({ data, error } = await supabase.rpc('criar_agendamento_publico', paramsBase));
  }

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
    profissional_codigo?: string | null;
  };

  const ag = row.agendamento ?? AgendamentoArmazenadoSchema.parse(row);
  return {
    agendamento: sanitizarAgendamentoPublico(ag, row.profissional_codigo ?? ag.profissional_id),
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

    const atualizado: Agendamento = {
      ...todos[idx],
      status: 'cancelado',
      valor_servico: null,
      comissao_percent: null,
      comissao_valor: null,
      comissao_paga: false,
    };
    const proximos = [...todos];
    proximos[idx] = atualizado;
    salvarAgendamentosLocais(proximos);

    const prof = atualizado.profissional_id
      ? lerProfissionaisLocais().find((p) => p.id === atualizado.profissional_id)
      : undefined;
    return sanitizarAgendamentoPublico(atualizado, prof?.codigo_publico ?? null);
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
  const ag = AgendamentoArmazenadoSchema.parse(row);
  return sanitizarAgendamentoPublico(ag, ag.profissional_id);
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
    const lockKey = site.id;

    return withBookingLock(lockKey, async () => {
      const todos = lerAgendamentosLocais();
      const idx = todos.findIndex(
        (ag) => ag.site_id === site.id && ag.token_hash === hash && ag.status !== 'cancelado',
      );
      if (idx === -1) {
        throw new Error('Código inválido ou agendamento cancelado.');
      }

      const atual = todos[idx];
      const equipe = garantirSeedLegadoLocal(site);
      const equipeAtiva = equipe
        .filter((p) => p.ativo && !p.excluido_em)
        .sort((a, b) => a.ordem - b.ordem);
      const agendaCfg = obterAgendaConfig(site);
      const agora = params.agora ? new Date(params.agora.getTime()) : new Date();

      validarAntecedenciaELimite({ agendaCfg, inicio: novoInicio, agora });

      const outrosAtivos = todos.filter(
        (ag) => ag.id !== atual.id && ag.site_id === site.id && ag.status !== 'cancelado',
      );

      const servicosIds = atual.servicos.map((s) => s.id);

      let profRequisitadaCodigo: string | null = null;
      if (params.profissionalId === 'qualquer') {
        profRequisitadaCodigo = null;
      } else if (params.profissionalId !== undefined && params.profissionalId !== null) {
        profRequisitadaCodigo = params.profissionalId;
      } else if (atual.profissional_id) {
        const profAtual = equipe.find((p) => p.id === atual.profissional_id);
        profRequisitadaCodigo = profAtual?.codigo_publico ?? atual.profissional_id;
      }

      let profEscolhida: Profissional | null = null;
      let novoFim = calcularFim(novoInicio, atual.duracao_total_min);
      let novoSnapshots = atual.servicos;
      let novaDuracao = atual.duracao_total_min;
      let novoPreco = atual.preco_total;

      if (profRequisitadaCodigo) {
        const encontrada = equipe.find(
          (p) =>
            p.codigo_publico === profRequisitadaCodigo || p.id === profRequisitadaCodigo,
        );
        if (!encontrada || encontrada.site_id !== site.id || !encontrada.ativo || encontrada.excluido_em) {
          throw new Error('Profissional indisponível para remarcação.');
        }
        if (
          !profissionalRealizaTodosServicos(
            encontrada.servicos.map((v) => v.servico_id),
            servicosIds,
          )
        ) {
          throw new Error('A profissional selecionada não realiza os serviços deste agendamento.');
        }
        const resSrv = resolverServicosComOverrides({
          servicosSite: site.config.servicos,
          servicoIds: servicosIds,
          intervaloEntreMin: agendaCfg.intervalo_entre_min,
          profissional: encontrada,
        });
        novoSnapshots = resSrv.snapshots;
        novaDuracao = resSrv.duracaoTotalMin;
        novoPreco = resSrv.precoTotal;
        novoFim = calcularFim(novoInicio, novaDuracao);

        const erroEscala = validarEscalaIntervaloProfissional({
          horariosSalao: site.config.horarios,
          agendaCfg,
          profissional: encontrada,
          inicio: novoInicio,
          fim: novoFim,
        });
        if (erroEscala) throw new Error(erroEscala);

        if (
          outrosAtivos.some((ag) =>
            conflitaComProfissional(ag, encontrada, { inicio: novoInicio, fim: novoFim }),
          )
        ) {
          throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
        }
        profEscolhida = encontrada;
      } else if (equipe.length > 0) {
        const candidatas = equipeAtiva.filter((p) =>
          profissionalRealizaTodosServicos(
            p.servicos.map((v) => v.servico_id),
            servicosIds,
          ),
        );
        if (candidatas.length === 0) {
          throw new Error('Nenhuma profissional ativa disponível para estes serviços.');
        }
        let achou: {
          prof: Profissional;
          snapshots: AgendamentoServicoSnapshot[];
          duracaoTotalMin: number;
          precoTotal: number;
          fim: Date;
        } | null = null;
        for (const cand of candidatas) {
          const resCand = resolverServicosComOverrides({
            servicosSite: site.config.servicos,
            servicoIds: servicosIds,
            intervaloEntreMin: agendaCfg.intervalo_entre_min,
            profissional: cand,
          });
          const fimCand = calcularFim(novoInicio, resCand.duracaoTotalMin);
          if (
            validarEscalaIntervaloProfissional({
              horariosSalao: site.config.horarios,
              agendaCfg,
              profissional: cand,
              inicio: novoInicio,
              fim: fimCand,
            }) !== null
          ) {
            continue;
          }
          if (
            !outrosAtivos.some((ag) =>
              conflitaComProfissional(ag, cand, { inicio: novoInicio, fim: fimCand }),
            )
          ) {
            achou = {
              prof: cand,
              snapshots: resCand.snapshots,
              duracaoTotalMin: resCand.duracaoTotalMin,
              precoTotal: resCand.precoTotal,
              fim: fimCand,
            };
            break;
          }
        }
        if (!achou) {
          throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
        }
        profEscolhida = achou.prof;
        novoSnapshots = achou.snapshots;
        novaDuracao = achou.duracaoTotalMin;
        novoPreco = achou.precoTotal;
        novoFim = achou.fim;
      } else {
        const erroEscala = validarEscalaIntervaloProfissional({
          horariosSalao: site.config.horarios,
          agendaCfg,
          profissional: null,
          inicio: novoInicio,
          fim: novoFim,
        });
        if (erroEscala) throw new Error(erroEscala);

        const conflito = outrosAtivos.some(
          (ag) =>
            (ag.profissional_id ?? null) === null &&
            temConflito({ inicio: novoInicio, fim: novoFim }, ag),
        );
        if (conflito) {
          throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
        }
      }

      const atualizado: Agendamento = {
        ...atual,
        profissional_id: profEscolhida ? profEscolhida.id : null,
        profissional_nome: profEscolhida ? profEscolhida.nome : null,
        servicos: novoSnapshots,
        duracao_total_min: novaDuracao,
        preco_total: novoPreco,
        inicio: novoInicio.toISOString(),
        fim: novoFim.toISOString(),
        status: 'confirmado',
        valor_servico: null,
        comissao_percent: null,
        comissao_valor: null,
        comissao_paga: false,
      };

      const proximos = [...todos];
      proximos[idx] = atualizado;
      salvarAgendamentosLocais(proximos);
      return sanitizarAgendamentoPublico(
        atualizado,
        profEscolhida?.codigo_publico ?? null,
      );
    });
  }

  if (!supabase || !params.slug) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('remarcar_agendamento_publico', {
    _slug: normalizarSlug(params.slug),
    _codigo: codigoLimpo,
    _novo_inicio: novoInicio.toISOString(),
    _profissional_id:
      params.profissionalId === 'qualquer' ? 'qualquer' : (params.profissionalId ?? null),
  });

  if (error || !data) {
    throw new Error(
      error?.message || obterMensagemErroSegura(error, 'Não foi possível remarcar o agendamento.'),
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  const ag = AgendamentoArmazenadoSchema.parse(row);
  return sanitizarAgendamentoPublico(ag, ag.profissional_id);
}

// =============================================================================
// FUNÇÕES ADMINISTRATIVAS (Painel Admin)
// =============================================================================

export async function listarAgendamentosPorSite(siteId: string): Promise<Agendamento[]> {
  if (appMode === 'local') {
    const profs = lerProfissionaisLocais().filter((p) => p.site_id === siteId);
    const profMap = new Map(profs.map((p) => [p.id, p]));
    return lerAgendamentosLocais()
      .filter((ag) => ag.site_id === siteId)
      .map((ag) => {
        if (!ag.profissional_nome && ag.profissional_id) {
          const p = profMap.get(ag.profissional_id) ?? profs.find((x) => x.codigo_publico === ag.profissional_id);
          if (p) return { ...ag, profissional_nome: p.nome };
        }
        return ag;
      })
      .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('admin_listar_agendamentos', {
    _site_id: siteId,
  });

  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível carregar os agendamentos do site.'),
    );
  }

  const validos: Agendamento[] = [];
  for (const row of Array.isArray(data) ? data : []) {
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
    const profReq = params.profissionalId === 'qualquer' ? null : (params.profissionalId ?? null);
    const lockKey = `${params.siteId}:${profReq ?? 'geral'}`;

    return withBookingLock(lockKey, async () => {
      const site = buscarSiteLocalPorSlugOuId({ siteId: params.siteId });
      if (!site) throw new Error('Site não encontrado.');

      const agendaCfg = obterAgendaConfig(site);
      const equipe = garantirSeedLegadoLocal(site);
      const todos = lerAgendamentosLocais();
      const doSite = todos.filter((ag) => ag.site_id === site.id && ag.status !== 'cancelado');

      let profEscolhida: Profissional | null = null;
      if (profReq) {
        const encontrada = equipe.find((p) => p.id === profReq || p.codigo_publico === profReq);
        if (!encontrada || encontrada.site_id !== site.id || !encontrada.ativo || encontrada.excluido_em) {
          throw new Error('Profissional indisponível ou pertencente a outro site.');
        }
        if (
          !profissionalRealizaTodosServicos(
            encontrada.servicos.map((v) => v.servico_id),
            params.servicoIds,
          )
        ) {
          throw new Error('A profissional selecionada não realiza todos os serviços escolhidos.');
        }
        profEscolhida = encontrada;
      } else if (equipe.length > 0) {
        const equipeAtiva = equipe
          .filter((p) => p.ativo && !p.excluido_em)
          .sort((a, b) => a.ordem - b.ordem);
        const candidatas = equipeAtiva.filter((p) =>
          profissionalRealizaTodosServicos(
            p.servicos.map((v) => v.servico_id),
            params.servicoIds,
          ),
        );
        if (candidatas.length === 0) {
          throw new Error('Nenhuma profissional ativa realiza todos os serviços selecionados.');
        }
        for (const cand of candidatas) {
          const resCand = resolverServicosComOverrides({
            servicosSite: site.config.servicos,
            servicoIds: params.servicoIds,
            intervaloEntreMin: agendaCfg.intervalo_entre_min,
            profissional: cand,
          });
          const fimCand = calcularFim(inicioDate, resCand.duracaoTotalMin);
          if (
            validarEscalaIntervaloProfissional({
              horariosSalao: site.config.horarios,
              agendaCfg,
              profissional: cand,
              inicio: inicioDate,
              fim: fimCand,
            }) !== null
          ) {
            continue;
          }
          if (
            !doSite.some((ag) =>
              conflitaComProfissional(ag, cand, { inicio: inicioDate, fim: fimCand }),
            )
          ) {
            profEscolhida = cand;
            break;
          }
        }
        if (!profEscolhida) {
          throw new Error('Nenhuma profissional disponível neste horário (verifique escala ou conflitos).');
        }
      }

      const { snapshots, duracaoTotalMin, precoTotal } = resolverServicosComOverrides({
        servicosSite: site.config.servicos,
        servicoIds: params.servicoIds,
        intervaloEntreMin: agendaCfg.intervalo_entre_min,
        profissional: profEscolhida,
      });
      const fimDate = calcularFim(inicioDate, duracaoTotalMin);

      const erroEscala = validarEscalaIntervaloProfissional({
        horariosSalao: site.config.horarios,
        agendaCfg,
        profissional: profEscolhida,
        inicio: inicioDate,
        fim: fimDate,
      });
      if (erroEscala) {
        throw new Error(erroEscala);
      }

      const conflito = profEscolhida
        ? doSite.some((ag) =>
            conflitaComProfissional(ag, profEscolhida!, { inicio: inicioDate, fim: fimDate }),
          )
        : doSite.some(
            (ag) =>
              (ag.profissional_id ?? null) === null &&
              temConflito({ inicio: inicioDate, fim: fimDate }, ag),
          );
      if (conflito) {
        throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
      }

      const codigo = gerarCodigoSecreto();
      const novo: Agendamento = {
        id: gerarIdLocal(),
        site_id: site.id,
        profissional_id: profEscolhida ? profEscolhida.id : null,
        profissional_nome: profEscolhida ? profEscolhida.nome : null,
        nome_cliente: nomeCliente,
        telefone,
        servicos: snapshots,
        duracao_total_min: duracaoTotalMin,
        preco_total: precoTotal,
        valor_servico: null,
        comissao_percent: null,
        comissao_valor: null,
        comissao_paga: false,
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

  const { data, error } = await supabase.rpc('admin_criar_agendamento', {
    _site_id: params.siteId,
    _servico_ids: params.servicoIds,
    _inicio: inicioDate.toISOString(),
    _nome: nomeCliente,
    _telefone: telefone,
    _profissional_id: params.profissionalId === 'qualquer' ? null : (params.profissionalId ?? null),
    _observacao: observacao,
  });

  if (error || !data) {
    if ((error as { code?: string } | null)?.code === '23P01') {
      throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
    }
    throw new Error(
      (error as { message?: string } | null)?.message ||
        obterMensagemErroSegura(error, 'Não foi possível criar o agendamento.'),
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return AgendamentoArmazenadoSchema.parse(row);
}

export async function alterarStatusAgendamento(
  id: string,
  status: AgendamentoStatus,
): Promise<Agendamento> {
  if (appMode === 'local') {
    const todos = lerAgendamentosLocais();
    const idx = todos.findIndex((ag) => ag.id === id);
    if (idx === -1) throw new Error('Agendamento não encontrado.');
    const atual = todos[idx];

    let atualizado: Agendamento = { ...atual, status };

    if (status === 'concluido') {
      // Idempotente: se já estava concluído com snapshot válido, mantém os valores históricos gravados
      if (atual.status === 'concluido' && atual.comissao_valor !== null && atual.comissao_valor !== undefined) {
        return atual;
      }
      const profs = lerProfissionaisLocais().filter((p) => p.site_id === atual.site_id);
      const prof = atual.profissional_id
        ? profs.find((p) => p.id === atual.profissional_id || p.codigo_publico === atual.profissional_id) ?? null
        : null;
      const snap = calcularSnapshotComissao({ agendamento: atual, profissional: prof });
      atualizado = {
        ...atualizado,
        valor_servico: snap.valor_servico,
        comissao_percent: snap.comissao_percent,
        comissao_valor: snap.comissao_valor,
        comissao_paga: false,
      };
    } else {
      atualizado = {
        ...atualizado,
        valor_servico: null,
        comissao_percent: null,
        comissao_valor: null,
        comissao_paga: false,
      };
    }

    const proximos = [...todos];
    proximos[idx] = atualizado;
    salvarAgendamentosLocais(proximos);
    return atualizado;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('admin_alterar_status_agendamento', {
    _agendamento_id: id,
    _status: status,
  });

  if (error || !data) {
    throw new Error(
      (error as { message?: string } | null)?.message ||
        obterMensagemErroSegura(error, 'Não foi possível atualizar o status do agendamento.'),
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return AgendamentoArmazenadoSchema.parse(row);
}

export async function marcarComissaoPaga(
  agendamentoIds: string[],
  siteId: string,
  paga = true,
): Promise<Agendamento[]> {
  if (agendamentoIds.length === 0) return [];
  const alvoSet = new Set(agendamentoIds);

  if (appMode === 'local') {
    const todos = lerAgendamentosLocais();
    const atualizados: Agendamento[] = [];
    const proximos = todos.map((ag) => {
      if (ag.site_id !== siteId || !alvoSet.has(ag.id) || ag.status !== 'concluido') {
        return ag;
      }
      const novo: Agendamento = { ...ag, comissao_paga: Boolean(paga) };
      atualizados.push(novo);
      return novo;
    });
    salvarAgendamentosLocais(proximos);
    return atualizados;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('admin_marcar_comissao_paga', {
    _site_id: siteId,
    _agendamento_ids: agendamentoIds,
    _paga: Boolean(paga),
  });

  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível atualizar o pagamento da comissão.'),
    );
  }

  const rows = Array.isArray(data) ? data : [];
  return rows.map((r) => AgendamentoArmazenadoSchema.parse(r));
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

    const agendaCfg = obterAgendaConfig(site);
    const equipe = garantirSeedLegadoLocal(site);
    const servicosIds = atual.servicos.map((s) => s.id);
    const profIdReq =
      profissionalId !== undefined
        ? profissionalId === 'qualquer'
          ? null
          : profissionalId
        : atual.profissional_id;

    let profEscolhida: Profissional | null = null;
    if (profIdReq) {
      const encontrada = equipe.find((p) => p.id === profIdReq || p.codigo_publico === profIdReq);
      if (!encontrada || encontrada.site_id !== site.id || !encontrada.ativo || encontrada.excluido_em) {
        throw new Error('Profissional indisponível ou pertencente a outro site.');
      }
      if (
        !profissionalRealizaTodosServicos(
          encontrada.servicos.map((v) => v.servico_id),
          servicosIds,
        )
      ) {
        throw new Error('A profissional selecionada não realiza os serviços deste agendamento.');
      }
      profEscolhida = encontrada;
    }

    const resSrv = profEscolhida
      ? resolverServicosComOverrides({
          servicosSite: site.config.servicos,
          servicoIds: servicosIds,
          intervaloEntreMin: agendaCfg.intervalo_entre_min,
          profissional: profEscolhida,
        })
      : {
          snapshots: atual.servicos,
          duracaoTotalMin: atual.duracao_total_min,
          precoTotal: atual.preco_total,
        };
    const novoFim = calcularFim(novoInicio, resSrv.duracaoTotalMin);

    const erroEscala = validarEscalaIntervaloProfissional({
      horariosSalao: site.config.horarios,
      agendaCfg,
      profissional: profEscolhida,
      inicio: novoInicio,
      fim: novoFim,
    });
    if (erroEscala) {
      throw new Error(erroEscala);
    }

    const outros = todos.filter((ag) => ag.id !== atual.id && ag.site_id === atual.site_id && ag.status !== 'cancelado');
    const conflito = profEscolhida
      ? outros.some((ag) =>
          conflitaComProfissional(ag, profEscolhida!, { inicio: novoInicio, fim: novoFim }),
        )
      : outros.some(
          (ag) =>
            (ag.profissional_id ?? null) === null &&
            temConflito({ inicio: novoInicio, fim: novoFim }, ag),
        );
    if (conflito) {
      throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
    }

    const atualizado: Agendamento = {
      ...atual,
      profissional_id: profEscolhida ? profEscolhida.id : null,
      profissional_nome: profEscolhida ? profEscolhida.nome : null,
      servicos: resSrv.snapshots,
      duracao_total_min: resSrv.duracaoTotalMin,
      preco_total: resSrv.precoTotal,
      inicio: novoInicio.toISOString(),
      fim: novoFim.toISOString(),
      status: 'confirmado',
      valor_servico: null,
      comissao_percent: null,
      comissao_valor: null,
      comissao_paga: false,
    };

    const proximos = [...todos];
    proximos[idx] = atualizado;
    salvarAgendamentosLocais(proximos);
    return atualizado;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase.rpc('admin_remarcar_agendamento', {
    _agendamento_id: id,
    _novo_inicio: novoInicio.toISOString(),
    _profissional_id:
      profissionalId !== undefined
        ? profissionalId === 'qualquer'
          ? null
          : profissionalId
        : null,
    _alterar_profissional: profissionalId !== undefined,
  });

  if (error || !data) {
    if ((error as { code?: string } | null)?.code === '23P01') {
      throw new Error('Esse horário acabou de ser ocupado, escolha outro.');
    }
    throw new Error(
      (error as { message?: string } | null)?.message ||
        obterMensagemErroSegura(error, 'Não foi possível remarcar o agendamento.'),
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return AgendamentoArmazenadoSchema.parse(row);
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
