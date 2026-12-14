import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SiteConfigSchema } from '../schema';
import {
  SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG,
  ServicosResidenciaisTemplate,
  ServicosResidenciaisThumbnail,
} from '../templates/servicosResidenciais';

describe('template Serviços Residenciais', () => {
  it('config padrão passa no schema do gerador', () => {
    const resultado = SiteConfigSchema.safeParse(SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG);
    expect(resultado.success).toBe(true);
  });

  it('nasce sem agenda, sem números e sem depoimentos inventados', () => {
    expect(SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG.agenda?.ativa).toBe(false);
    expect(SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG.secoes?.agendamento).toBe(false);
    expect(SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG.numeros).toEqual([]);
    expect(SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG.depoimentos).toEqual([]);
    expect(SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG.whatsapp).toBe('5531999999999');
  });

  it('serviços de elétrica, hidráulica e reparos com preço de referência e fotos locais', () => {
    const cfg = SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG;
    expect(cfg.servicos.length).toBeGreaterThanOrEqual(10);
    const categorias = new Set(cfg.servicos.map((s) => s.categoria));
    expect(categorias).toEqual(new Set(['Elétrica', 'Hidráulica', 'Reparos gerais']));
    for (const srv of cfg.servicos) {
      expect(srv.preco).toBeGreaterThan(0);
      expect(srv.foto).toMatch(
        /^\/assets\/templates\/servicos-residenciais\/[a-z0-9-]+\.webp$/,
      );
      expect(srv.fotoAlt?.trim().length).toBeGreaterThan(0);
    }
    expect(cfg.heroFoto?.url).toBe('/assets/templates/servicos-residenciais/hero.webp');
    for (const foto of cfg.galeria ?? []) {
      expect(foto.url).toMatch(
        /^\/assets\/templates\/servicos-residenciais\/galeria-\d\.webp$/,
      );
    }
  });

  it('renderiza urgência, serviços, orçamento com endereço/urgência e nenhum agendamento', () => {
    const html = renderToStaticMarkup(
      <ServicosResidenciaisTemplate
        siteId="teste-sos"
        config={SERVICOS_RESIDENCIAIS_DEFAULT_CONFIG}
        modoPreview
      />,
    );

    expect(html).toContain('data-site-modelo="servicos-residenciais"');
    expect(html).toContain('SOS Reparos');
    expect(html).toContain('Instalação e troca de chuveiro');
    expect(html).toContain('Vazamentos');
    expect(html).toContain('Montagem de móveis');
    expect(html).toContain('A partir de');

    // Urgência em destaque + área atendida
    expect(html).toContain('Emergência em casa?');
    expect(html).toContain('Chamar agora no WhatsApp');
    expect(html).toContain('id="area-atendida"');
    expect(html).toContain('Área atendida');

    // Fluxo principal: formulário de orçamento adaptado ao nicho
    expect(html).toContain('id="orcamento"');
    expect(html).toContain('Peça seu orçamento');
    expect(html).toContain('Qual serviço ou problema?');
    expect(html).toContain('Endereço e bairro');
    expect(html).toContain('Urgência');
    expect(html).toContain('Tipo de imóvel');
    expect(html).toContain('Enviar e pedir orçamento no WhatsApp');

    // Sem agenda online neste modelo, sem imagem externa
    expect(html).not.toContain('id="agendamento"');
    expect(html).not.toMatch(/<img[^>]+src="https?:\/\//);
  });

  it('thumbnail é um SVG 320x180', () => {
    const html = renderToStaticMarkup(<ServicosResidenciaisThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
