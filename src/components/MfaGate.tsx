import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Loader2, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

/**
 * MFA (TOTP) obrigatório no painel admin: sessão precisa estar em aal2.
 *
 * - Sem fator TOTP verificado => tela de cadastro (enroll com QR code +
 *   segredo manual + código de 6 dígitos, challenge+verify).
 * - Com fator, mas sessão aal1 => tela de verificação (código).
 * - Se o MFA não estiver habilitado no projeto Supabase (erro ao
 *   list/enroll), mostra instrução clara sem loop (retry manual) e o
 *   botão Sair sempre disponível. Nunca trava em loading infinito:
 *   toda chamada tem saída para um estado com ação do usuário.
 *
 * Rotas públicas (/s/:slug, /site) e /dono/:slug NÃO passam por aqui.
 */

type EstadoMfa =
  | { tipo: 'verificando' }
  | { tipo: 'ok' }
  | { tipo: 'cadastrar'; factorId: string; qrCode: string; segredo: string }
  | { tipo: 'verificar'; factorId: string }
  | { tipo: 'erro-config'; detalhe: string };

function qrCodeSrc(qrCode: string): string {
  if (qrCode.startsWith('data:')) return qrCode;
  return `data:image/svg+xml;utf-8,${encodeURIComponent(qrCode)}`;
}

export function MfaGate({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const [estado, setEstado] = useState<EstadoMfa>({ tipo: 'verificando' });
  const [codigo, setCodigo] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const enrollIniciadoRef = useRef(false);
  const userId = user?.id ?? null;

  const avaliar = useCallback(async () => {
    if (!supabase) {
      setEstado({ tipo: 'erro-config', detalhe: 'Supabase não configurado.' });
      return;
    }
    setEstado({ tipo: 'verificando' });
    setErro(null);
    try {
      const { data: aal, error: erroAal } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (erroAal) throw erroAal;
      if (aal?.currentLevel === 'aal2') {
        setEstado({ tipo: 'ok' });
        return;
      }

      const { data: fatores, error: erroLista } =
        await supabase.auth.mfa.listFactors();
      if (erroLista) throw erroLista;

      const totpVerificado = (fatores?.totp ?? []).find(
        (f) => f.status === 'verified',
      );
      if (totpVerificado) {
        setEstado({ tipo: 'verificar', factorId: totpVerificado.id });
        return;
      }

      // Sem fator verificado: cadastra um novo. Remove fatores TOTP não
      // verificados de tentativas anteriores para não acumular lixo.
      const naoVerificados = (fatores?.all ?? []).filter(
        (f) => f.factor_type === 'totp' && f.status !== 'verified',
      );
      for (const fator of naoVerificados) {
        try {
          await supabase.auth.mfa.unenroll({ factorId: fator.id });
        } catch {
          // Segue para o enroll mesmo se a limpeza falhar.
        }
      }

      const { data: enroll, error: erroEnroll } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `Visão Web ${new Date().toISOString().slice(0, 10)}`,
        issuer: 'Visão Web',
      });
      if (erroEnroll) throw erroEnroll;
      setEstado({
        tipo: 'cadastrar',
        factorId: enroll.id,
        qrCode: enroll.totp.qr_code,
        segredo: enroll.totp.secret,
      });
    } catch (err) {
      const detalhe =
        err instanceof Error ? err.message : 'Erro ao verificar o MFA.';
      setEstado({ tipo: 'erro-config', detalhe });
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    // StrictMode monta duas vezes em dev: o ref evita enroll duplicado.
    if (enrollIniciadoRef.current) return;
    enrollIniciadoRef.current = true;
    void avaliar();
  }, [avaliar, userId]);

  const confirmarCodigo = async (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!supabase || busy) return;
    if (estado.tipo !== 'cadastrar' && estado.tipo !== 'verificar') return;
    const codigoLimpo = codigo.replace(/\D/g, '');
    if (codigoLimpo.length !== 6) {
      setErro('Digite o código de 6 dígitos do aplicativo autenticador.');
      return;
    }
    setBusy(true);
    setErro(null);
    try {
      const { data: desafio, error: erroDesafio } =
        await supabase.auth.mfa.challenge({ factorId: estado.factorId });
      if (erroDesafio) throw erroDesafio;
      const { error: erroVerify } = await supabase.auth.mfa.verify({
        factorId: estado.factorId,
        challengeId: desafio.id,
        code: codigoLimpo,
      });
      if (erroVerify) throw erroVerify;

      const { data: aal } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === 'aal2') {
        setCodigo('');
        setEstado({ tipo: 'ok' });
      } else {
        setErro('Código aceito, mas a sessão não subiu para aal2. Tente de novo.');
        enrollIniciadoRef.current = false;
        void avaliar();
      }
    } catch {
      setErro('Código inválido ou expirado. Confira o aplicativo e tente de novo.');
      setCodigo('');
    } finally {
      setBusy(false);
    }
  };

  const copiarSegredo = async (segredo: string) => {
    try {
      await navigator.clipboard.writeText(segredo);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Clipboard indisponível: o segredo está visível para copiar manual.
    }
  };

  if (estado.tipo === 'ok') {
    return <>{children}</>;
  }

  const botaoSair = (
    <button
      type="button"
      onClick={() => void signOut()}
      className="min-h-[40px] rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
    >
      Sair
    </button>
  );

  return (
    <div className="vw-bg-canvas flex min-h-screen items-center justify-center p-4 text-slate-100">
      <div className="vw-glass-card w-full max-w-md space-y-4 rounded-2xl p-6 sm:p-8">
        {estado.tipo === 'verificando' && (
          <>
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
              <h1 className="text-base font-bold text-white">
                Verificando autenticação em duas etapas...
              </h1>
            </div>
            <div className="flex flex-wrap gap-3">{botaoSair}</div>
          </>
        )}

        {estado.tipo === 'erro-config' && (
          <>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white">
                  MFA não disponível
                </h1>
                <p className="text-xs text-slate-400">
                  Autenticação em duas etapas (TOTP)
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Não foi possível usar o MFA neste projeto. Habilite o MFA/TOTP no
              dashboard do Supabase em{' '}
              <strong className="text-white">
                Authentication &gt; Multi-Factor
              </strong>{' '}
              (ative o fator TOTP / Authenticator App) e tente novamente. Sem o
              MFA ativo, o painel administrativo fica bloqueado por segurança.
            </p>
            <p className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-400">
              Detalhe técnico: {estado.detalhe}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  enrollIniciadoRef.current = true;
                  void avaliar();
                }}
                className="vw-btn-primary min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                Tentar novamente
              </button>
              {botaoSair}
            </div>
          </>
        )}

        {(estado.tipo === 'cadastrar' || estado.tipo === 'verificar') && (
          <>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white">
                  {estado.tipo === 'cadastrar'
                    ? 'Ative a autenticação em duas etapas'
                    : 'Confirme o código de segurança'}
                </h1>
                <p className="text-xs text-slate-400">
                  {estado.tipo === 'cadastrar'
                    ? 'Obrigatório para o painel administrativo'
                    : 'Digite o código do aplicativo autenticador'}
                </p>
              </div>
            </div>

            {estado.tipo === 'cadastrar' && (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-slate-300">
                  Escaneie o QR code com um aplicativo autenticador (Google
                  Authenticator, Authy etc.) e digite o código de 6 dígitos
                  para concluir. Guarde o acesso a esse aplicativo: ele será
                  pedido a cada entrada no painel.
                </p>
                <div className="flex justify-center rounded-2xl bg-white p-4">
                  <img
                    src={qrCodeSrc(estado.qrCode)}
                    alt="QR code para cadastrar o aplicativo autenticador"
                    className="h-44 w-44"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-400">
                    Sem câmera? Digite este segredo manualmente no aplicativo:
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="font-mono-tabular min-w-0 flex-1 break-all rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-[11px] text-sky-300">
                      {estado.segredo}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copiarSegredo(estado.segredo)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{copiado ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={(e) => void confirmarCodigo(e)} className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Código de 6 dígitos
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={codigo}
                  onChange={(e) =>
                    setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="000000"
                  autoFocus
                  className="font-mono-tabular w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-center text-lg tracking-[0.4em] text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                />
              </div>
              {erro && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  {erro}
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy || codigo.length !== 6}
                  className="vw-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {estado.tipo === 'cadastrar' ? 'Ativar e entrar' : 'Verificar e entrar'}
                </button>
                {botaoSair}
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
