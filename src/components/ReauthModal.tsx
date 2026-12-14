import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import { createClient } from '@supabase/supabase-js';
import { KeyRound, Loader2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  appMode,
  supabase,
  supabaseAnonKeyPublica,
  supabaseUrlPublica,
} from '../lib/supabase';

/**
 * Reautenticação do admin antes de ações destrutivas/sensíveis (excluir
 * cliente/site, alterar acesso do dono): pede a senha de novo, com validade
 * de 10 minutos. Guarda só o timestamp da última reautenticação
 * (sessionStorage) — nunca a senha.
 *
 * Decisão reauth × MFA (aal2): validar com signInWithPassword no cliente
 * principal criaria uma sessão nova aal1 e derrubaria o aal2 (o MfaGate
 * pediria o código TOTP de novo e a ação pendente se perderia). Por isso a
 * senha é validada num cliente Supabase EFÊMERO (persistSession: false,
 * storage próprio), que prova o conhecimento da senha sem tocar na sessão
 * principal — o aal2 é preservado e não há bypass: sem senha correta, a
 * ação não prossegue. A sessão efêmera é encerrada com scope 'local'
 * (revoga só ela; 'global' derrubaria as sessões reais do admin).
 */

const REAUTH_VALIDADE_MS = 10 * 60_000;
const REAUTH_STORAGE_KEY = 'visaoweb:reauth-em';
const MAX_TENTATIVAS = 5;
const BLOQUEIO_MS = 60_000;

interface ReauthContextValue {
  /**
   * Resolve true se o admin está reautenticado (agora ou há menos de
   * 10 min); false se cancelou/errou até bloquear. No modo local de
   * desenvolvimento resolve true (não há senha).
   */
  exigirReautenticacao: (motivo?: string) => Promise<boolean>;
}

const ReauthContext = createContext<ReauthContextValue | undefined>(undefined);

function reauthAindaValida(): boolean {
  try {
    const bruto = sessionStorage.getItem(REAUTH_STORAGE_KEY);
    const em = bruto ? Number(bruto) : NaN;
    return Number.isFinite(em) && Date.now() - em < REAUTH_VALIDADE_MS;
  } catch {
    return false;
  }
}

function marcarReautenticado(): void {
  try {
    sessionStorage.setItem(REAUTH_STORAGE_KEY, String(Date.now()));
  } catch {
    // sessionStorage indisponível: a próxima ação pede a senha de novo.
  }
}

export function ReauthProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState<string | null>(null);
  const [senha, setSenha] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativas, setTentativas] = useState(0);
  const [bloqueadoAte, setBloqueadoAte] = useState<number | null>(null);
  const resolverRef = useRef<((ok: boolean) => void) | null>(null);

  const fechar = useCallback((ok: boolean) => {
    setAberto(false);
    setSenha('');
    setErro(null);
    setBusy(false);
    const resolver = resolverRef.current;
    resolverRef.current = null;
    resolver?.(ok);
  }, []);

  const exigirReautenticacao = useCallback(
    (motivoAcao?: string): Promise<boolean> => {
      if (appMode === 'local') return Promise.resolve(true);
      if (appMode !== 'supabase' || !supabase || !user?.email) {
        return Promise.resolve(false);
      }
      if (reauthAindaValida()) return Promise.resolve(true);
      // Se já há um modal aberto, reaproveita a mesma promessa.
      if (resolverRef.current) {
        return new Promise<boolean>((resolve) => {
          const anterior = resolverRef.current;
          resolverRef.current = (ok) => {
            anterior?.(ok);
            resolve(ok);
          };
        });
      }
      setMotivo(motivoAcao ?? null);
      setSenha('');
      setErro(null);
      setAberto(true);
      return new Promise<boolean>((resolve) => {
        resolverRef.current = resolve;
      });
    },
    [user?.email],
  );

  const confirmar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    if (busy) return;
    if (bloqueadoAte && Date.now() < bloqueadoAte) {
      const segs = Math.ceil((bloqueadoAte - Date.now()) / 1000);
      setErro(`Muitas tentativas incorretas. Aguarde ${segs}s.`);
      return;
    }
    if (!senha) {
      setErro('Digite sua senha para continuar.');
      return;
    }
    if (!user?.email) {
      fechar(false);
      return;
    }
    setBusy(true);
    setErro(null);
    try {
      const efemero = createClient(supabaseUrlPublica, supabaseAnonKeyPublica, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          storageKey: 'visaoweb-reauth-efemero',
        },
      });
      const { error } = await efemero.auth.signInWithPassword({
        email: user.email,
        password: senha,
      });
      if (error) {
        const proximas = tentativas + 1;
        if (proximas >= MAX_TENTATIVAS) {
          setTentativas(0);
          setBloqueadoAte(Date.now() + BLOQUEIO_MS);
          setErro('Muitas tentativas incorretas. Aguarde 60 segundos.');
        } else {
          setTentativas(proximas);
          setErro('Senha incorreta. Tente novamente.');
        }
        setSenha('');
        setBusy(false);
        return;
      }
      // Encerra só a sessão efêmera; a sessão principal (aal2) não é tocada.
      try {
        await efemero.auth.signOut({ scope: 'local' });
      } catch {
        // Sessão efêmera em memória é descartada de qualquer forma.
      }
      setTentativas(0);
      setBloqueadoAte(null);
      marcarReautenticado();
      fechar(true);
    } catch {
      setErro('Não foi possível validar a senha agora. Tente novamente.');
      setBusy(false);
    }
  };

  return (
    <ReauthContext.Provider value={{ exigirReautenticacao }}>
      {children}
      {aberto && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="vw-glass-card w-full max-w-md rounded-2xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Confirme sua senha
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {motivo
                      ? `Para ${motivo}, confirme a senha do administrador.`
                      : 'Esta ação exige confirmar a senha do administrador.'}{' '}
                    Vale por 10 minutos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fechar(false)}
                disabled={busy}
                aria-label="Cancelar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-white/5 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void confirmar(e)} className="mt-5 space-y-3">
              <input
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="current-password"
                autoFocus
                placeholder="Senha do administrador"
                className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
              {erro && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  {erro}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => fechar(false)}
                  disabled={busy}
                  className="min-h-[40px] rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="vw-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {busy ? 'Validando...' : 'Confirmar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ReauthContext.Provider>
  );
}

export function useReauth(): ReauthContextValue {
  const ctx = useContext(ReauthContext);
  if (!ctx) {
    throw new Error('useReauth deve ser utilizado dentro de ReauthProvider');
  }
  return ctx;
}
