import { Link } from 'react-router-dom';
import { ArrowRight, Globe2, LineChart } from 'lucide-react';

interface GeradorEmBrevePageProps {
  tipo: 'dominios' | 'analytics';
}

export function GeradorEmBrevePage({ tipo }: GeradorEmBrevePageProps) {
  const isDominios = tipo === 'dominios';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          {isDominios ? 'Domínios Personalizados' : 'Analytics dos Sites'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Recurso planejado para a Fase 2 do Gerador de Sites Visão Web.
        </p>
      </div>

      <div className="vw-gen-card rounded-2xl p-8 text-center sm:p-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-500 dark:text-violet-300">
          {isDominios ? <Globe2 className="h-7 w-7" /> : <LineChart className="h-7 w-7" />}
        </div>

        <p className="mt-4 text-xs font-semibold text-violet-600 dark:text-violet-300">
          Em breve · Fase 2
        </p>

        <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
          {isDominios
            ? 'Conexão de domínios próprios (.com.br / .com)'
            : 'Métricas reais de visitas e cliques no WhatsApp'}
        </h3>

        <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {isDominios
            ? 'O campo dominio_proprio já está reservado no banco de dados. Na Fase 2 você poderá apontar DNS próprio para cada site gerado com SSL automático. Por enquanto, todos os sites publicados funcionam no endereço /s/seu-slug.'
            : 'Na Fase 2 você acompanhará acessos por página, origem dos visitantes e cliques nos botões de WhatsApp de cada cliente sem depender de scripts de rastreamento invasivos.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/gerador/meus-sites"
            className="vw-gen-cta inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            <span>Ir para Meus Sites</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/gerador"
            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
          >
            Voltar ao Início do Gerador
          </Link>
        </div>
      </div>
    </div>
  );
}
