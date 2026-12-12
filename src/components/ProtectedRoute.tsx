import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertTriangle, Copy, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { NotFoundPage } from '../pages/NotFoundPage';

/**
 * AVISO DE SEGURANÇA (Camada 2):
 * A verificação de sessão e papel ('admin') neste componente serve APENAS
 * para controle de interface (esconder telas de quem não tem permissão).
 * A barreira real de segurança é o RLS (Row Level Security) no PostgreSQL
 * (Camada 3): qualquer requisição direta forjada à API do Supabase sem papel
 * 'admin' em public.user_roles falhará no banco de dados.
 */
export function ProtectedRoute({
  children,
  notFoundOnNonAdmin = false,
}: {
  children: React.ReactNode;
  notFoundOnNonAdmin?: boolean;
}) {
  const { mode, user, role, loading, authError, signOut, refreshAuth } = useAuth();
  const location = useLocation();
  const [copiedUuid, setCopiedUuid] = React.useState(false);

  if (mode === 'local') {
    return <>{children}</>;
  }

  if (authError) {
    return (
      <div className="vw-bg-canvas flex min-h-screen items-center justify-center p-4 text-slate-100">
        <div className="vw-glass-card w-full max-w-md space-y-4 rounded-2xl p-6">
          <div className="flex items-center gap-2 text-rose-400">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <h1 className="text-base font-bold text-white">Falha na autenticação</h1>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">{authError}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void refreshAuth()}
              className="vw-btn-primary min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              Tentar novamente
            </button>
            {user && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="min-h-[40px] rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
              >
                Sair
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="vw-bg-canvas flex min-h-screen items-center justify-center p-4 text-slate-300">
        <div className="vw-glass-card rounded-2xl px-6 py-4 text-sm">
          Verificando sessão e permissões...
        </div>
      </div>
    );
  }

  if (!user) {
    if (notFoundOnNonAdmin || location.pathname.startsWith('/mapa-clientes')) {
      return <NotFoundPage />;
    }
    return <Navigate to="/login" replace />;
  }

  if (role !== 'admin') {
    if (notFoundOnNonAdmin || location.pathname.startsWith('/mapa-clientes')) {
      return <NotFoundPage />;
    }
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(user.id);
        setCopiedUuid(true);
        setTimeout(() => setCopiedUuid(false), 2000);
      } catch {
        // Clipboard indisponível
      }
    };

    return (
      <div className="vw-bg-canvas flex min-h-screen items-center justify-center p-4 text-slate-100">
        <div className="vw-glass-card w-full max-w-lg space-y-4 rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Seu acesso ainda não foi liberado</h1>
              <p className="text-xs text-slate-400">
                Novas contas não recebem permissões automáticas por segurança.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-xs">
            <p className="text-slate-400">Seu UUID:</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="font-mono-tabular truncate text-sky-300">{user.id}</code>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
              >
                <Copy className="h-3 w-3" />
                <span>{copiedUuid ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void refreshAuth()}
              className="vw-btn-primary min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="min-h-[40px] rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
            >
              Sair
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
