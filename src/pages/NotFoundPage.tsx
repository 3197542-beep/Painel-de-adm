import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="vw-bg-canvas flex min-h-screen items-center justify-center p-6 text-slate-100">
      <div className="vw-glass-card w-full max-w-md rounded-2xl p-8 text-center">
        <p className="font-mono-tabular text-5xl font-bold text-sky-400">404</p>
        <h1 className="mt-3 text-xl font-bold text-white">Página não encontrada</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          A rota acessada não existe no painel Visão Web.
        </p>
        <Link
          to="/"
          className="vw-btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para o Dashboard</span>
        </Link>
      </div>
    </div>
  );
}
