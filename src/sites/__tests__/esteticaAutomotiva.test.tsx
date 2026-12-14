import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ESTETICA_AUTOMOTIVA_DEFAULT_CONFIG,
  EsteticaAutomotivaTemplate,
  EsteticaAutomotivaThumbnail,
} from '../templates/esteticaAutomotiva';

describe('Template Estética Automotiva', () => {
  it('config padrão: agenda ativa, 11 serviços com preço/duração, sem números nem depoimentos inventados', () => {
    const cfg = ESTETICA_AUTOMOTIVA_DEFAULT_CONFIG;
    expect(cfg.agenda?.ativa).toBe(true);
    expect(cfg.agenda?.profissionais).toHaveLength(3);
    expect(cfg.servicos).toHaveLength(11);
    expect(cfg.servicos.every((s) => (s.preco ?? 0) > 0)).toBe(true);
    expect(cfg.servicos.every((s) => (s.duracao_min ?? 0) > 0)).toBe(true);
    expect(cfg.servicos.filter((s) => s.categoria === 'Extras')).toHaveLength(3);
    expect(cfg.numeros).toEqual([]);
    expect(cfg.depoimentos).toEqual([]);
    expect(cfg.secoes?.numeros).toBe(false);
    expect(cfg.secoes?.depoimentos).toBe(false);
    expect(cfg.whatsapp).toBe('5531999999999');
    expect(cfg.tema).toBe('escuro');
  });

  it('todas as fotos são locais em /assets/templates/estetica-automotiva/ com alt', () => {
    const cfg = ESTETICA_AUTOMOTIVA_DEFAULT_CONFIG;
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
      expect(foto?.url).toMatch(/^\/assets\/templates\/estetica-automotiva\/[\w-]+\.webp$/);
      expect(foto?.alt.trim().length).toBeGreaterThan(0);
    }
  });

  it('renderiza o modelo estetica-automotiva com agendamento, serviços, trabalhos e equipe', () => {
    const html = renderToStaticMarkup(
      <EsteticaAutomotivaTemplate
        siteId="ea-teste-1"
        siteSlug="ea-teste-1"
        config={ESTETICA_AUTOMOTIVA_DEFAULT_CONFIG}
        modoPreview
      />,
    );
    expect(html).toContain('data-site-modelo="estetica-automotiva"');
    expect(html).toContain('Garage Detail');
    expect(html).toContain('Agendar Horário');
    expect(html).toContain('Lavagem Detalhada');
    expect(html).toContain('Vitrificação Cerâmica');
    expect(html).toContain('Cristalização de Vidros');
    expect(html).toContain('Trabalhos e Detalhes');
    expect(html).toContain('Rafael Mendes');
    expect(html).not.toMatch(/<img[^>]+src="https?:\/\//);
  });

  it('thumbnail renderiza SVG 320x180', () => {
    const html = renderToStaticMarkup(<EsteticaAutomotivaThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
