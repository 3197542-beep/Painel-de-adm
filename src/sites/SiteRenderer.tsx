import { SiteConfigSchema } from '../sites/schema';
import { obterTemplate } from './templates';
import type { ProfissionalPublico, SiteConfig, TemplateId } from './types';

interface SiteRendererProps {
  siteId: string;
  siteSlug?: string;
  templateId: TemplateId;
  config: SiteConfig;
  profissionais?: ProfissionalPublico[];
  modoPreview?: boolean;
}

/**
 * Renderiza um site completamente isolado pelo seu container [data-site="ID"].
 * Valida a configuração via Zod antes de renderizar qualquer componente.
 */
export function SiteRenderer({
  siteId,
  siteSlug,
  templateId,
  config,
  profissionais,
  modoPreview = false,
}: SiteRendererProps) {
  const registro = obterTemplate(templateId);
  const validado = SiteConfigSchema.safeParse(config);

  if (!validado.success) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-rose-500/30 bg-slate-950 p-6 text-center text-sm text-rose-200">
        Configuração inválida para exibição deste site. Verifique os campos obrigatórios.
      </div>
    );
  }

  const TemplateComponent = registro.Component;
  return (
    <TemplateComponent
      siteId={siteId}
      siteSlug={siteSlug}
      config={validado.data}
      profissionais={profissionais}
      modoPreview={modoPreview}
    />
  );
}
