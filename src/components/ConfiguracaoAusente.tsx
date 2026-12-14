import { ShieldAlert } from 'lucide-react';

/**
 * Tela fail-closed: produção (ou dev sem opt-in) sem VITE_SUPABASE_URL /
 * VITE_SUPABASE_ANON_KEY. Nenhuma rota libera acesso neste estado — nem
 * painel, nem login, nem site público, nem painel do dono.
 */
export function ConfiguracaoAusente() {
  return (
    <div className="vw-bg-canvas flex min-h-screen items-center justify-center p-4 text-slate-100">
      <div className="vw-glass-card w-full max-w-md space-y-4 rounded-2xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Configuração ausente</h1>
            <p className="text-xs text-slate-400">Visão Web</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-300">
          O sistema não está conectado ao banco de dados, então o acesso está
          bloqueado por segurança. Configure as variáveis{' '}
          <code className="text-sky-300">VITE_SUPABASE_URL</code> e{' '}
          <code className="text-sky-300">VITE_SUPABASE_ANON_KEY</code> no ambiente
          (Vercel) e faça um novo deploy.
        </p>
        <p className="text-xs leading-relaxed text-slate-400">
          Em desenvolvimento, para testar sem banco, defina{' '}
          <code className="text-sky-300">VITE_MODO_LOCAL=true</code> no{' '}
          <code className="text-sky-300">.env</code> local. O modo local nunca é
          ativado em produção.
        </p>
      </div>
    </div>
  );
}
