import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SiteConfigSchema } from '../schema';
import {
  LIMPEZA_DEFAULT_CONFIG,
  LimpezaTemplate,
  LimpezaThumbnail,
} from '../templates/limpeza';

describe('template Serviços de Limpeza', () => {
  it('config padrão passa no schema do gerador', () => {
    const resultado = SiteConfigSchema.safeParse(LIMPEZA_DEFAULT_CONFIG);
    expect(resultado.success).toBe(true);
  });

  it('agenda ativa com 3 profissionais, sem números nem depoimentos inventados', () => {
    const cfg = LIMPEZA_DEFAULT_CONFIG;
    expect(cfg.agenda?.ativa).toBe(true);
    expect(cfg.secoes?.agendamento).toBe(true);
    expect(cfg.agenda?.profissionais).toHaveLength(3);
    expect(cfg.numeros).toEqual([]);
    expect(cfg.depoimentos).toEqual([]);
    expect(cfg.secoes?.numeros).toBe(false);
    expect(cfg.secoes?.depoimentos).toBe(false);
    expect(cfg.whatsapp).toBe('5531999999999');
  });

  it('faxina por tamanho e extras como serviços agendáveis com preço/duração e fotos locais', () => {
    const cfg = LIMPEZA_DEFAULT_CONFIG;
    expect(cfg.servicos.length).toBeGreaterThanOrEqual(8);
    const categorias = new Set(cfg.servicos.map((s) => s.categoria));
    expect(categorias).toEqual(new Set(['Faxina', 'Limpeza especializada', 'Extras']));
    // Tamanho da casa e extras são serviços distintos que somam no agendamento
    const nomes = cfg.servicos.map((s) => s.nome);
    expect(nomes).toContain('Faxina padrão — até 2 quartos');
    expect(nomes).toContain('Extra: limpeza da geladeira');
    expect(nomes).toContain('Extra: forno e fogão');
    expect(nomes).toContain('Extra: janelas e trilhos');
    for (const srv of cfg.servicos) {
      expect(srv.preco).toBeGreaterThan(0);
      expect(srv.duracao_min).toBeGreaterThan(0);
      expect(srv.foto).toMatch(/^\/assets\/templates\/limpeza\/[a-z0-9-]+\.webp$/);
      expect(srv.fotoAlt?.trim().length).toBeGreaterThan(0);
    }
    expect(cfg.heroFoto?.url).toBe('/assets/templates/limpeza/hero.webp');
    for (const prof of cfg.agenda?.profissionais ?? []) {
      expect(prof.foto).toMatch(/^\/assets\/templates\/limpeza\/profissional-\d\.webp$/);
      expect(prof.fotoAlt?.trim().length).toBeGreaterThan(0);
    }
    for (const foto of cfg.galeria ?? []) {
      expect(foto.url).toMatch(/^\/assets\/templates\/limpeza\/galeria-\d\.webp$/);
    }
  });

  it('renderiza agendamento, serviços, equipe e área atendida', () => {
    const html = renderToStaticMarkup(
      <LimpezaTemplate
        siteId="teste-limpeza"
        siteSlug="teste-limpeza"
        config={LIMPEZA_DEFAULT_CONFIG}
        modoPreview
      />,
    );

    expect(html).toContain('data-site-modelo="limpeza"');
    expect(html).toContain('Casa Brilhando');
    expect(html).toContain('Agendar Faxina');
    expect(html).toContain('Faxina padrão — até 2 quartos');
    expect(html).toContain('Faxina pesada');
    expect(html).toContain('Extra: limpeza da geladeira');
    expect(html).toContain('Agende sua faxina');
    expect(html).toContain('Camila Duarte');
    expect(html).toContain('id="area-atendida"');
    expect(html).toContain('Área atendida');
    expect(html).not.toMatch(/<img[^>]+src="https?:\/\//);
  });

  it('thumbnail é um SVG 320x180', () => {
    const html = renderToStaticMarkup(<LimpezaThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
