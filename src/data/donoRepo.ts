import { registrarErroSeguro } from '../lib/metricas';
import { supabase } from '../lib/supabase';
import type {
  AgendamentoServicoSnapshot,
  AgendamentoStatus,
  SiteBloqueioIntervalo,
  SiteHorarioItem,
  SiteImagem,
  SiteServicoItem,
} from '../sites/types';
import type { DonoFinanceiro, DonoFinanceiroPeriodo } from '../lib/dono';

export interface DonoLoginResultado {
  token: string;
  expira_em: string;
  slug: string;
  publicado: boolean;
  nome_negocio: string;
  logo: SiteImagem | null;
}

export interface DonoProfissional {
  codigo: string;
  nome: string;
  especialidade: string;
  ativo: boolean;
}

export interface DonoAgendamento {
  id: string;
  profissional_codigo: string | null;
  profissional_nome: string | null;
  nome_cliente: string;
  telefone: string;
  servicos: AgendamentoServicoSnapshot[];
  duracao_total_min: number;
  preco_total: number;
  valor_servico: number | null;
  inicio: string;
  fim: string;
  status: AgendamentoStatus;
  observacao: string;
  created_at: string;
}

export interface DonoPainel {
  slug: string;
  publicado: boolean;
  nome_negocio: string;
  logo: SiteImagem | null;
  cor_principal: string | null;
  cor_destaque: string | null;
  servicos: SiteServicoItem[];
  horarios: SiteHorarioItem[];
  whatsapp: string;
  endereco: string;
  instagram: string;
  agenda_ativa: boolean;
  bloqueios: SiteBloqueioIntervalo[];
  profissionais: DonoProfissional[];
  agendamentos: DonoAgendamento[];
  financeiro: DonoFinanceiro;
}

export interface DonoAcessoStatus {
  site_id: string;
  senha_definida: boolean;
  atualizado_em: string | null;
  ultimo_login_em: string | null;
  bloqueado_ate: string | null;
}

const MENSAGEM_SEM_BANCO =
  'O painel do dono ainda não foi ativado no banco. Avise o administrador.';

function traduzirErroRpc(erro: { message?: string; code?: string } | null): Error {
  const mensagem = erro?.message ?? '';
  if (
    erro?.code === 'PGRST202' ||
    /could not find the function|function .* does not exist|schema cache/i.test(mensagem)
  ) {
    return new Error(MENSAGEM_SEM_BANCO);
  }
  // As RPCs levantam mensagens prontas em pt-BR para o dono/admin.
  if (mensagem && mensagem.length <= 240 && !/postgres|relation|column|syntax/i.test(mensagem)) {
    return new Error(mensagem);
  }
  return new Error('Não foi possível concluir agora. Tente de novo.');
}

async function rpc<T>(nome: string, params: Record<string, unknown>): Promise<T> {
  if (!supabase) {
    throw new Error('O painel do dono funciona apenas na versão online do sistema.');
  }
  const { data, error } = await supabase.rpc(nome, params);
  if (error) {
    registrarErroSeguro(`dono_${nome}`, error);
    throw traduzirErroRpc(error);
  }
  return data as T;
}

function numero(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
}

function normalizarPeriodo(raw: unknown): DonoFinanceiroPeriodo {
  const obj = (raw ?? {}) as Record<string, unknown>;
  return {
    recebido: numero(obj.recebido),
    previsto: numero(obj.previsto),
    concluidos: Math.trunc(numero(obj.concluidos)),
    confirmados: Math.trunc(numero(obj.confirmados)),
    ticket_medio: numero(obj.ticket_medio),
  };
}

function normalizarAgendamento(raw: unknown): DonoAgendamento {
  const obj = (raw ?? {}) as Record<string, unknown>;
  return {
    id: String(obj.id ?? ''),
    profissional_codigo:
      typeof obj.profissional_codigo === 'string' ? obj.profissional_codigo : null,
    profissional_nome:
      typeof obj.profissional_nome === 'string' ? obj.profissional_nome : null,
    nome_cliente: String(obj.nome_cliente ?? ''),
    telefone: String(obj.telefone ?? ''),
    servicos: Array.isArray(obj.servicos)
      ? (obj.servicos as AgendamentoServicoSnapshot[])
      : [],
    duracao_total_min: Math.trunc(numero(obj.duracao_total_min)),
    preco_total: numero(obj.preco_total),
    valor_servico: obj.valor_servico === null || obj.valor_servico === undefined
      ? null
      : numero(obj.valor_servico),
    inicio: String(obj.inicio ?? ''),
    fim: String(obj.fim ?? ''),
    status: (obj.status as AgendamentoStatus) ?? 'confirmado',
    observacao: String(obj.observacao ?? ''),
    created_at: String(obj.created_at ?? ''),
  };
}

export async function donoLogin(slug: string, senha: string): Promise<DonoLoginResultado> {
  const data = await rpc<Record<string, unknown>>('dono_login', {
    _slug: slug,
    _senha: senha,
  });
  // Segurança v2: falhas retornam { erro } em vez de exceção, para o
  // contador de tentativas/bloqueio persistir no banco (raise faria rollback).
  if (typeof data.erro === 'string' && data.erro) {
    throw new Error(data.erro);
  }
  return {
    token: String(data.token ?? ''),
    expira_em: String(data.expira_em ?? ''),
    slug: String(data.slug ?? slug),
    publicado: Boolean(data.publicado),
    nome_negocio: String(data.nome_negocio ?? slug),
    logo: (data.logo as SiteImagem | null) ?? null,
  };
}

export async function donoLogout(slug: string, token: string): Promise<void> {
  try {
    await rpc<boolean>('dono_logout', { _slug: slug, _token: token });
  } catch {
    // Sair nunca deve travar a tela; a sessão local é apagada de qualquer forma.
  }
}

export async function donoObterPainel(slug: string, token: string): Promise<DonoPainel> {
  const data = await rpc<Record<string, unknown>>('dono_obter_painel', {
    _slug: slug,
    _token: token,
  });
  const financeiroRaw = (data.financeiro ?? {}) as Record<string, unknown>;
  return {
    slug: String(data.slug ?? slug),
    publicado: Boolean(data.publicado),
    nome_negocio: String(data.nome_negocio ?? slug),
    logo: (data.logo as SiteImagem | null) ?? null,
    cor_principal: typeof data.cor_principal === 'string' ? data.cor_principal : null,
    cor_destaque: typeof data.cor_destaque === 'string' ? data.cor_destaque : null,
    servicos: Array.isArray(data.servicos) ? (data.servicos as SiteServicoItem[]) : [],
    horarios: Array.isArray(data.horarios) ? (data.horarios as SiteHorarioItem[]) : [],
    whatsapp: String(data.whatsapp ?? ''),
    endereco: String(data.endereco ?? ''),
    instagram: String(data.instagram ?? ''),
    agenda_ativa: Boolean(data.agenda_ativa),
    bloqueios: Array.isArray(data.bloqueios)
      ? (data.bloqueios as SiteBloqueioIntervalo[])
      : [],
    profissionais: Array.isArray(data.profissionais)
      ? (data.profissionais as DonoProfissional[])
      : [],
    agendamentos: Array.isArray(data.agendamentos)
      ? data.agendamentos.map(normalizarAgendamento)
      : [],
    financeiro: {
      hoje: normalizarPeriodo(financeiroRaw.hoje),
      semana: normalizarPeriodo(financeiroRaw.semana),
      mes: normalizarPeriodo(financeiroRaw.mes),
    },
  };
}

export async function donoAlterarStatus(params: {
  slug: string;
  token: string;
  agendamentoId: string;
  status: AgendamentoStatus;
}): Promise<DonoAgendamento> {
  const data = await rpc<unknown>('dono_alterar_status', {
    _slug: params.slug,
    _token: params.token,
    _agendamento_id: params.agendamentoId,
    _status: params.status,
  });
  return normalizarAgendamento(data);
}

export async function donoRemarcar(params: {
  slug: string;
  token: string;
  agendamentoId: string;
  novoInicioIso: string;
  profissionalCodigo?: string | null;
  alterarProfissional?: boolean;
}): Promise<DonoAgendamento> {
  const data = await rpc<unknown>('dono_remarcar', {
    _slug: params.slug,
    _token: params.token,
    _agendamento_id: params.agendamentoId,
    _novo_inicio: params.novoInicioIso,
    _profissional_codigo: params.profissionalCodigo ?? null,
    _alterar_profissional: Boolean(params.alterarProfissional),
  });
  return normalizarAgendamento(data);
}

export async function donoCriarBloqueio(params: {
  slug: string;
  token: string;
  inicioIso: string;
  fimIso: string;
  profissionalCodigo?: string | null;
  motivo?: string;
}): Promise<SiteBloqueioIntervalo> {
  return rpc<SiteBloqueioIntervalo>('dono_criar_bloqueio', {
    _slug: params.slug,
    _token: params.token,
    _inicio: params.inicioIso,
    _fim: params.fimIso,
    _profissional_codigo: params.profissionalCodigo ?? null,
    _motivo: params.motivo ?? '',
  });
}

export async function donoRemoverBloqueio(params: {
  slug: string;
  token: string;
  bloqueioId: string;
}): Promise<void> {
  await rpc<boolean>('dono_remover_bloqueio', {
    _slug: params.slug,
    _token: params.token,
    _bloqueio_id: params.bloqueioId,
  });
}

export async function donoTrocarSenha(params: {
  slug: string;
  token: string;
  senhaAtual: string;
  novaSenha: string;
}): Promise<void> {
  await rpc<boolean>('dono_trocar_senha', {
    _slug: params.slug,
    _token: params.token,
    _senha_atual: params.senhaAtual,
    _nova_senha: params.novaSenha,
  });
}

export async function adminListarAcessosDono(): Promise<DonoAcessoStatus[]> {
  const data = await rpc<unknown>('admin_listar_acessos_dono', {});
  if (!Array.isArray(data)) return [];
  return data.map((raw) => {
    const obj = (raw ?? {}) as Record<string, unknown>;
    return {
      site_id: String(obj.site_id ?? ''),
      senha_definida: Boolean(obj.senha_definida),
      atualizado_em: typeof obj.atualizado_em === 'string' ? obj.atualizado_em : null,
      ultimo_login_em:
        typeof obj.ultimo_login_em === 'string' ? obj.ultimo_login_em : null,
      bloqueado_ate: typeof obj.bloqueado_ate === 'string' ? obj.bloqueado_ate : null,
    };
  });
}

export async function adminDefinirSenhaDono(siteId: string, senha: string): Promise<void> {
  await rpc<boolean>('admin_definir_senha_dono', {
    _site_id: siteId,
    _senha: senha,
  });
}

export async function adminRemoverAcessoDono(siteId: string): Promise<void> {
  await rpc<boolean>('admin_remover_acesso_dono', { _site_id: siteId });
}

/**
 * Revoga todas as sessões abertas do dono deste site (RPC nova da frente
 * SQL). Se a função ainda não existir no banco, erro amigável pedindo para
 * ativar a segurança — sem quebrar o restante do modal.
 */
export async function adminRevogarSessoesDono(siteId: string): Promise<void> {
  if (!supabase) {
    throw new Error('O painel do dono funciona apenas na versão online do sistema.');
  }
  const { error } = await supabase.rpc('admin_revogar_sessoes_dono', {
    _site_id: siteId,
  });
  if (error) {
    registrarErroSeguro('admin_revogar_sessoes_dono', error);
    const mensagem = error.message ?? '';
    if (
      error.code === 'PGRST202' ||
      /could not find the function|function .* does not exist|schema cache/i.test(mensagem)
    ) {
      throw new Error(
        'Ative a segurança no banco (rode o SQL de segurança no Supabase) para poder revogar as sessões do dono.',
      );
    }
    throw traduzirErroRpc(error);
  }
}
