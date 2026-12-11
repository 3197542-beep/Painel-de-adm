import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolverHorariosComHoje, spParaUtcDate } from '../../lib/agenda';
import { calcularMetricas, formatarReais } from '../../lib/metricas';
import {
  SiteConfigSchema,
  clonarConfig,
  linkWhatsappSite,
  normalizarSlug,
  validarSlug,
} from '../schema';
import { SiteRenderer } from '../SiteRenderer';
import { TEMPLATES_LISTA, clonarDefaultConfig, detectarTemplatePorIdeia } from '../templates';
import {
  construirVariaveisSite,
  corTextoContraste,
  formatarPrecoSite,
  garantirContrasteDestaqueSuperficie,
  razaoContrasteWcag,
} from '../templates/shared';
import type { Cliente } from '../../types/cliente';
import type { SiteConfig, TemplateId } from '../types';

function contarOcorrencias(html: string, regex: RegExp): number {
  return (html.match(regex) ?? []).length;
}

describe('Auditoria de QA Sênior — 5 Modelos, Gerador, Acessibilidade e Segurança', () => {
  let errSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    errSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it('renderiza todos os 5 templates com config padrão sem erros ou avisos no console e com apenas 1 <h1> ao vivo', () => {
    for (const tpl of TEMPLATES_LISTA) {
      const htmlAoVivo = renderToStaticMarkup(
        <SiteRenderer
          siteId={`site-${tpl.id}`}
          siteSlug={`slug-${tpl.id}`}
          templateId={tpl.id}
          config={clonarDefaultConfig(tpl.id)}
          modoPreview={false}
        />,
      );

      expect(htmlAoVivo).toContain(tpl.defaultConfig.nomeNegocio);
      expect(contarOcorrencias(htmlAoVivo, /<h1[\s>]/gi)).toBe(1);

      const htmlPreview = renderToStaticMarkup(
        <SiteRenderer
          siteId={`preview-${tpl.id}`}
          siteSlug={`slug-${tpl.id}`}
          templateId={tpl.id}
          config={clonarDefaultConfig(tpl.id)}
          modoPreview={true}
        />,
      );
      expect(contarOcorrencias(htmlPreview, /<h1[\s>]/gi)).toBe(0);
    }

    expect(errSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('suporta casos extremos em todos os 5 modelos: 0 serviços, 12 serviços, textos longos, 7 dias fechados e links opcionais vazios', () => {
    for (const tpl of TEMPLATES_LISTA) {
      const cfgZero: SiteConfig = {
        ...clonarDefaultConfig(tpl.id),
        nomeNegocio: 'N'.repeat(80),
        fraseDestaque: 'F'.repeat(120),
        sobre: 'S'.repeat(300),
        servicos: [],
        horarios: tpl.defaultConfig.horarios.map((h) => ({
          ...h,
          aberto: false,
          abre: '',
          fecha: '',
        })),
        instagram: '',
        linkMapa: '',
      };

      const parsedZero = SiteConfigSchema.safeParse(cfgZero);
      expect(parsedZero.success).toBe(true);

      const htmlZero = renderToStaticMarkup(
        <SiteRenderer
          siteId={`zero-${tpl.id}`}
          siteSlug={`zero-${tpl.id}`}
          templateId={tpl.id}
          config={cfgZero}
          modoPreview={false}
        />,
      );
      expect(htmlZero).toContain('vw-site-empty-card');
      expect(htmlZero).not.toContain('Ver no mapa');

      const cfg12: SiteConfig = {
        ...clonarDefaultConfig(tpl.id),
        servicos: Array.from({ length: 12 }, (_, idx) => ({
          id: `item-${idx}`,
          nome: `Item Extremo ${idx + 1} – Áçêñtó 🔥`,
          descricao: idx === 0 ? '' : 'Descrição longa '.repeat(8).trim(),
          preco: idx === 0 ? null : idx === 1 ? 0 : 1280 + idx,
          duracao_min: 30,
          intervalo_min: 0,
        })),
      };

      const parsed12 = SiteConfigSchema.safeParse(cfg12);
      expect(parsed12.success).toBe(true);

      const html12 = renderToStaticMarkup(
        <SiteRenderer
          siteId={`doze-${tpl.id}`}
          siteSlug={`doze-${tpl.id}`}
          templateId={tpl.id}
          config={cfg12}
          modoPreview={false}
        />,
      );
      expect(html12).toContain('Sob consulta');
      expect(html12).toContain('Gratuito');
      expect(html12).toContain('1.282,00');
    }

    expect(errSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('garante contraste WCAG AA >= 4,5:1 para cores extremas (#FFFFFF, #000000, #FEF08A) em tema claro e escuro', () => {
    const coresExtremas = ['#FFFFFF', '#000000', '#FEF08A', '#1E3A5F', '#F97316'];

    for (const corPrincipal of coresExtremas) {
      for (const corDestaque of coresExtremas) {
        for (const tema of ['escuro', 'claro'] as const) {
          const cfg: SiteConfig = {
            ...clonarDefaultConfig('barbearia'),
            corPrincipal,
            corDestaque,
            tema,
          };

          const vars = construirVariaveisSite(cfg) as Record<string, string>;
          const textoPrincipal = vars['--site-texto-principal'];
          const textoDestaque = vars['--site-texto-destaque'];
          const destaqueTexto = vars['--site-destaque-texto'];
          const fundoSuperficie = tema === 'claro' ? '#FFFFFF' : '#121824';

          expect(razaoContrasteWcag(corPrincipal, textoPrincipal)).toBeGreaterThanOrEqual(4.5);
          expect(razaoContrasteWcag(corDestaque, textoDestaque)).toBeGreaterThanOrEqual(4.5);
          expect(razaoContrasteWcag(destaqueTexto, fundoSuperficie)).toBeGreaterThanOrEqual(4.5);
          expect(corTextoContraste('#FFFFFF')).toBe('#0F172A');
          expect(corTextoContraste('#000000')).toBe('#FFFFFF');
          expect(
            razaoContrasteWcag(
              garantirContrasteDestaqueSuperficie('#FEF08A', 'claro'),
              '#FFFFFF',
            ),
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('codifica URLs do WhatsApp com acentos, emojis, & e # e aplica target/rel seguros', () => {
    const url = linkWhatsappSite('(31) 99999-8888', 'Olá! Corte & Barba #VIP 🔥');
    expect(url).not.toBeNull();
    expect(url!.startsWith('https://wa.me/5531999998888?text=')).toBe(true);
    expect(url).toContain('%26');
    expect(url).toContain('%23');
    expect(decodeURIComponent(url!.split('?text=')[1])).toBe('Olá! Corte & Barba #VIP 🔥');

    // Telefone inválido nunca gera link quebrado
    expect(linkWhatsappSite('12345', 'Oi')).toBeNull();

    const html = renderToStaticMarkup(
      <SiteRenderer
        siteId="wa-test"
        siteSlug="wa-test"
        templateId="barbearia"
        config={{
          ...clonarDefaultConfig('barbearia'),
          whatsapp: '31999998888',
          mensagemWhatsapp: 'Agendar Corte & Barba #Top',
        }}
      />,
    );
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('%26');
  });

  it('calcula "Hoje" no domingo e virada após meia-noite corretamente em America/Sao_Paulo', () => {
    const horariosMadrugada = [
      { dia: 'Segunda', aberto: false, abre: '', fecha: '' },
      { dia: 'Terça', aberto: false, abre: '', fecha: '' },
      { dia: 'Quarta', aberto: false, abre: '', fecha: '' },
      { dia: 'Quinta', aberto: false, abre: '', fecha: '' },
      { dia: 'Sexta', aberto: true, abre: '18:00', fecha: '02:00' },
      { dia: 'Sábado', aberto: true, abre: '12:00', fecha: '23:00' },
      { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
    ];

    // Sábado 00:30 SP -> ainda está no turno estendido de Sexta (18:00–02:00)
    const sabado0030 = spParaUtcDate('2026-12-12', '00:30');
    const resSabado = resolverHorariosComHoje(horariosMadrugada, sabado0030);
    expect(resSabado.abertoAgora).toBe(true);
    expect(resSabado.itens.find((i) => i.dia === 'Sábado')?.ehHoje).toBe(true);

    // Domingo 14:00 SP -> Domingo destacado como Hoje e fechado
    const domingo1400 = spParaUtcDate('2026-12-13', '14:00');
    const resDomingo = resolverHorariosComHoje(horariosMadrugada, domingo1400);
    expect(resDomingo.abertoAgora).toBe(false);
    expect(resDomingo.itens.find((i) => i.dia === 'Domingo')?.ehHoje).toBe(true);
  });

  it('valida formatação monetária BRL e regra de métricas de receita (R$ 80 + R$ 200 = R$ 280)', () => {
    expect(formatarPrecoSite(1280).replace(/\u00a0/g, ' ')).toBe('R$ 1.280,00');
    expect(formatarReais(280).replace(/\u00a0/g, ' ')).toBe('R$ 280,00');

    const baseCli = (id: string, valor: number, status: 'ativo' | 'suspenso'): Cliente => ({
      id,
      user_id: null,
      nome: `Cliente ${id}`,
      site_url: `https://${id}.com.br`,
      whatsapp: '11999990000',
      endereco: '',
      valor_mensal: valor,
      status,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const metricasAtivos = calcularMetricas([
      baseCli('a', 80, 'ativo'),
      baseCli('b', 200, 'ativo'),
    ]);
    expect(metricasAtivos.receitaAtiva).toBe(280);
    expect(metricasAtivos.receitaSuspensa).toBe(0);

    const metricasMisto = calcularMetricas([
      baseCli('a', 80, 'ativo'),
      baseCli('b', 200, 'suspenso'),
    ]);
    expect(metricasMisto.receitaAtiva).toBe(80);
    expect(metricasMisto.receitaSuspensa).toBe(200);
  });

  it('bloqueia XSS em dados do site, rejeita 50.000 caracteres e URLs javascript:/data:', () => {
    const xssPayload = '<script>alert(1)</script><img src=x onerror=alert(2)><svg onload=alert(3)>';
    const cfgXss: SiteConfig = {
      ...clonarDefaultConfig('barbearia'),
      nomeNegocio: xssPayload,
      sobre: xssPayload,
    };

    const html = renderToStaticMarkup(
      <SiteRenderer siteId="xss" siteSlug="xss-site" templateId="barbearia" config={cfgXss} />,
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<svg onload');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

    const gigante = SiteConfigSchema.safeParse({
      ...clonarDefaultConfig('barbearia'),
      sobre: 'X'.repeat(50_000),
    });
    expect(gigante.success).toBe(false);

    const jsUrl = SiteConfigSchema.safeParse({
      ...clonarDefaultConfig('barbearia'),
      instagram: 'javascript:alert(1)',
      linkMapa: 'data:text/html,<script>alert(1)</script>',
    });
    expect(jsUrl.success).toBe(false);
  });

  it('garante isolamento completo entre dois sites do mesmo template e sugere templates corretamente', () => {
    const siteA = clonarDefaultConfig('barbearia');
    const siteB = clonarConfig(siteA);

    siteA.nomeNegocio = 'Barbearia Alpha Exclusiva';
    siteA.corPrincipal = '#7C3AED';
    siteA.servicos[0].nome = 'Corte Alpha Especial';
    siteA.servicos[0].preco = 99;

    expect(siteB.nomeNegocio).not.toBe(siteA.nomeNegocio);
    expect(siteB.corPrincipal).not.toBe(siteA.corPrincipal);
    expect(siteB.servicos[0].nome).not.toBe(siteA.servicos[0].nome);
    expect(siteB.servicos[0].preco).not.toBe(siteA.servicos[0].preco);

    const casos: Array<[string, TemplateId]> = [
      ['Quero um site para minha barbearia com agendamento', 'barbearia'],
      ['Academia de musculação e crossfit', 'academia'],
      ['Loja virtual para catálogo de produtos', 'loja-virtual'],
      ['Restaurante com cardápio digital', 'restaurante'],
      ['Imobiliária de casas e apartamentos', 'imobiliaria'],
    ];
    for (const [texto, esperado] of casos) {
      expect(detectarTemplatePorIdeia(texto)).toBe(esperado);
    }

    expect(validarSlug('admin').valido).toBe(false);
    expect(validarSlug(normalizarSlug('Barbearia São José!')).valido).toBe(true);
  });
});
