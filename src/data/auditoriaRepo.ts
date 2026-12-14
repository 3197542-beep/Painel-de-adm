import { registrarErroSeguro } from '../lib/metricas';
import { supabase } from '../lib/supabase';

export interface EventoAuditoria {
  id: string;
  criado_em: string;
  ator: string;
  acao: string;
  tabela: string;
  registro_id: string;
  resumo: string;
}

export interface ResultadoAuditoria {
  eventos: EventoAuditoria[];
  /** true quando a RPC ainda não existe no banco (SQL de segurança pendente). */
  ativacaoPendente: boolean;
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor : valor == null ? '' : String(valor);
}

/**
 * Últimos eventos de auditoria via RPC admin_listar_auditoria (contrato com
 * a frente SQL). Degradação segura: se a função ainda não existir no banco,
 * retorna ativacaoPendente=true em vez de quebrar a tela Segurança.
 */
export async function adminListarAuditoria(limite = 100): Promise<ResultadoAuditoria> {
  if (!supabase) {
    return { eventos: [], ativacaoPendente: true };
  }
  const { data, error } = await supabase.rpc('admin_listar_auditoria', {
    _limite: limite,
  });
  if (error) {
    registrarErroSeguro('admin_listar_auditoria', error);
    const mensagem = error.message ?? '';
    if (
      error.code === 'PGRST202' ||
      /could not find the function|function .* does not exist|schema cache/i.test(mensagem)
    ) {
      return { eventos: [], ativacaoPendente: true };
    }
    throw new Error('Não foi possível carregar a auditoria agora. Tente de novo.');
  }
  const lista = Array.isArray(data) ? data : [];
  return {
    ativacaoPendente: false,
    eventos: lista.map((raw) => {
      const obj = (raw ?? {}) as Record<string, unknown>;
      return {
        id: texto(obj.id),
        criado_em: texto(obj.criado_em),
        ator: texto(obj.ator),
        acao: texto(obj.acao),
        tabela: texto(obj.tabela),
        registro_id: texto(obj.registro_id),
        resumo: texto(obj.resumo),
      };
    }),
  };
}
