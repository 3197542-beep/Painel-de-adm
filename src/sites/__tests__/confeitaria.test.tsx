import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { salvarCarrinhoSite } from '../../lib/carrinho';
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

  it('checkout fala encomenda: título/busca próprios, data da festa e sem Mesa', () => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, String(v)),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
      },
      configurable: true,
      writable: true,
    });
    try {
      salvarCarrinhoSite('demo-confeitaria', [
        {
          id: 'bolo-chocolate-belga',
          quantidade: 1,
          escolhas: {
            'grupo-tamanho-bolo': ['bolo-1kg'],
            'grupo-massa': ['massa-chocolate'],
            'grupo-recheio': ['recheio-brigadeiro'],
          },
        },
      ]);
      const html = renderToStaticMarkup(
        <ConfeitariaTemplate
          siteId="demo-confeitaria"
          config={CONFEITARIA_DEFAULT_CONFIG}
          modoPreview
        />,
      );
      expect(html).toContain('>Encomendas<');
      expect(html).toContain('Bolos e doces feitos sob encomenda');
      expect(html).toContain('placeholder="Buscar bolo ou doce..."');
      expect(html).not.toContain('Escolha seus pratos favoritos');
      expect(html).toContain('Data da festa/entrega (opcional)');
      expect(html).toContain('type="date"');
      expect(html).toContain('type="time"');
      expect(html).toContain(
        'placeholder="Referência do endereço, troco, detalhes da festa..."',
      );
      expect(html).not.toContain('>Mesa<');
      expect(html).not.toContain('Reservar Mesa');
    } finally {
      Reflect.deleteProperty(globalThis, 'sessionStorage');
    }
  });

  it('thumbnail é um SVG 320x180', () => {
    const html = renderToStaticMarkup(<ConfeitariaThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
