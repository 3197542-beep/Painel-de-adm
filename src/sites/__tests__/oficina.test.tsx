import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SiteConfigSchema } from '../schema';
import { OFICINA_DEFAULT_CONFIG, OficinaTemplate, OficinaThumbnail } from '../templates/oficina';

describe('template Oficina Mecânica', () => {
  it('config padrão passa no schema do gerador', () => {
    const resultado = SiteConfigSchema.safeParse(OFICINA_DEFAULT_CONFIG);
    expect(resultado.success).toBe(true);
  });

  it('nasce sem agenda, sem números e sem depoimentos inventados', () => {
    expect(OFICINA_DEFAULT_CONFIG.agenda?.ativa).toBe(false);
    expect(OFICINA_DEFAULT_CONFIG.secoes?.agendamento).toBe(false);
    expect(OFICINA_DEFAULT_CONFIG.numeros).toEqual([]);
    expect(OFICINA_DEFAULT_CONFIG.depoimentos).toEqual([]);
    expect(OFICINA_DEFAULT_CONFIG.whatsapp).toBe('5531999999999');
  });

  it('serviços com preço de referência e fotos locais', () => {
    expect(OFICINA_DEFAULT_CONFIG.servicos.length).toBeGreaterThanOrEqual(9);
    for (const srv of OFICINA_DEFAULT_CONFIG.servicos) {
      expect(srv.preco).toBeGreaterThan(0);
      expect(srv.categoria).toBeTruthy();
      expect(srv.foto).toMatch(/^\/assets\/templates\/oficina\/[a-z0-9-]+\.webp$/);
    }
    expect(OFICINA_DEFAULT_CONFIG.heroFoto?.url).toBe('/assets/templates/oficina/hero.webp');
    for (const foto of OFICINA_DEFAULT_CONFIG.galeria ?? []) {
      expect(foto.url).toMatch(/^\/assets\/templates\/oficina\/galeria-\d\.webp$/);
    }
  });

  it('renderiza serviços, formulário de orçamento e nenhum agendamento', () => {
    const html = renderToStaticMarkup(
      <OficinaTemplate siteId="teste-oficina" config={OFICINA_DEFAULT_CONFIG} modoPreview />,
    );

    expect(html).toContain('data-site-modelo="oficina"');
    expect(html).toContain('Oficina do Zé');
    expect(html).toContain('Revisão completa');
    expect(html).toContain('Troca de óleo e filtros');
    expect(html).toContain('A partir de');

    // Fluxo principal: formulário de orçamento com veículo/placa
    expect(html).toContain('id="orcamento"');
    expect(html).toContain('Peça seu orçamento');
    expect(html).toContain('Qual serviço ou problema?');
    expect(html).toContain('Outro problema / não sei o que é');
    expect(html).toContain('Veículo (modelo e ano)');
    expect(html).toContain('Placa');
    expect(html).toContain('Enviar e pedir orçamento no WhatsApp');

    // Sem agenda online neste modelo
    expect(html).not.toContain('id="agendamento"');
    expect(html).not.toContain('Agendamento online');
  });

  it('thumbnail é um SVG 320x180', () => {
    const html = renderToStaticMarkup(<OficinaThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
