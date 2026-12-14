import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { ConfiguracaoAusente } from '../components/ConfiguracaoAusente';
import { useAuth } from '../contexts/AuthContext';
import { validarNovaSenha } from '../lib/recuperacaoSenha';
import { supabase } from '../lib/supabase';

type Estado = 'verificando' | 'pronto' | 'invalido';

/**
 * Página pública /redefinir-senha: destino do link de recuperação enviado
 * pelo Supabase (resetPasswordForEmail). O cliente Supabase detecta a sessão
 * de recuperação na URL (detectSessionInUrl) e emite PASSWORD_RECOVERY;
 * com essa sessão, updateUser troca a senha. Fora do ProtectedRoute e sem
 * MFA — quem prova a posse do e-mail é o link. Depois de trocar, a sessão
 * de recuperação é encerrada e o login normal (com MFA) volta a valer.
 */
export function RedefinirSenhaPage() {
  const { mode } = useAuth();
  const navigate = useNavigate();
  const [estado, setEstado] = useState<Estado>('verificando');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setEstado('invalido');
      return;
    }

    let ativo = true;

    const { data: listener } = supabase.auth.onAuthStateChange((evento, session) => {
      if (!ativo) return;
      if (evento === 'PASSWORD_RECOVERY' && session) {
        setEstado('pronto');
      }
    });

    // A sessão de recuperação pode já ter sido detectada na URL antes do
    // listener ser registrado; getSession cobre esse caso. Link expirado ou
    // inválido volta com erro na URL e sem sessão.
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!ativo) return;
        setEstado((atual) =>
          atual === 'pronto' || data.session ? 'pronto' : 'invalido',
        );
      })
      .catch(() => {
        if (ativo) setEstado((atual) => (atual === 'pronto' ? atual : 'invalido'));
      });

    return () => {
      ativo = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (mode === 'nao-configurado') {
    return <ConfiguracaoAusente />;
  }

  if (mode === 'local') {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const erroValidacao = validarNovaSenha(senha, confirmacao);
    if (erroValidacao) {
      setError(erroValidacao);
      return;
    }
    if (!supabase) {
      setError('Não foi possível redefinir a senha. Peça um novo link e tente de novo.');
      return;
    }

    setSubmitting(true);
    const { error: updateError } = await supabase.auth.updateUser({ password: senha });
    if (updateError) {
      setSubmitting(false);
      setError(
        'Não foi possível redefinir a senha. O link pode ter expirado — peça um novo link na tela de login e tente de novo.',
      );
      return;
    }

    // Encerra a sessão de recuperação: o próximo acesso é pelo login normal.
    await supabase.auth.signOut().catch(() => undefined);
    setSubmitting(false);
    navigate('/login?senha=redefinida', { replace: true });
  };

  return (
    <div className="vw-bg-canvas flex min-h-screen items-center justify-center p-4 text-slate-100">
      <div className="vw-glass-card w-full max-w-md rounded-2xl p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-lg shadow-sky-500/25">
            <span className="text-xl font-bold text-white">W</span>
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Visão Web</h1>
            <p className="text-xs text-slate-400">Redefinir senha do administrador</p>
          </div>
        </div>

        {estado === 'verificando' && (
          <p className="text-sm text-slate-300">Verificando o link de recuperação...</p>
        )}

        {estado === 'invalido' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200">
              Este link de recuperação é inválido ou já expirou. Volte à tela de login e
              peça um novo link em "Esqueci minha senha".
            </div>
            <Link
              to="/login"
              className="vw-btn-primary flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
            >
              Voltar ao login
            </Link>
          </div>
        )}

        {estado === 'pronto' && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Nova senha (mínimo 12 caracteres)
              </label>
              <input
                type="password"
                maxLength={128}
                autoComplete="new-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Confirmar nova senha
              </label>
              <input
                type="password"
                maxLength={128}
                autoComplete="new-password"
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="vw-btn-primary flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              <span>{submitting ? 'Aguarde...' : 'Salvar nova senha'}</span>
            </button>
          </form>
        )}

        <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
          <div className="flex items-center gap-1.5 font-semibold text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
            <span>Acesso protegido</span>
          </div>
          <p className="mt-1">
            Depois de trocar a senha, você entra pelo login normal, com a verificação em
            duas etapas.
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-400">
          <span>Acesso protegido por RLS</span>
          <Link to="/login" className="font-semibold text-sky-300 hover:text-sky-200">
            Voltar ao login
          </Link>
        </div>
      </div>
    </div>
  );
}
