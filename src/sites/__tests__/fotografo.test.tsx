import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  FOTOGRAFO_DEFAULT_CONFIG,
  FotografoTemplate,
  FotografoThumbnail,
} from '../templates/fotografo';

describe('Template Fotógrafo', () => {
  it('config padrão: agenda ativa, 11 pacotes com preço/duração, sem números nem depoimentos inventados', () => {
    const cfg = FOTOGRAFO_DEFAULT_CONFIG;
    expect(cfg.agenda?.ativa).toBe(true);
    expect(cfg.agenda?.profissionais).toHaveLength(2);
    expect(cfg.servicos).toHaveLength(11);
    expect(cfg.servicos.every((s) => (s.preco ?? 0) > 0)).toBe(true);
    expect(cfg.servicos.every((s) => (s.duracao_min ?? 0) > 0)).toBe(true);
    expect(cfg.numeros).toEqual([]);
    expect(cfg.depoimentos).toEqual([]);
    expect(cfg.secoes?.numeros).toBe(false);
    expect(cfg.secoes?.depoimentos).toBe(false);
    expect(cfg.whatsapp).toBe('5531999999999');
    expect(cfg.tema).toBe('escuro');
  });

  it('pacotes cobrem Ensaios, Eventos e Extras, com eventos "a partir de" e duração longa', () => {
    const cfg = FOTOGRAFO_DEFAULT_CONFIG;
    const categorias = new Set(cfg.servicos.map((s) => s.categoria));
    expect(categorias).toEqual(new Set(['Ensaios', 'Eventos', 'Extras']));
    const casamento = cfg.servicos.find((s) => s.nome === 'Casamento');
    expect(casamento?.preco_a_partir).toBe(true);
    expect(casamento?.duracao_min).toBe(480);
    const aniversario = cfg.servicos.find((s) => s.nome === 'Aniversário');
    expect(aniversario?.preco_a_partir).toBe(true);
    expect(aniversario?.duracao_min).toBe(240);
  });

  it('todas as fotos são locais em /assets/templates/fotografo/ com alt', () => {
    const cfg = FOTOGRAFO_DEFAULT_CONFIG;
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
      expect(foto?.url).toMatch(/^\/assets\/templates\/fotografo\/[\w-]+\.webp$/);
      expect(foto?.alt.trim().length).toBeGreaterThan(0);
    }
  });

  it('renderiza o modelo fotografo com reserva de data, pacotes, orçamento de eventos e fotógrafos', () => {
    const html = renderToStaticMarkup(
      <FotografoTemplate
        siteId="fotografo-teste-1"
        siteSlug="fotografo-teste-1"
        config={FOTOGRAFO_DEFAULT_CONFIG}
        modoPreview
      />,
    );
    expect(html).toContain('data-site-modelo="fotografo"');
    expect(html).toContain('Studio Luz Fotografia');
    expect(html).toContain('Reservar Minha Data');
    expect(html).toContain('Ensaio Gestante');
    expect(html).toContain('Casamento');
    expect(html).toContain('Orçamento para casamento e aniversário');
    expect(html).toContain('Luiza Prado');
    expect(html).not.toMatch(/<img[^>]+src="https?:\/\//);
  });

  it('thumbnail renderiza SVG 320x180', () => {
    const html = renderToStaticMarkup(<FotografoThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
