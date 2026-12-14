import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  PETSHOP_DEFAULT_CONFIG,
  PetshopTemplate,
  PetshopThumbnail,
} from '../templates/petshop';

describe('Template Pet Shop', () => {
  it('config padrão: agenda ativa, 10 serviços com preço/duração, sem números nem depoimentos inventados', () => {
    const cfg = PETSHOP_DEFAULT_CONFIG;
    expect(cfg.agenda?.ativa).toBe(true);
    expect(cfg.agenda?.profissionais).toHaveLength(3);
    expect(cfg.servicos).toHaveLength(10);
    expect(cfg.servicos.every((s) => (s.preco ?? 0) > 0)).toBe(true);
    expect(cfg.servicos.every((s) => (s.duracao_min ?? 0) > 0)).toBe(true);
    expect(cfg.numeros).toEqual([]);
    expect(cfg.depoimentos).toEqual([]);
    expect(cfg.secoes?.numeros).toBe(false);
    expect(cfg.secoes?.depoimentos).toBe(false);
    expect(cfg.whatsapp).toBe('5531999999999');
  });

  it('todas as fotos são locais em /assets/templates/petshop/ com alt', () => {
    const cfg = PETSHOP_DEFAULT_CONFIG;
    const fotos = [
      cfg.heroFoto,
      ...(cfg.galeria ?? []),
      ...cfg.servicos.map((s) => ({ url: s.foto ?? '', alt: s.fotoAlt ?? '' })),
      ...(cfg.agenda?.profissionais ?? []).map((p) => ({
        url: p.foto ?? '',
        alt: p.fotoAlt ?? '',
      })),
    ];
    for (const foto of fotos) {
      expect(foto?.url).toMatch(/^\/assets\/templates\/petshop\/[\w-]+\.webp$/);
      expect(foto?.alt.trim().length).toBeGreaterThan(0);
    }
  });

  it('renderiza o modelo petshop com agendamento, serviços e equipe', () => {
    const html = renderToStaticMarkup(
      <PetshopTemplate
        siteId="petshop-teste-1"
        siteSlug="petshop-teste-1"
        config={PETSHOP_DEFAULT_CONFIG}
        modoPreview
      />,
    );
    expect(html).toContain('data-site-modelo="petshop"');
    expect(html).toContain('Pet Vida');
    expect(html).toContain('Agendar Banho');
    expect(html).toContain('Banho — Porte Pequeno');
    expect(html).toContain('Banho + Tosa na Tesoura');
    expect(html).toContain('Mariana Costa');
    expect(html).not.toMatch(/<img[^>]+src="https?:\/\//);
  });

  it('thumbnail renderiza SVG 320x180', () => {
    const html = renderToStaticMarkup(<PetshopThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
