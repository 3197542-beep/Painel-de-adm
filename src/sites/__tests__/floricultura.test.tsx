import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { salvarCarrinhoSite } from '../../lib/carrinho';
import { SiteConfigSchema } from '../schema';
import {
  FLORICULTURA_DEFAULT_CONFIG,
  FloriculturaTemplate,
  FloriculturaThumbnail,
} from '../templates/floricultura';

describe('Template Floricultura', () => {
  it('config padrão é válida no schema e sem números/depoimentos inventados', () => {
    expect(SiteConfigSchema.safeParse(FLORICULTURA_DEFAULT_CONFIG).success).toBe(true);
    expect(FLORICULTURA_DEFAULT_CONFIG.numeros).toEqual([]);
    expect(FLORICULTURA_DEFAULT_CONFIG.depoimentos).toEqual([]);
    expect(FLORICULTURA_DEFAULT_CONFIG.secoes?.numeros).toBe(false);
    expect(FLORICULTURA_DEFAULT_CONFIG.secoes?.depoimentos).toBe(false);
    expect(FLORICULTURA_DEFAULT_CONFIG.agenda?.ativa).toBe(false);
    expect(FLORICULTURA_DEFAULT_CONFIG.whatsapp).toBe('5531999999999');
    expect(FLORICULTURA_DEFAULT_CONFIG.restaurante?.permitirReservaMesa).toBe(false);
  });

  it('catálogo com categorias, fotos locais e montagens obrigatórias', () => {
    const cfg = FLORICULTURA_DEFAULT_CONFIG;
    expect(cfg.restaurante?.categorias).toEqual([
      'Buquês',
      'Arranjos',
      'Cestas e Presentes',
      'Plantas e Vasos',
    ]);
    expect(cfg.servicos.length).toBeGreaterThanOrEqual(10);
    expect(cfg.servicos.length).toBeLessThanOrEqual(14);
    for (const item of cfg.servicos) {
      expect(cfg.restaurante?.categorias).toContain(item.categoria);
      expect(item.foto).toMatch(/^\/assets\/templates\/floricultura\/.+\.webp$/);
      expect(item.fotoAlt?.trim()).toBeTruthy();
    }
    expect(cfg.heroFoto?.url).toMatch(/^\/assets\/templates\/floricultura\/.+\.webp$/);
    for (const foto of cfg.galeria ?? []) {
      expect(foto.url).toMatch(/^\/assets\/templates\/floricultura\/.+\.webp$/);
    }

    const comMontagem = cfg.servicos.filter((s) =>
      (s.gruposEscolha ?? []).some((g) => g.obrigatorio),
    );
    expect(comMontagem.length).toBeGreaterThanOrEqual(4);

    const buque = cfg.servicos.find((s) => s.id === 'buque-rosas');
    expect(buque?.gruposEscolha?.map((g) => g.id)).toEqual([
      'grupo-tamanho-buque',
      'grupo-cor-rosas',
    ]);
    const tamanho = buque?.gruposEscolha?.find((g) => g.id === 'grupo-tamanho-buque');
    expect(tamanho?.opcoes[0]?.precoExtra).toBe(0);
    expect(tamanho?.opcoes[1]?.precoExtra).toBeGreaterThan(0);
    expect(buque?.adicionais?.some((a) => a.id === 'adic-cartao')).toBe(true);
    expect(buque?.adicionais?.some((a) => a.id === 'adic-pelucia')).toBe(true);

    const caixa = cfg.servicos.find((s) => s.id === 'caixa-floral-chocolates');
    expect(caixa?.gruposEscolha?.length).toBeGreaterThanOrEqual(2);

    expect(cfg.restaurante?.tempoEstimado).toBe('mesmo dia');
    expect(cfg.restaurante?.pedidoMinimo).toBeGreaterThan(0);
    expect(cfg.restaurante?.taxaEntrega).toBeGreaterThan(0);
  });

  it('renderiza hero, destaques, catálogo e contato sem agenda', () => {
    const html = renderToStaticMarkup(
      <FloriculturaTemplate
        siteId="demo-floricultura"
        config={FLORICULTURA_DEFAULT_CONFIG}
        modoPreview
      />,
    );
    expect(html).toContain('data-site-modelo="floricultura"');
    expect(html).toContain('Flor de Lis Floricultura');
    expect(html).toContain('Buquê de Rosas');
    expect(html).toContain('Caixa Presente com Flores e Chocolates');
    expect(html).toContain('Orquídea no Vaso');
    expect(html).toContain('Entrega no Mesmo Dia');
    expect(html).not.toContain('Agendamento online');
  });

  it('checkout fala catálogo: título/busca próprios, data da entrega e sem Mesa', () => {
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
      salvarCarrinhoSite('demo-floricultura', [
        {
          id: 'buque-rosas',
          quantidade: 1,
          escolhas: {
            'grupo-tamanho-buque': ['buque-p'],
            'grupo-cor-rosas': ['rosas-vermelhas'],
          },
        },
      ]);
      const html = renderToStaticMarkup(
        <FloriculturaTemplate
          siteId="demo-floricultura"
          config={FLORICULTURA_DEFAULT_CONFIG}
          modoPreview
        />,
      );
      expect(html).toContain('>Catálogo<');
      expect(html).toContain('Buquês, arranjos e presentes montados na hora');
      expect(html).toContain('placeholder="Buscar buquê ou arranjo..."');
      expect(html).not.toContain('Escolha seus pratos favoritos');
      expect(html).toContain('Data e horário da entrega (opcional)');
      expect(html).toContain('type="date"');
      expect(html).toContain('type="time"');
      expect(html).toContain(
        'placeholder="Nome de quem recebe, referência do endereço..."',
      );
      expect(html).not.toContain('>Mesa<');
      expect(html).not.toContain('Reservar Mesa');
    } finally {
      Reflect.deleteProperty(globalThis, 'sessionStorage');
    }
  });

  it('thumbnail é um SVG 320x180', () => {
    const html = renderToStaticMarkup(<FloriculturaThumbnail />);
    expect(html).toContain('viewBox="0 0 320 180"');
  });
});
