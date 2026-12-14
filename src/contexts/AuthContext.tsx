import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { registrarErroSeguro } from '../lib/metricas';
import { appMode, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AppMode, AppRole } from '../types/cliente';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;
const MIN_PASSWORD_LEN = 12;

interface AuthContextValue {
  mode: AppMode;
  isConfigured: boolean;
  session: Session | null;
  user: User | null;
  role: AppRole | null;
  loading: boolean;
  authError: string | null;
  failedAttempts: number;
  lockoutUntil: number | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null; message?: string }>;
  signOut: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(appMode === 'local' ? 'admin' : null);
  const [loading, setLoading] = useState<boolean>(appMode === 'supabase');
  const [authError, setAuthError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);

  // Papel vem SEMPRE do banco (user_roles), nunca de localStorage, user_metadata ou URL.
  const fetchUserRole = useCallback(async (userId: string): Promise<AppRole | null> => {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);

    if (error) {
      registrarErroSeguro('fetch_user_role', error);
      setAuthError('Não foi possível validar suas permissões de acesso.');
      return null;
    }

    const roles = (data ?? []).map((row) => row.role as AppRole);
    if (roles.includes('admin')) return 'admin';
    if (roles.includes('client')) return 'client';
    return null;
  }, []);

  const loadSession = useCallback(async () => {
    if (!supabase) {
      // Fail-closed: só o modo local de desenvolvimento (opt-in explícito)
      // entra como admin. 'nao-configurado' não libera papel nenhum.
      setRole(appMode === 'local' ? 'admin' : null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setAuthError(null);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        registrarErroSeguro('auth_get_session', error);
        setAuthError('Não foi possível validar sua sessão. Tente novamente.');
        setSession(null);
        setUser(null);
        setRole(null);
        return;
      }

      const currentSession = data.session ?? null;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        const resolved = await fetchUserRole(currentSession.user.id);
        setRole(resolved);
      } else {
        setRole(null);
      }
    } catch (err) {
      registrarErroSeguro('auth_init', err);
      setAuthError('Falha ao conectar ao serviço de autenticação.');
    } finally {
      setLoading(false);
    }
  }, [fetchUserRole]);

  useEffect(() => {
    if (appMode !== 'supabase' || !supabase) {
      setRole(appMode === 'local' ? 'admin' : null);
      setLoading(false);
      return;
    }

    let mounted = true;
    void loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setAuthError(null);

      if (nextSession?.user) {
        void fetchUserRole(nextSession.user.id).then((resolved) => {
          if (mounted) setRole(resolved);
        });
      } else {
        setRole(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchUserRole, loadSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) {
        return {
          error:
            appMode === 'local'
              ? 'Autenticação indisponível no modo local.'
              : 'Configuração ausente: autenticação indisponível.',
        };
      }

      const agora = Date.now();
      if (lockoutUntil && agora < lockoutUntil) {
        const segs = Math.ceil((lockoutUntil - agora) / 1000);
        return { error: `Muitas tentativas inválidas. Aguarde ${segs}s para tentar novamente.` };
      }

      if (password.length < MIN_PASSWORD_LEN) {
        return { error: 'E-mail ou senha incorretos.' };
      }

      setAuthError(null);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        registrarErroSeguro('auth_sign_in', error);
        const nextAttempts = failedAttempts + 1;
        if (nextAttempts >= MAX_LOGIN_ATTEMPTS) {
          setFailedAttempts(0);
          setLockoutUntil(Date.now() + LOCKOUT_MS);
          return {
            error: 'Muitas tentativas incorretas. Aguarde 60 segundos antes de tentar novamente.',
          };
        }
        setFailedAttempts(nextAttempts);
        // Mensagem genérica sem revelar se o e-mail existe
        return { error: 'E-mail ou senha incorretos.' };
      }

      setFailedAttempts(0);
      setLockoutUntil(null);

      if (data.user) {
        const resolved = await fetchUserRole(data.user.id);
        setRole(resolved);
      }
      return { error: null };
    },
    [failedAttempts, fetchUserRole, lockoutUntil],
  );

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      return {
        error:
          appMode === 'local'
            ? 'Autenticação indisponível no modo local.'
            : 'Configuração ausente: autenticação indisponível.',
      };
    }

    if (password.length < MIN_PASSWORD_LEN) {
      return { error: `A senha deve ter no mínimo ${MIN_PASSWORD_LEN} caracteres.` };
    }

    setAuthError(null);
    // Nunca atribui papel automaticamente no cadastro público
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      registrarErroSeguro('auth_sign_up', error);
      return {
        error: 'Não foi possível concluir o cadastro. Verifique os dados ou se o cadastro público está desativado.',
      };
    }

    if (data.user && !data.session) {
      return {
        error: null,
        message: 'Conta criada. Confirme seu e-mail para entrar; o acesso ao painel depende da liberação do administrador.',
      };
    }

    return {
      error: null,
      message: 'Conta criada. Por segurança, novos usuários não recebem acesso automático até liberação no banco.',
    };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setRole(null);
    setAuthError(null);
    setFailedAttempts(0);
    setLockoutUntil(null);
    try {
      sessionStorage.removeItem('visaoweb:reauth-em');
    } catch {
      // sessionStorage indisponível
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        mode: appMode,
        isConfigured: isSupabaseConfigured,
        session,
        user,
        role,
        loading,
        authError,
        failedAttempts,
        lockoutUntil,
        signIn,
        signUp,
        signOut,
        refreshAuth: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider');
  }
  return ctx;
}
