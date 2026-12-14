import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { ConfiguracaoAusente } from '../components/ConfiguracaoAusente';
import { LOGOUT_INATIVIDADE_KEY } from '../components/ProtectedRoute';
import { useAuth } from '../contexts/AuthContext';
import { MENSAGEM_RECUPERACAO_GENERICA } from '../lib/recuperacaoSenha';
import { supabase } from '../lib/supabase';

export function LoginPage() {
  const { mode, user, lockoutUntil, signIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [avisoInatividade, setAvisoInatividade] = useState(false);

  useEffect(() => {
    let porInatividade = searchParams.get('motivo') === 'inatividade';
    try {
      if (sessionStorage.getItem(LOGOUT_INATIVIDADE_KEY) === '1') {
        porInatividade = true;
        sessionStorage.removeItem(LOGOUT_INATIVIDADE_KEY);
      }
    } catch {
      // sessionStorage indisponível
    }
    setAvisoInatividade(porInatividade);
  }, [searchParams]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avisoRecuperacao, setAvisoRecuperacao] = useState<string | null>(null);
  const [enviandoRecuperacao, setEnviandoRecuperacao] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const senhaRedefinida = searchParams.get('senha') === 'redefinida';

  useEffect(() => {
    if (!lockoutUntil) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutUntil]);

  if (mode === 'nao-configurado') {
    return <ConfiguracaoAusente />;
  }

  if (mode === 'local') {
    return <Navigate to="/" replace />;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Informe e-mail e senha.');
      return;
    }

    if (password.length < 12) {
      setError('E-mail ou senha incorretos.');
      return;
    }

    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    navigate('/');
  };

  const handleEsqueciSenha = async () => {
    setError(null);
    setAvisoRecuperacao(null);

    if (!email.trim()) {
      setError('Informe seu e-mail no campo acima para receber o link de recuperação.');
      return;
    }

    setEnviandoRecuperacao(true);
    try {
      await supabase?.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
    } catch {
      // Mensagem genérica abaixo em qualquer caso: nunca revelar se a
      // conta existe nem detalhes do erro.
    }
    setEnviandoRecuperacao(false);
    setAvisoRecuperacao(MENSAGEM_RECUPERACAO_GENERICA);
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
            <p className="text-xs text-slate-400">Autenticação via Supabase</p>
          </div>
        </div>

        {senhaRedefinida && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            Senha redefinida. Entre com a nova senha.
          </div>
        )}

        {avisoInatividade && (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            Sessão encerrada por inatividade (30 minutos sem uso). Entre novamente.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">E-mail</label>
            <input
              type="email"
              maxLength={255}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@seudominio.com"
              className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Senha (mínimo 12 caracteres)
            </label>
            <input
              type="password"
              maxLength={128}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
            disabled={submitting || secondsLeft > 0}
            className="vw-btn-primary flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            <span>
              {submitting ? 'Aguarde...' : secondsLeft > 0 ? `Aguarde ${secondsLeft}s` : 'Entrar'}
            </span>
          </button>
        </form>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={handleEsqueciSenha}
            disabled={enviandoRecuperacao}
            className="text-xs font-semibold text-sky-300 hover:text-sky-200 disabled:opacity-50"
          >
            {enviandoRecuperacao ? 'Enviando...' : 'Esqueci minha senha'}
          </button>
        </div>

        {avisoRecuperacao && (
          <div className="mt-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
            {avisoRecuperacao}
          </div>
        )}

        <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
          <div className="flex items-center gap-1.5 font-semibold text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
            <span>Proteção recomendada no Supabase</span>
          </div>
          <p className="mt-1">
            Cadastro público desativado — só o administrador entra. Mantenha{' '}
            <strong>Rate Limit</strong> e <strong>CAPTCHA</strong> ativos em{' '}
            <code className="text-sky-300">Authentication &gt; Settings</code>.
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-400">
          <span>Acesso protegido por RLS</span>
          <Link to="/site" className="font-semibold text-sky-300 hover:text-sky-200">
            Gate do Site
          </Link>
        </div>
      </div>
    </div>
  );
}
