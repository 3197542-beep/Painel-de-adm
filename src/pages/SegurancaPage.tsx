import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  adminListarAuditoria,
  type EventoAuditoria,
} from '../data/auditoriaRepo';
import { formatarDataHoraBR } from '../lib/metricas';

/**
 * Tela Segurança: últimos eventos da auditoria (RPC admin_listar_auditoria).
 * Destaca falhas de login do dono e ações destrutivas. Se a RPC ainda não
 * existir no banco, mostra aviso de ativação pendente sem quebrar.
 */

function ehFalhaLoginDono(evento: EventoAuditoria): boolean {
  const texto = `${evento.acao} ${evento.resumo}`.toLowerCase();
  return /login/.test(texto) && /(falha|erro|negad|bloque|incorret)/.test(texto);
}

function ehDestrutiva(evento: EventoAuditoria): boolean {
  const texto = `${evento.acao} ${evento.resumo}`.toLowerCase();
  return /(exclu|delete|remov|desativ|revog|suspend|suspens|apag)/.test(texto);
}

export function SegurancaPage() {
  const [eventos, setEventos] = useState<EventoAuditoria[]>([]);
  const [ativacaoPendente, setAtivacaoPendente] = useState(false);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const resultado = await adminListarAuditoria(100);
      setEventos(resultado.eventos);
      setAtivacaoPendente(resultado.ativacaoPendente);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar a auditoria.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-sky-500" />
            Segurança
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Últimos eventos de auditoria do painel (logins, alterações e
            exclusões).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void carregar()}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white/70 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-50 dark:border-sky-400/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {ativacaoPendente && !loading && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Auditoria ainda não ativada no banco</p>
            <p className="mt-1 text-xs leading-relaxed">
              Ative a segurança no banco (rode o SQL de segurança no Supabase)
              para começar a registrar e ver os eventos aqui. O restante do
              painel continua funcionando normalmente.
            </p>
          </div>
        </div>
      )}

      {erro && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      <div className="vw-glass-card rounded-2xl p-5 sm:p-6">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando eventos...
          </div>
        ) : eventos.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {ativacaoPendente
              ? 'Nenhum evento para mostrar enquanto a auditoria não for ativada.'
              : 'Nenhum evento de auditoria registrado ainda.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-white/5">
            {eventos.map((evento, idx) => {
              const falhaLogin = ehFalhaLoginDono(evento);
              const destrutiva = !falhaLogin && ehDestrutiva(evento);
              return (
                <li
                  key={evento.id || idx}
                  className={`flex flex-wrap items-start gap-x-4 gap-y-1 py-3 ${
                    falhaLogin || destrutiva
                      ? '-mx-2 rounded-xl bg-rose-500/5 px-2'
                      : ''
                  }`}
                >
                  <span className="font-mono-tabular shrink-0 text-xs text-slate-500 dark:text-slate-400">
                    {formatarDataHoraBR(evento.criado_em)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <span>{evento.acao || 'Evento'}</span>
                      {falhaLogin && (
                        <span className="rounded-lg bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-600 dark:text-rose-300">
                          Falha de login
                        </span>
                      )}
                      {destrutiva && (
                        <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                          Ação destrutiva
                        </span>
                      )}
                    </p>
                    {evento.resumo && (
                      <p className="mt-0.5 break-words text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {evento.resumo}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {[evento.ator, evento.tabela]
                        .filter(Boolean)
                        .join(' · ')}
                      {evento.registro_id && (
                        <span className="font-mono-tabular">
                          {' '}
                          · {evento.registro_id}
                        </span>
                      )}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
