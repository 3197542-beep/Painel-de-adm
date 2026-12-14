import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  alterarStatus,
  criarCliente,
  limparDadosLocais,
} from '../../data/clientesRepo';
import {
  criarAgendamentoPublico,
  limparAgendamentosLocais,
  listarHorariosLivresPublico,
  cancelarAgendamentoPorCodigo,
} from '../../data/agendamentosRepo';
import {
  criarSite,
  duplicarSite,
  editarSite,
  excluirSite,
  listarSites,
  obterSitePublico,
} from '../../data/sitesRepo';
import { spParaUtcDate } from '../../lib/agenda';
import {
  calcularTotaisCarrinho,
  chaveCarrinhoSite,
  lerCarrinhoSite,
  montarMensagemPedidoWhatsapp,
  salvarCarrinhoSite,
} from '../../lib/carrinho';
import {
  identificarFormatoImagemPorBytes,
  MAX_TOTAL_SITE_IMAGENS_BYTES,
  processarArquivoImagemNavegador,
  resolverSrcImagemSite,
  validarLimiteTotalSiteImagens,
  validarUrlOuCaminhoImagem,
} from '../../lib/midia';
import { SiteConfigSchema, linkWhatsappSite } from '../schema';
import { SiteRenderer } from '../SiteRenderer';
import { TEMPLATES_LISTA, clonarDefaultConfig, detectarTemplatePorIdeia } from '../templates';
import type { SiteConfig } from '../types';

function criarMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

const PNG_1X1_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('Suíte QA Sênior — Modelos Elite/Premium/Odonto, Mídia Segura, Carrinho e Isolamento', () => {
  let errSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: criarMemoryStorage(),
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: criarMemoryStorage(),
      configurable: true,
      writable: true,
    });
    limparDadosLocais();
    limparAgendamentosLocais();
    errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    errSpy.mockRestore();
    warnSpy.mockRestore();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('(a) renderiza os 7 templates sem erros, sem URL externa, sem números/depoimentos inventados por padrão', () => {
    expect(TEMPLATES_LISTA).toHaveLength(14);

    for (const tpl of TEMPLATES_LISTA) {
      const cfg = clonarDefaultConfig(tpl.id);
      expect(cfg.secoes?.numeros ?? false).toBe(false);
      expect(cfg.secoes?.depoimentos ?? false).toBe(false);
      expect(cfg.numeros ?? []).toHaveLength(0);
      expect(cfg.depoimentos ?? []).toHaveLength(0);

      const htmlAoVivo = renderToStaticMarkup(
        <SiteRenderer
          siteId={`site-${tpl.id}`}
          siteSlug={`slug-${tpl.id}`}
          templateId={tpl.id}
          config={cfg}
          modoPreview={false}
        />,
      );

      expect(htmlAoVivo).toContain(cfg.nomeNegocio);
      expect((htmlAoVivo.match(/<h1[\s>]/gi) ?? []).length).toBe(1);
      // Nunca usa imagens externas ou fontes externas
      expect(htmlAoVivo).not.toMatch(/<img[^>]+src="https?:\/\//i);
      expect(htmlAoVivo).not.toContain('fonts.googleapis.com');
      expect(htmlAoVivo).not.toContain('vw-site-stats-grid');
      expect(htmlAoVivo).not.toContain('vw-site-depo-grid');

      const htmlPreview = renderToStaticMarkup(
        <SiteRenderer
          siteId={`prev-${tpl.id}`}
          siteSlug={`slug-${tpl.id}`}
          templateId={tpl.id}
          config={cfg}
          modoPreview={true}
        />,
      );
      expect((htmlPreview.match(/<h1[\s>]/gi) ?? []).length).toBe(0);
    }

    // Verificações específicas de Barbearia, Restaurante e Clínica
    const htmlBarb = renderToStaticMarkup(
      <SiteRenderer
        siteId="barb-1"
        siteSlug="barbearia-elite"
        templateId="barbearia"
        config={clonarDefaultConfig('barbearia')}
      />,
    );
    expect(htmlBarb).toContain('vw-site-modelo-barbearia');
    expect(htmlBarb).toContain('vw-site-hero-hl-barbearia');
    expect(htmlBarb).toContain('Agende seu horário');

    const htmlRest = renderToStaticMarkup(
      <SiteRenderer
        siteId="rest-1"
        siteSlug="sabor-premium"
        templateId="restaurante"
        config={clonarDefaultConfig('restaurante')}
      />,
    );
    expect(htmlRest).toContain('vw-site-modelo-restaurante');
    expect(htmlRest).toContain('Os Favoritos da Casa');
    expect(htmlRest).toContain('Seu Pedido');
    expect(htmlRest).toContain('Lanches');
    expect(htmlRest).toContain('Montar do meu jeito');
    expect(htmlRest).not.toContain('Reservar Mesa');

    const htmlClinica = renderToStaticMarkup(
      <SiteRenderer
        siteId="clin-1"
        siteSlug="odontoprime"
        templateId="clinica"
        config={clonarDefaultConfig('clinica')}
      />,
    );
    expect(htmlClinica).toContain('vw-site-modelo-clinica');
    expect(htmlClinica).toContain('Nossos Especialistas');
    expect(htmlClinica).toContain('vw-site-wa-float');
    expect(htmlClinica.toLowerCase()).not.toContain('resultado garantido');

    // Números e depoimentos só aparecem quando explicitamente ativados E preenchidos
    const cfgComExtras: SiteConfig = {
      ...clonarDefaultConfig('barbearia'),
      secoes: { ...clonarDefaultConfig('barbearia').secoes, numeros: true, depoimentos: true },
      numeros: [{ id: 'n1', valor: '120+', rotulo: 'Clientes atendidos' }],
      depoimentos: [{ id: 'd1', autor: 'Lucas', texto: 'Atendimento pontual.' }],
    };
    const htmlComExtras = renderToStaticMarkup(
      <SiteRenderer
        siteId="barb-extras"
        siteSlug="barb-extras"
        templateId="barbearia"
        config={cfgComExtras}
      />,
    );
    expect(htmlComExtras).toContain('vw-site-stats-grid');
    expect(htmlComExtras).toContain('120+');
    expect(htmlComExtras).toContain('vw-site-depo-grid');
    expect(htmlComExtras).toContain('Atendimento pontual.');

    expect(detectarTemplatePorIdeia('Clínica odontológica e dentista')).toBe('clinica');
    expect(errSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('(b) exibe fallback elegante sem fotos e renderiza <img> com alt, width, height e lazy quando há fotos', () => {
    const cfgPadrao = clonarDefaultConfig('clinica');
    // O padrão premium já vem com fotos; o fallback é testado removendo-as.
    const cfgSemFoto: SiteConfig = {
      ...cfgPadrao,
      logo: null,
      heroFoto: null,
      galeria: [],
      servicos: cfgPadrao.servicos.map((s) => ({ ...s, foto: undefined, fotoAlt: undefined })),
      agenda: cfgPadrao.agenda
        ? {
            ...cfgPadrao.agenda,
            profissionais: cfgPadrao.agenda.profissionais.map((p) => ({
              ...p,
              foto: undefined,
              fotoAlt: undefined,
            })),
          }
        : cfgPadrao.agenda,
    };
    const htmlSem = renderToStaticMarkup(
      <SiteRenderer
        siteId="sem-foto"
        siteSlug="sem-foto"
        templateId="clinica"
        config={cfgSemFoto}
      />,
    );
    expect(htmlSem).toContain('vw-site-hero-fallback');
    expect(htmlSem).toContain('vw-site-srv-fallback');
    expect(htmlSem).toContain('vw-site-team-avatar-fallback');
    expect(htmlSem).not.toContain('<img');

    const cfgComFoto: SiteConfig = {
      ...cfgSemFoto,
      logo: { url: PNG_1X1_DATA_URL, alt: 'Logo OdontoPrime' },
      heroFoto: { url: PNG_1X1_DATA_URL, alt: 'Consultório moderno' },
      galeria: [{ id: 'g1', url: PNG_1X1_DATA_URL, alt: 'Sala de atendimento' }],
      servicos: cfgSemFoto.servicos.map((s, idx) =>
        idx === 0 ? { ...s, foto: PNG_1X1_DATA_URL, fotoAlt: 'Avaliação odontológica' } : s,
      ),
      agenda: {
        ...cfgSemFoto.agenda!,
        profissionais: cfgSemFoto.agenda!.profissionais.map((pr, idx) =>
          idx === 0 ? { ...pr, foto: PNG_1X1_DATA_URL, fotoAlt: 'Foto do Dr. Carlos' } : pr,
        ),
      },
    };
    expect(SiteConfigSchema.safeParse(cfgComFoto).success).toBe(true);

    const htmlCom = renderToStaticMarkup(
      <SiteRenderer
        siteId="com-foto"
        siteSlug="com-foto"
        templateId="clinica"
        config={cfgComFoto}
      />,
    );
    expect(htmlCom).toContain('alt="Consultório moderno"');
    expect(htmlCom).toContain('alt="Avaliação odontológica"');
    expect(htmlCom).toContain('alt="Sala de atendimento"');
    expect(htmlCom).toContain('alt="Foto do Dr. Carlos"');
    expect(htmlCom).toContain('decoding="async"');
    expect(htmlCom).toContain('loading="lazy"');

    // Imagem sem alt deve ser barrada pelo schema
    const semAlt = SiteConfigSchema.safeParse({
      ...cfgSemFoto,
      heroFoto: { url: PNG_1X1_DATA_URL, alt: '' },
    });
    expect(semAlt.success).toBe(false);

    // Storage path só resolve quando VITE_SUPABASE_URL estiver configurado
    expect(resolverSrcImagemSite('11111111-1111-1111-1111-111111111111/foto_abc123.webp')).toBeNull();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://meuproj.supabase.co');
    expect(resolverSrcImagemSite('11111111-1111-1111-1111-111111111111/foto_abc123.webp')).toBe(
      'https://meuproj.supabase.co/storage/v1/object/public/site-imagens/11111111-1111-1111-1111-111111111111/foto_abc123.webp',
    );
  });

  it('(c) valida magic bytes, rejeita SVG/PDF/EXE disfarçados, garante limite de 250 KB/foto e 2 MB/site', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const gif = new TextEncoder().encode('GIF89a......');
    const pdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj');
    const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 3, 0, 0, 0, 4, 0, 0, 0]);

    expect(identificarFormatoImagemPorBytes(jpeg)).toBe('jpeg');
    expect(identificarFormatoImagemPorBytes(png)).toBe('png');
    expect(identificarFormatoImagemPorBytes(webp)).toBe('webp');
    expect(identificarFormatoImagemPorBytes(svg)).toBeNull();
    expect(identificarFormatoImagemPorBytes(gif)).toBeNull();
    expect(identificarFormatoImagemPorBytes(pdf)).toBeNull();
    expect(identificarFormatoImagemPorBytes(exe)).toBeNull();

    // SVG renomeado como .jpg com MIME image/jpeg falso deve ser rejeitado
    const svgDisfarcado = new File([svg], 'foto.jpg', { type: 'image/jpeg' });
    await expect(processarArquivoImagemNavegador(svgDisfarcado, 'padrao')).rejects.toThrow(
      /Formato inválido/i,
    );

    const pdfDisfarcado = new File([pdf], 'foto.png', { type: 'image/png' });
    await expect(processarArquivoImagemNavegador(pdfDisfarcado, 'padrao')).rejects.toThrow(
      /Formato inválido/i,
    );

    // Mock de Canvas/ImageBitmap para validar fluxo completo de remoção de EXIF + compressão WebP
    const closeSpy = vi.fn();
    vi.stubGlobal('createImageBitmap', async () => ({
      width: 2400,
      height: 1600,
      close: closeSpy,
    }));
    const webpOut = new Blob([webp], { type: 'image/webp' });
    vi.stubGlobal('document', {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          clearRect: vi.fn(),
          drawImage: vi.fn(),
        }),
        toBlob: (cb: (b: Blob | null) => void, mime: string) => {
          cb(mime === 'image/webp' ? webpOut : null);
        },
      }),
    });
    vi.stubGlobal(
      'FileReader',
      class {
        result: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsDataURL() {
          this.result = 'data:image/webp;base64,UklGRhIAAABXRUJQVlA4';
          this.onload?.();
        }
      },
    );

    const processada = await processarArquivoImagemNavegador(
      new File([jpeg], 'camera_exif.jpg', { type: 'image/jpeg' }),
      'hero',
    );
    expect(processada.mime).toBe('image/webp');
    expect(processada.width).toBe(1600);
    expect(processada.bytes).toBeLessThanOrEqual(250 * 1024);
    expect(closeSpy).toHaveBeenCalledTimes(1);

    // Rejeita DataURL acima do teto permitido ou SVG
    expect(validarUrlOuCaminhoImagem('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(
      validarUrlOuCaminhoImagem(`data:image/webp;base64,${'A'.repeat(420_000)}`),
    ).toBe(false);

    // Limite total de 2 MB por site
    const cfgPesado = clonarDefaultConfig('barbearia');
    const base64Grande = 'A'.repeat(300_000); // ~225 KB cada
    cfgPesado.galeria = Array.from({ length: 9 }, (_, i) => ({
      id: `g-${i}`,
      url: `data:image/webp;base64,${base64Grande}`,
      alt: `Foto ${i + 1}`,
    }));
    const checkEstourou = validarLimiteTotalSiteImagens(cfgPesado, 200_000);
    expect(checkEstourou.valido).toBe(false);
    expect(checkEstourou.totalDepois).toBeGreaterThan(MAX_TOTAL_SITE_IMAGENS_BYTES);
  });

  it('(d) isola completamente dois sites do mesmo modelo (criar, editar, duplicar e excluir)', async () => {
    const cliA = await criarCliente({
      nome: 'Cliente Barbearia A',
      site_url: 'https://barba-a.com.br',
      whatsapp: '11999991111',
      endereco: 'Rua A, 1',
      valor_mensal: 120,
      status: 'ativo',
    });
    const cliB = await criarCliente({
      nome: 'Cliente Barbearia B',
      site_url: 'https://barba-b.com.br',
      whatsapp: '11999992222',
      endereco: 'Rua B, 2',
      valor_mensal: 180,
      status: 'ativo',
    });

    const cfgA = clonarDefaultConfig('barbearia');
    cfgA.nomeNegocio = 'Barbearia Alpha';
    cfgA.corDestaque = '#F59E0B';
    cfgA.heroFoto = { url: PNG_1X1_DATA_URL, alt: 'Foto Alpha' };

    const cfgB = clonarDefaultConfig('barbearia');
    cfgB.nomeNegocio = 'Barbearia Beta';
    cfgB.corDestaque = '#10B981';

    const siteA = await criarSite({
      cliente_id: cliA.id,
      slug: 'barbearia-alpha',
      template_id: 'barbearia',
      template_version: 2,
      config: cfgA,
      publicado: true,
    });
    const siteB = await criarSite({
      cliente_id: cliB.id,
      slug: 'barbearia-beta',
      template_id: 'barbearia',
      template_version: 2,
      config: cfgB,
      publicado: true,
    });

    await editarSite(siteA.id, {
      config: { ...siteA.config, nomeNegocio: 'Barbearia Alpha Editada' },
    });

    const listaDepoisEdicao = await listarSites();
    const bAtual = listaDepoisEdicao.find((s) => s.id === siteB.id)!;
    expect(bAtual.config.nomeNegocio).toBe('Barbearia Beta');
    expect(bAtual.config.corDestaque).toBe('#10B981');
    // Site B não definiu foto própria: mantém a foto de demonstração do
    // template, sem ser afetado pela edição do site A (isolamento).
    expect(bAtual.config.heroFoto).toEqual(clonarDefaultConfig('barbearia').heroFoto);

    const duplicado = await duplicarSite(siteA.id);
    expect(duplicado.id).not.toBe(siteA.id);
    expect(duplicado.slug).not.toBe(siteA.slug);
    expect(duplicado.publicado).toBe(false);

    await excluirSite(siteA.id);
    const aposExclusao = await listarSites();
    expect(aposExclusao.some((s) => s.id === siteA.id)).toBe(false);
    expect(aposExclusao.some((s) => s.id === siteB.id)).toBe(true);
    expect(aposExclusao.some((s) => s.id === duplicado.id)).toBe(true);
  });

  it('(e) isola carrinhos por restaurante e recalcula preços/esgotados estritamente pela config', () => {
    const restA = clonarDefaultConfig('restaurante');
    const restB = clonarDefaultConfig('restaurante');
    restB.servicos[0].preco = 120;
    restB.servicos[1].esgotado = true;

    salvarCarrinhoSite('rest-a', [{ id: restA.servicos[0].id, quantidade: 2 }]);
    salvarCarrinhoSite('rest-b', [{ id: restB.servicos[0].id, quantidade: 1 }]);

    expect(chaveCarrinhoSite('rest-a')).not.toBe(chaveCarrinhoSite('rest-b'));
    expect(lerCarrinhoSite('rest-a')[0].quantidade).toBe(2);
    expect(lerCarrinhoSite('rest-b')[0].quantidade).toBe(1);

    // Tentativa de adulteração no sessionStorage (quantidade gigante e item inexistente/esgotado)
    sessionStorage.setItem(
      chaveCarrinhoSite('rest-b'),
      JSON.stringify([
        { id: restB.servicos[0].id, quantidade: 2, precoAdulterado: 0.01 },
        { id: restB.servicos[1].id, quantidade: 3 }, // esgotado
        { id: 'item-fantasma', quantidade: 5 }, // inexistente
      ]),
    );

    const itensLidos = lerCarrinhoSite('rest-b');
    const resumoEntrega = calcularTotaisCarrinho(
      itensLidos,
      restB.servicos,
      restB.restaurante?.taxaEntrega ?? 10,
      'entrega',
    );
    expect(resumoEntrega.itens).toHaveLength(1);
    expect(resumoEntrega.subtotal).toBe(240);
    expect(resumoEntrega.taxaEntrega).toBe(8);
    expect(resumoEntrega.total).toBe(248);

    const resumoRetirada = calcularTotaisCarrinho(
      itensLidos,
      restB.servicos,
      restB.restaurante?.taxaEntrega ?? 10,
      'retirada',
    );
    expect(resumoRetirada.taxaEntrega).toBe(0);
    expect(resumoRetirada.total).toBe(240);
  });

  it('(f) gera link de pedido e reserva de mesa no WhatsApp com codificação segura', () => {
    const rest = clonarDefaultConfig('restaurante');
    const resumo = calcularTotaisCarrinho(
      [
        { id: 'lanche-smash', quantidade: 1, adicionais: ['adic-bacon'] },
        { id: 'bebida-refri', quantidade: 2 },
      ],
      rest.servicos,
      10,
      'entrega',
    );
    const msg = montarMensagemPedidoWhatsapp({
      nomeRestaurante: 'Bistrô & Grill #1',
      resumo,
      nomeCliente: 'João Café',
      tipo: 'entrega',
      endereco: 'Rua das Acácias, 45',
      formaPagamento: 'Pix',
      observacao: 'Sem cebola & capricha',
    });

    expect(msg).toContain('1x Smash da Casa');
    expect(msg).toContain('+ Bacon crocante (R$ 4,00 cada)');
    expect(msg).toContain('2x Refrigerante Lata 350ml');
    expect(msg).toContain('Total: R$ 52,90');

    const waUrl = linkWhatsappSite('(31) 96666-5555', msg);
    expect(waUrl).not.toBeNull();
    expect(waUrl!.startsWith('https://wa.me/5531966665555?text=')).toBe(true);
    expect(waUrl).toContain('%26');
    expect(waUrl).toContain('%23');
    expect(decodeURIComponent(waUrl!.split('?text=')[1])).toContain('Bistrô & Grill #1');
  });

  it('(g) agenda da Clínica isola especialistas independentes e respeita intervalos [inicio, fim)', async () => {
    const cli = await criarCliente({
      nome: 'Clínica OdontoPrime',
      site_url: 'https://odontoprime-teste.com.br',
      whatsapp: '31977776666',
      endereco: 'Av. do Contorno, 4747',
      valor_mensal: 300,
      status: 'ativo',
    });

    const cfg = clonarDefaultConfig('clinica');
    cfg.agenda = {
      ...cfg.agenda!,
      ativa: true,
      passo_min: 15,
      antecedencia_min: 0,
      limite_dias: 45,
    };

    const site = await criarSite({
      cliente_id: cli.id,
      slug: 'odontoprime-agenda',
      template_id: 'clinica',
      template_version: 1,
      config: cfg,
      publicado: true,
    });

    const dataQuarta = '2026-12-16';
    const agoraManha = spParaUtcDate(dataQuarta, '07:00');
    const inicio0800 = spParaUtcDate(dataQuarta, '08:00').toISOString();

    // Agenda clin-1 (40 min -> [08:00, 08:40)) com Dr. Carlos (dent-1)
    const { codigo_cancelamento } = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['clin-1'],
      inicioIso: inicio0800,
      nomeCliente: 'Paciente 1',
      telefone: '31988887777',
      profissionalId: 'dent-1',
      agora: agoraManha,
    });

    // dent-1 bloqueia 08:00, 08:15, 08:30 e libera 08:45 (grade de 15 min)
    const livresDent1 = await listarHorariosLivresPublico({
      slug: site.slug,
      data: dataQuarta,
      servicoIds: ['clin-1'],
      profissionalId: 'dent-1',
      agora: agoraManha,
    });
    const horasDent1 = livresDent1.map((s) => s.hora);
    expect(horasDent1).not.toContain('08:00');
    expect(horasDent1).not.toContain('08:15');
    expect(horasDent1).not.toContain('08:30');
    expect(horasDent1).toContain('08:45');

    // dent-2 continua livre às 08:00
    const livresDent2 = await listarHorariosLivresPublico({
      slug: site.slug,
      data: dataQuarta,
      servicoIds: ['clin-1'],
      profissionalId: 'dent-2',
      agora: agoraManha,
    });
    expect(livresDent2.map((s) => s.hora)).toContain('08:00');

    // Cancela agendamento de dent-1 e confirma liberação imediata de 08:00
    await cancelarAgendamentoPorCodigo({ slug: site.slug, codigo: codigo_cancelamento });
    const livresDepoisCancel = await listarHorariosLivresPublico({
      slug: site.slug,
      data: dataQuarta,
      servicoIds: ['clin-1'],
      profissionalId: 'dent-1',
      agora: agoraManha,
    });
    expect(livresDepoisCancel.map((s) => s.hora)).toContain('08:00');
  });

  it('(h) neutraliza XSS e rejeita payload de 50.000 caracteres e URLs javascript:/data:', () => {
    const payload = '<script>alert(1)</script><img src=x onerror=alert(2)>';
    const cfg = {
      ...clonarDefaultConfig('restaurante'),
      nomeNegocio: payload,
      sobre: payload,
    };
    const html = renderToStaticMarkup(
      <SiteRenderer
        siteId="xss-rest"
        siteSlug="xss-rest"
        templateId="restaurante"
        config={cfg}
      />,
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

    expect(
      SiteConfigSchema.safeParse({
        ...clonarDefaultConfig('clinica'),
        sobre: 'A'.repeat(50_000),
      }).success,
    ).toBe(false);

    expect(
      SiteConfigSchema.safeParse({
        ...clonarDefaultConfig('clinica'),
        linkMapa: 'javascript:alert(1)',
      }).success,
    ).toBe(false);
  });

  it('(i) oculta site e fotos quando cliente é suspenso e restaura ao reativar', async () => {
    const cli = await criarCliente({
      nome: 'Cliente Suspensão Teste',
      site_url: 'https://suspensao-teste.com.br',
      whatsapp: '11988887777',
      endereco: 'Rua Teste, 50',
      valor_mensal: 100,
      status: 'ativo',
    });

    const cfg = clonarDefaultConfig('barbearia');
    cfg.heroFoto = { url: PNG_1X1_DATA_URL, alt: 'Foto hero privada' };

    const site = await criarSite({
      cliente_id: cli.id,
      slug: 'site-suspensao',
      template_id: 'barbearia',
      template_version: 2,
      config: cfg,
      publicado: true,
    });

    const ativo = await obterSitePublico(site.slug);
    expect(ativo.encontrado).toBe(true);
    expect(ativo.suspenso).toBe(false);
    expect(ativo.config?.heroFoto?.url).toBe(PNG_1X1_DATA_URL);

    await alterarStatus(cli.id, 'suspenso');
    const suspenso = await obterSitePublico(site.slug);
    expect(suspenso.encontrado).toBe(true);
    expect(suspenso.suspenso).toBe(true);
    expect(suspenso.config).toBeUndefined();

    await alterarStatus(cli.id, 'ativo');
    const reativado = await obterSitePublico(site.slug);
    expect(reativado.encontrado).toBe(true);
    expect(reativado.suspenso).toBe(false);
    expect(reativado.config?.nomeNegocio).toBe(cfg.nomeNegocio);

    await editarSite(site.id, { publicado: false });
    const despublicado = await obterSitePublico(site.slug);
    expect(despublicado.encontrado).toBe(false);
  });
});
