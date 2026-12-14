import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SiteConfigSchema } from '../schema';
import {
  CONFEITARIA_DEFAULT_CONFIG,
  ConfeitariaTemplate,
  ConfeitariaThumbnail,
} from '../templates/confeitaria';

describe('Template Confeitaria', () => {
  it('config padrão é válida no schema e sem números/depoimentos inventados', () => {
    expect(SiteConfigSchema.safeParse(CONFEITARIA_DEFAULT_CONFIG).success).toBe(true);
    expect(CONFEITARIA_DEFAULT_CONFIG.numeros).toEqual([]);
    expect(CONFEITARIA_DEFAULT_CONFIG.depoimentos).toEqual([]);
    expect(CONFEITARIA_DEFAULT_CONFIG.secoes?.numeros).toBe(false);
    expect(CONFEITARIA_DEFAULT_CONFIG.secoes?.depoimentos).toBe(false);
    expect(CONFEITARIA_DEFAULT_CONFIG.agenda?.ativa).toBe(false);
    expect(CONFEITARIA_DEFAULT_CONFIG.whatsapp).toBe('5531999999999');
  });

  it('catálogo de encomendas com categorias, fotos locais e montagens obrigatórias', () => {
    const cfg = CONFEITARIA_DEFAULT_CONFIG;
    expect(cfg.restaurante?.categorias).toEqual([
      'Bolos de Festa',
      'Bolos Caseiros',
      'Doces e Brigadeiros',
      'Kits e Combos',
    ]);
    expect(cfg.servicos.length).toBeGreaterThanOrEqual(10);
    expect(cfg.servicos.length).toBeLessThanOrEqual(14);
    for (const item of cfg.servicos) {
      expect(cfg.restaurante?.categorias).toContain(item.categoria);
      expect(item.foto).toMatch(/^\/assets\/templates\/confeitaria\/.+\.webp$/);
      expect(item.fotoAlt?.trim()).toBeTruthy();
    }
    expect(cfg.heroFoto?.url).toMatch(/^\/assets\/templates\/confeitaria\/.+\.webp$/);
    for (const foto of cfg.galeria ?? []) {
      expect(foto.url).toMatch(/^\/assets\/templates\/confeitaria\/.+\.webp$/);
    }

    const comMontagem = cfg.servicos.filter((s) =>
      (s.gruposEscolha ?? []).some((g) => g.obrigatorio),
    );
    expect(comMontagem.length).toBeGreaterThanOrEqual(4);

    const bolo = cfg.servicos.find((s) => s.id === 'bolo-chocolate-belga');
    expect(bolo?.gruposEscolha?.map((g) => g.id)).toEqual([
      'grupo-tamanho-bolo',
      'grupo-massa',
      'grupo-recheio',
    ]);
    expect(bolo?.adicionais?.some((a) => a.id === 'adic-topo')).toBe(true);

    const cento = cfg.servicos.find((s) => s.id === 'cento-brigadeiros');
    const sabores = cento?.gruposEscolha?.find((g) => g.id === 'grupo-sabores-brigadeiro');
    expect(sabores?.maxEscolhas).toBe(4);

    expect(cfg.restaurante?.tempoEstimado).toBe('2 dias');
    expect(cfg.restaurante?.pedidoMinimo).toBeGreaterThan(0);
    expect(cfg.restaurante?.taxaEntrega).toBeGreaterThan(0);
  });

  it('renderiza hero, destaques, catálogo e contato sem agenda', () => {
    const html = renderToStaticMarkup(
      <ConfeitariaTemplate
        siteId="demo-confeitaria"
        config={CONFEITARIA_DEFAULT_CONFIG}
        modoPreview
      />,
    );
    expect(html).toContain('data-site-modelo="confeitaria"');
    expect(html).toContain('Doce Amor Confeitaria');
    expect(html).toContain('Bolo de Chocolate Belga');
    expect(html).toContain('Cento de Brigadeiros Gourmet');
    expect(html).toContain('Kit Festa Completo');
    expect(html).toContain('Encomenda Personalizada');
    expect(html).not.toContain('Agendamento online');
  });

  it('thumbnail é um SVG 320x180', () => {
    const html = renderToStaticMarkup(<ConfeitariaThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
