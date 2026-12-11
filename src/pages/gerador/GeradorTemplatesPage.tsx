import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Search, Sparkles } from 'lucide-react';
import { SitePreviewModal } from '../../components/SitePreviewModal';
import { useSites } from '../../contexts/SitesContext';
import { MAX_BUSCA_LEN } from '../../lib/metricas';
import { TEMPLATES_LISTA, type TemplateRegistro } from '../../sites/templates';

export function GeradorTemplatesPage() {
  const [searchParams] = useSearchParams();
  const initialIdea = searchParams.get('idea') ?? '';
  const { contagemPorTemplate, templateMaisUsado } = useSites();
  const navigate = useNavigate();

  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState<string>('Todas');
  const [previewTemplate, setPreviewTemplate] = useState<TemplateRegistro | null>(null);

  const categorias = useMemo(() => {
    const unicas = Array.from(new Set(TEMPLATES_LISTA.map((t) => t.categoria)));
    return ['Todas', ...unicas];
  }, []);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase().slice(0, MAX_BUSCA_LEN);
    return TEMPLATES_LISTA.filter((t) => {
      if (categoria !== 'Todas' && t.categoria !== categoria) return false;
      if (!q) return true;
      return (
        t.nome.toLowerCase().includes(q) ||
        t.categoria.toLowerCase().includes(q) ||
        t.descricao.toLowerCase().includes(q)
      );
    });
  }, [busca, categoria]);

  const usarModelo = (tpl: TemplateRegistro) => {
    const qs = new URLSearchParams({ template: tpl.id });
    if (initialIdea.trim()) qs.set('idea', initialIdea.trim().slice(0, 200));
    navigate(`/gerador/criar?${qs.toString()}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Galeria de Templates</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Escolha um dos {TEMPLATES_LISTA.length} modelos responsivos para iniciar seu site.
          </p>
        </div>
      </div>

      {initialIdea && (
        <div className="rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 py-3 text-xs text-violet-800 dark:text-violet-200">
          Ideia informada: <strong>{initialIdea}</strong> — escolha abaixo o modelo ideal para aplicar sua descrição.
        </div>
      )}

      {/* Busca e filtro por categoria */}
      <div className="vw-gen-card flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            maxLength={MAX_BUSCA_LEN}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar template por nome, ramo ou descrição..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-white/10 dark:bg-slate-950/70 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categorias.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoria(cat)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoria === cat
                  ? 'bg-violet-600 text-white'
                  : 'border border-slate-200 bg-white/70 text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grade de Templates */}
      {filtrados.length === 0 ? (
        <div className="vw-gen-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Nenhum template encontrado para o filtro selecionado.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((tpl) => {
            const Thumb = tpl.Thumbnail;
            const qtdUso = contagemPorTemplate[tpl.id] ?? 0;
            const ehMaisUsado = templateMaisUsado === tpl.id && qtdUso > 0;

            return (
              <article
                key={tpl.id}
                className="vw-gen-card flex flex-col overflow-hidden rounded-2xl"
              >
                <div className="aspect-[16/9] w-full border-b border-slate-200 dark:border-white/10">
                  <Thumb />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {tpl.nome}
                      </h3>
                      {ehMaisUsado && (
                        <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[11px] font-semibold text-violet-600 dark:text-violet-300">
                          Mais usado
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-violet-600 dark:text-violet-300">
                      {tpl.categoria}
                      {qtdUso > 0 ? ` · ${qtdUso} site(s)` : ''}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {tpl.descricao}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Pré-visualizar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => usarModelo(tpl)}
                      className="vw-gen-cta inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Usar modelo</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewTemplate && (
        <SitePreviewModal
          open={Boolean(previewTemplate)}
          titulo={`Template: ${previewTemplate.nome}`}
          siteId={`preview-tpl-${previewTemplate.id}`}
          templateId={previewTemplate.id}
          config={previewTemplate.defaultConfig}
          onClose={() => setPreviewTemplate(null)}
          onUsarModelo={() => {
            const selecionado = previewTemplate;
            setPreviewTemplate(null);
            usarModelo(selecionado);
          }}
        />
      )}
    </div>
  );
}
