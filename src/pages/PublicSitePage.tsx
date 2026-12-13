import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PauseCircle, SearchX } from 'lucide-react';
import { obterSitePublico } from '../data/sitesRepo';
import { SiteRenderer } from '../sites/SiteRenderer';
import type { SitePublicoResultado } from '../sites/types';

export function PublicSitePage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState<boolean>(true);
  const [resultado, setResultado] = useState<SitePublicoResultado>({
    encontrado: false,
    suspenso: false,
  });

  useEffect(() => {
    let ativo = true;
    setLoading(true);

    void obterSitePublico(slug)
      .then((res) => {
        if (ativo) {
          setResultado(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (ativo) {
          setResultado({ encontrado: false, suspenso: false });
          setLoading(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!resultado.encontrado || resultado.suspenso || !resultado.config) {
      return;
    }
    const tituloAnterior = document.title;
    document.title = resultado.config.nomeNegocio;
    return () => {
      document.title = tituloAnterior;
    };
  }, [resultado]);

  if (loading) {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-[#060913] px-4 text-slate-300">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-500 border-t-white" />
          <p className="text-xs font-medium text-slate-400">Carregando site...</p>
        </div>
      </main>
    );
  }

  if (resultado.suspenso) {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-[#060913] px-4 py-10 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-slate-900/90 p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <PauseCircle className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-lg font-bold text-white">
            Site temporariamente suspenso. Entre em contato com o suporte.
          </h1>
        </div>
      </main>
    );
  }

  if (!resultado.encontrado || !resultado.template_id || !resultado.config) {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-[#060913] px-4 py-10 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/90 p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 text-slate-400">
            <SearchX className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-xl font-bold text-white">404 — Página não encontrada</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            O endereço solicitado não está disponível no momento.
          </p>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen w-full">
      <SiteRenderer
        siteId={resultado.site_id ?? `pub-${slug}`}
        siteSlug={slug}
        templateId={resultado.template_id}
        config={resultado.config}
        profissionais={resultado.profissionais}
        modoPreview={false}
      />
    </div>
  );
}
