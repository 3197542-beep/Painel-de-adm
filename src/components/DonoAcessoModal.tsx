import { useState } from 'react';
import {
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  ShieldOff,
  Sparkles,
  UserX,
  X,
} from 'lucide-react';
import { useReauth } from './ReauthModal';
import {
  gerarSenhaForteDono,
  linkPainelDono,
  linkSitePublico,
  validarSenhaDono,
} from '../lib/dono';
import { formatarDataHoraBR } from '../lib/metricas';
import {
  adminDefinirSenhaDono,
  adminRemoverAcessoDono,
  adminRevogarSessoesDono,
  type DonoAcessoStatus,
} from '../data/donoRepo';
import type { SiteGerado } from '../sites/types';

interface DonoAcessoModalProps {
  site: SiteGerado;
  status: DonoAcessoStatus | null;
  onClose: () => void;
  onChanged: (mensagem: string) => Promise<void> | void;
}

export function DonoAcessoModal({ site, status, onClose, onChanged }: DonoAcessoModalProps) {
  const { exigirReautenticacao } = useReauth();
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  // Senha gerada mostrada uma única vez (só em memória, nunca persistida);
  // some ao salvar ou fechar o modal.
  const [senhaGerada, setSenhaGerada] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  const linkDono = linkPainelDono(window.location.origin, site.slug);
  const linkPublico = linkSitePublico(window.location.origin, site.slug);
  const senhaDefinida = Boolean(status?.senha_definida);

  const copiar = async (texto: string, rotulo: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(rotulo);
      window.setTimeout(() => setCopiado(null), 2500);
    } catch {
      setErro('Não foi possível copiar. Selecione o link e copie manualmente.');
    }
  };

  const definirSenha = async (evento: React.FormEvent) => {
    evento.preventDefault();
    setErro(null);
    setSucesso(null);
    const erroSenha = validarSenhaDono(senha);
    if (erroSenha) {
      setErro(erroSenha);
      return;
    }
    if (senha !== senha2) {
      setErro('A senha não confere. Digite a mesma senha duas vezes.');
      return;
    }
    if (!(await exigirReautenticacao('alterar a senha do dono'))) {
      setErro('Confirmação de senha cancelada. A senha do dono não foi alterada.');
      return;
    }
    setBusy(true);
    try {
      await adminDefinirSenhaDono(site.id, senha);
      setSenha('');
      setSenha2('');
      setSenhaGerada(null);
      setSucesso(
        'Senha salva. Mande o link do painel e essa senha para o dono do negócio.',
      );
      await onChanged(`Senha do painel do dono definida para "${site.config.nomeNegocio}".`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar a senha.');
    } finally {
      setBusy(false);
    }
  };

  const desativar = async () => {
    if (
      !window.confirm(
        `Desativar o painel do dono de "${site.config.nomeNegocio}"? Ninguém entra até você definir outra senha.`,
      )
    ) {
      return;
    }
    if (!(await exigirReautenticacao('desativar o acesso do dono'))) {
      setErro('Confirmação de senha cancelada. O acesso não foi desativado.');
      return;
    }
    setBusy(true);
    setErro(null);
    setSucesso(null);
    try {
      await adminRemoverAcessoDono(site.id);
      setSucesso('Acesso do dono desativado.');
      await onChanged(`Painel do dono desativado para "${site.config.nomeNegocio}".`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível desativar o acesso.');
    } finally {
      setBusy(false);
    }
  };

  const gerarSenha = () => {
    const nova = gerarSenhaForteDono();
    setSenha(nova);
    setSenha2(nova);
    setSenhaGerada(nova);
    setErro(null);
    setSucesso(null);
  };

  const revogarSessoes = async () => {
    if (
      !window.confirm(
        `Revogar as sessões do dono de "${site.config.nomeNegocio}"? Quem estiver dentro do painel sai na hora e precisa entrar de novo com a senha.`,
      )
    ) {
      return;
    }
    if (!(await exigirReautenticacao('revogar as sessões do dono'))) {
      setErro('Confirmação de senha cancelada. Nenhuma sessão foi revogada.');
      return;
    }
    setBusy(true);
    setErro(null);
    setSucesso(null);
    try {
      await adminRevogarSessoesDono(site.id);
      setSucesso('Sessões do dono revogadas. Ele precisará entrar de novo.');
      await onChanged(`Sessões do dono revogadas para "${site.config.nomeNegocio}".`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível revogar as sessões.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-950/60 p-3 sm:items-center sm:justify-center">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-slate-950 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <KeyRound className="h-5 w-5 text-violet-500" />
              Painel do dono
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {site.config.nomeNegocio} · /dono/{site.slug}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
            senhaDefinida
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
          }`}
        >
          {senhaDefinida ? (
            <>
              <strong>Senha definida.</strong> O dono já consegue entrar pelo link abaixo.
              {status?.ultimo_login_em && (
                <> Última entrada: {formatarDataHoraBR(status.ultimo_login_em)}.</>
              )}
            </>
          ) : (
            <>
              <strong>Sem senha ainda.</strong> Defina uma senha abaixo para liberar o
              painel deste site.
            </>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Link do painel do dono
            </p>
            <p className="mt-1 break-all rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:bg-white/5 dark:text-slate-100">
              {linkDono}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void copiar(linkDono, 'dono')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-3 text-sm font-bold text-white hover:bg-violet-500"
              >
                <Copy className="h-4 w-4" />
                {copiado === 'dono' ? 'Copiado!' : 'Copiar link'}
              </button>
              <a
                href={linkDono}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 dark:border-white/15 dark:text-slate-200"
              >
                <ExternalLink className="h-4 w-4" />
                Abrir painel
              </a>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Link público do site
            </p>
            <div className="mt-1 flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate rounded-xl bg-slate-100 px-3 py-2.5 text-sm text-slate-700 dark:bg-white/5 dark:text-slate-200">
                {linkPublico}
              </p>
              <button
                type="button"
                onClick={() => void copiar(linkPublico, 'site')}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 dark:border-white/15 dark:text-slate-200"
              >
                <Copy className="h-4 w-4" />
                {copiado === 'site' ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={definirSenha} className="mt-5 space-y-3 border-t border-slate-200 pt-5 dark:border-white/10">
          <h3 className="font-bold text-slate-900 dark:text-white">
            {senhaDefinida ? 'Trocar a senha do dono' : 'Definir a senha do dono'}
          </h3>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="new-password"
            placeholder="Nova senha (mínimo 10 caracteres)"
            className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-violet-500 dark:border-white/15 dark:bg-slate-900 dark:text-white"
          />
          <input
            type="password"
            value={senha2}
            onChange={(e) => setSenha2(e.target.value)}
            autoComplete="new-password"
            placeholder="Repita a senha"
            className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-violet-500 dark:border-white/15 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={gerarSenha}
            disabled={busy}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 text-sm font-bold text-violet-700 disabled:opacity-60 dark:text-violet-300"
          >
            <Sparkles className="h-4 w-4" />
            Gerar senha forte
          </button>

          {senhaGerada && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-200">
                Senha gerada — copie e mande para o dono agora. Ela só aparece
                esta vez e não fica guardada.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="font-mono-tabular min-w-0 flex-1 break-all rounded-xl bg-white/70 px-3 py-2.5 text-base font-bold text-slate-900 dark:bg-slate-900 dark:text-white">
                  {senhaGerada}
                </code>
                <button
                  type="button"
                  onClick={() => void copiar(senhaGerada, 'senha')}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-sm font-bold text-white hover:bg-violet-500"
                >
                  <Copy className="h-4 w-4" />
                  {copiado === 'senha' ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
            </div>
          )}

          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Ao salvar, quem estiver dentro do painel sai e precisa entrar com a nova
            senha. O dono também pode trocar a própria senha lá dentro.
          </p>

          {erro && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
              {erro}
            </div>
          )}
          {sucesso && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-200">
              {sucesso}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 font-bold text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin" />}
            {senhaDefinida ? 'Salvar nova senha' : 'Definir senha e liberar'}
          </button>
        </form>

        {senhaDefinida && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void revogarSessoes()}
            className="mt-3 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 text-sm font-bold text-amber-700 disabled:opacity-60 dark:text-amber-300"
          >
            <UserX className="h-4 w-4" />
            Revogar sessões do dono
          </button>
        )}

        {senhaDefinida && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void desativar()}
            className="mt-3 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 text-sm font-bold text-rose-700 disabled:opacity-60 dark:text-rose-300"
          >
            <ShieldOff className="h-4 w-4" />
            Desativar acesso do dono
          </button>
        )}
      </div>
    </div>
  );
}
