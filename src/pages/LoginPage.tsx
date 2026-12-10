import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { mode, user, lockoutUntil, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [aba, setAba] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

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

  if (mode === 'local') {
    return <Navigate to="/" replace />;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim() || !password) {
      setError('Informe e-mail e senha.');
      return;
    }

    if (password.length < 8) {
      setError(
        aba === 'criar'
          ? 'A senha deve ter no mínimo 8 caracteres.'
          : 'E-mail ou senha incorretos.',
      );
      return;
    }

    setSubmitting(true);
    if (aba === 'entrar') {
      const res = await signIn(email, password);
      setSubmitting(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      navigate('/');
    } else {
      const res = await signUp(email, password);
      setSubmitting(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      setInfo(res.message ?? 'Cadastro registrado. Aguarde liberação de acesso.');
    }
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

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-sky-400/15 bg-slate-950/60 p-1">
          <button
            type="button"
            onClick={() => {
              setAba('entrar');
              setError(null);
              setInfo(null);
            }}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
              aba === 'entrar' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setAba('criar');
              setError(null);
              setInfo(null);
            }}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
              aba === 'criar' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Criar conta
          </button>
        </div>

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
              Senha (mínimo 8 caracteres)
            </label>
            <input
              type="password"
              minLength={8}
              maxLength={128}
              autoComplete={aba === 'entrar' ? 'current-password' : 'new-password'}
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

          {info && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || (aba === 'entrar' && secondsLeft > 0)}
            className="vw-btn-primary flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {aba === 'entrar' ? <Lock className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            <span>
              {submitting
                ? 'Aguarde...'
                : aba === 'entrar' && secondsLeft > 0
                  ? `Aguarde ${secondsLeft}s`
                  : aba === 'entrar'
                    ? 'Entrar'
                    : 'Criar conta'}
            </span>
          </button>
        </form>

        <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
          <div className="flex items-center gap-1.5 font-semibold text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
            <span>Proteção recomendada no Supabase</span>
          </div>
          <p className="mt-1">
            Ative <strong>Rate Limit</strong> e <strong>CAPTCHA</strong> em{' '}
            <code className="text-sky-300">Authentication &gt; Settings</code> e desative o cadastro público após criar seu admin.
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
