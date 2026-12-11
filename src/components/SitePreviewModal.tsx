import { useState } from 'react';
import { Monitor, Smartphone, Sparkles, X } from 'lucide-react';
import { SiteRenderer } from '../sites/SiteRenderer';
import type { SiteConfig, TemplateId } from '../sites/types';

interface SitePreviewModalProps {
  open: boolean;
  titulo: string;
  siteId: string;
  templateId: TemplateId;
  config: SiteConfig;
  onClose: () => void;
  onUsarModelo?: () => void;
}

export function SitePreviewModal({
  open,
  titulo,
  siteId,
  templateId,
  config,
  onClose,
  onUsarModelo,
}: SitePreviewModalProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-900/95 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{titulo}</p>
          <p className="text-[11px] text-slate-400">
            Pré-visualização isolada · Tema {config.tema === 'claro' ? 'Claro' : 'Escuro'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                viewport === 'mobile'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Celular (360px)</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                viewport === 'desktop'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Computador</span>
            </button>
          </div>

          {onUsarModelo && (
            <button
              type="button"
              onClick={onUsarModelo}
              className="vw-gen-cta inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Usar este modelo</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pré-visualização"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-6">
        <div
          className={`mx-auto overflow-hidden rounded-2xl border border-white/15 shadow-2xl transition-all ${
            viewport === 'mobile' ? 'w-[360px] max-w-full' : 'w-full max-w-6xl'
          }`}
        >
          <SiteRenderer
            siteId={siteId}
            templateId={templateId}
            config={config}
            modoPreview
          />
        </div>
      </div>
    </div>
  );
}
