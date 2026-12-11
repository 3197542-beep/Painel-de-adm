import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import {
  enviarImagemParaStorage,
  processarArquivoImagemNavegador,
  resolverSrcImagemSite,
  validarLimiteTotalSiteImagens,
  type ImagemProcessada,
} from '../lib/midia';
import { appMode } from '../lib/supabase';
import type { SiteConfig } from '../sites/types';

interface ImagemSiteFieldProps {
  label: string;
  papel?: 'hero' | 'padrao';
  siteId?: string;
  configAtual: SiteConfig;
  url: string;
  alt: string;
  sugestaoAlt: string;
  onChange: (novoUrl: string, novoAlt: string, blobPendente?: Blob) => void;
  onRemove?: () => void;
  compacto?: boolean;
}

export function ImagemSiteField({
  label,
  papel = 'padrao',
  siteId,
  configAtual,
  url,
  alt,
  sugestaoAlt,
  onChange,
  onRemove,
  compacto = false,
}: ImagemSiteFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [infoTamanho, setInfoTamanho] = useState<string | null>(null);

  const previewSrc = resolverSrcImagemSite(url) || (url.startsWith('data:image/') ? url : null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErro(null);
    setProcessando(true);
    try {
      const proc: ImagemProcessada = await processarArquivoImagemNavegador(file, papel);
      const limiteCheck = validarLimiteTotalSiteImagens(configAtual, proc.bytes, url || null);
      if (!limiteCheck.valido) {
        setErro(limiteCheck.erro || 'Limite total de 2 MB de fotos atingido.');
        return;
      }

      const altFinal = alt.trim() || sugestaoAlt.slice(0, 140) || 'Foto do negócio';
      if (appMode === 'supabase' && siteId) {
        const caminhoStorage = await enviarImagemParaStorage({
          siteId,
          processada: proc,
        });
        onChange(caminhoStorage, altFinal);
      } else {
        onChange(proc.dataUrl, altFinal, proc.blob);
      }

      const kb = Math.max(1, Math.round(proc.bytes / 1024));
      setInfoTamanho(`Pronta (${proc.width}×${proc.height} · ${kb} KB · EXIF removido)`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível processar a imagem.');
    } finally {
      setProcessando(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-slate-950/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{label}</span>
        <div className="flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
          />
          <button
            type="button"
            disabled={processando}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{processando ? 'Otimizando...' : url ? 'Trocar foto' : 'Enviar foto'}</span>
          </button>

          {url && (
            <button
              type="button"
              onClick={() => {
                setErro(null);
                setInfoTamanho(null);
                if (onRemove) {
                  onRemove();
                } else {
                  onChange('', '');
                }
              }}
              aria-label={`Remover ${label}`}
              className="inline-flex min-h-[32px] items-center justify-center rounded-lg border border-rose-500/25 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {previewSrc && (
        <div className={`flex items-center gap-3 ${compacto ? 'flex-row' : 'flex-col sm:flex-row'}`}>
          <img
            src={previewSrc}
            alt={alt || sugestaoAlt}
            width={96}
            height={64}
            className="h-16 w-24 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-white/15"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Descrição da foto (alt obrigatório) *
            </label>
            <input
              type="text"
              maxLength={140}
              value={alt}
              onChange={(e) => onChange(url, e.target.value)}
              placeholder={sugestaoAlt}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/10 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>
      )}

      {infoTamanho && (
        <p className="text-[11px] text-emerald-600 dark:text-emerald-400">{infoTamanho}</p>
      )}
      {erro && <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{erro}</p>}
    </div>
  );
}
