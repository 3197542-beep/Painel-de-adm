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
} from '../../data/agendamentosRepo';
import { criarSite, editarSite, listarSites, obterSitePublico } from '../../data/sitesRepo';
import { spParaUtcDate } from '../../lib/agenda';
import { formatarReais, receitaMensalAtiva } from '../../lib/metricas';
import {
  MAX_TOTAL_SITE_IMAGENS_BYTES,
  processarArquivoImagemNavegador,
  validarLimiteTotalSiteImagens,
} from '../../lib/midia';
import type { Cliente } from '../../types/cliente';
import { SiteConfigSchema } from '../schema';
import { SiteRenderer } from '../SiteRenderer';
import { TEMPLATES_LISTA, clonarDefaultConfig, detectarTemplatePorIdeia } from '../templates';
import {
  corTextoContraste,
  garantirContrasteDestaqueSuperficie,
  razaoContrasteWcag,
} from '../templates/shared';
import { SiteAgendamentoFluxo } from '../sections';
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

describe('Suíte Salão de Beleza — Visual, Agenda, Qualquer Profissional, Segurança e Isolamento', () => {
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
    vi.unstubAllGlobals();
  });

  it('(a) renderiza o modelo Salão com lótus inline, slogan, 7 serviços premium com foto, filtros de categoria, CTA e faixa rápida sem nomes proibidos nem mídia externa', () => {
    const cfg = clonarDefaultConfig('salao');
    expect(cfg.corPrincipal).toBe('#0E0709');
    expect(cfg.corDestaque).toBe('#FF6FA5');
    expect(cfg.servicos).toHaveLength(7);
    expect(cfg.servicos.every((s) => s.preco_a_partir === true)).toBe(true);

    const html = renderToStaticMarkup(
      <SiteRenderer
        siteId="salao-teste-1"
        siteSlug="salao-teste-1"
        templateId="salao"
        config={cfg}
      />,
    );

    expect(html).toContain('data-site-modelo="salao"');
    expect(html).toContain('data-salao-padrao="true"');
    expect(html).toContain('vw-site-lotus-svg');
    expect(html).toContain('vw-site-salao-petals');
    expect(html).toContain(cfg.nomeNegocio);
    expect(html).toContain(cfg.slogan!);
    expect(html).toContain('vw-site-hero-hl-salao');
    expect(html).toContain('Agendar Agora');
    expect(html).toContain('Conheça o Studio');
    expect(html).toContain('A partir de R$');
    expect(html).toContain('Unhas');
    expect(html).toContain('Sobrancelhas');
    expect(html).toContain('Maquiagem');
    expect(html).toContain('Horário de Funcionamento');
    expect(html).toContain('Nossa Localização');
    expect(html).toContain('Fale Conosco');

    // Nunca usa os nomes das imagens de referência como padrão
    expect(html.toLowerCase()).not.toContain('bella essence');
    expect(html.toLowerCase()).not.toContain('bella glamour');
    // Zero mídia ou fonte externa
    expect(html).not.toMatch(/<img[^>]+src="https?:\/\//i);
    expect(html).not.toContain('fonts.googleapis.com');
    expect(errSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('(b) mantém Avaliações e Números desligados/vazios por padrão e só exibe quando explicitamente ativados e preenchidos', () => {
    const cfgPadrao = clonarDefaultConfig('salao');
    expect(cfgPadrao.secoes?.numeros).toBe(false);
    expect(cfgPadrao.secoes?.depoimentos).toBe(false);
    expect(cfgPadrao.numeros).toHaveLength(0);
    expect(cfgPadrao.depoimentos).toHaveLength(0);

    const htmlPadrao = renderToStaticMarkup(
      <SiteRenderer siteId="s-padrao" templateId="salao" config={cfgPadrao} />,
    );
    expect(htmlPadrao).not.toContain('vw-site-stats-grid');
    expect(htmlPadrao).not.toContain('vw-site-depo-grid');

    // Mesmo se ativar a flag mas sem itens, continua oculto
    const htmlVazioAtivo = renderToStaticMarkup(
      <SiteRenderer
        siteId="s-vazio"
        templateId="salao"
        config={{
          ...cfgPadrao,
          secoes: { ...cfgPadrao.secoes, numeros: true, depoimentos: true },
        }}
      />,
    );
    expect(htmlVazioAtivo).not.toContain('vw-site-stats-grid');
    expect(htmlVazioAtivo).not.toContain('vw-site-depo-grid');

    // Ativado + preenchido renderiza corretamente
    const htmlPreenchido = renderToStaticMarkup(
      <SiteRenderer
        siteId="s-cheio"
        templateId="salao"
        config={{
          ...cfgPadrao,
          secoes: { ...cfgPadrao.secoes, numeros: true, depoimentos: true },
          numeros: [{ id: 'n1', valor: '8 anos', rotulo: 'Atendimento próprio' }],
          depoimentos: [{ id: 'd1', autor: 'Camila R.', texto: 'Pontualidade e cuidado.' }],
        }}
      />,
    );
    expect(htmlPreenchido).toContain('vw-site-stats-grid');
    expect(htmlPreenchido).toContain('8 anos');
    expect(htmlPreenchido).toContain('vw-site-depo-grid');
    expect(htmlPreenchido).toContain('Pontualidade e cuidado.');
  });

  it('(c) calcula intervalos exatos [inicio, fim) somando múltiplos serviços do Salão e impede sobreposição', async () => {
    const cli = await criarCliente({
      nome: 'Studio Rosa',
      site_url: 'https://studiorosa-teste.com.br',
      whatsapp: '31999998888',
      endereco: 'Rua das Acácias, 100',
      valor_mensal: 150,
      status: 'ativo',
    });

    const cfg = clonarDefaultConfig('salao');
    cfg.agenda = {
      ...cfg.agenda!,
      ativa: true,
      passo_min: 15,
      antecedencia_min: 0,
      limite_dias: 30,
      profissionais: [{ id: 'pro-unica', nome: 'Mariana', especialidade: 'Unhas' }],
    };

    const site = await criarSite({
      cliente_id: cli.id,
      slug: 'studio-rosa-intervalos',
      template_id: 'salao',
      template_version: 1,
      config: cfg,
      publicado: true,
    });

    const dataQuarta = '2026-12-16';
    const agoraManha = spParaUtcDate(dataQuarta, '07:00');
    const inicio0800 = spParaUtcDate(dataQuarta, '08:00').toISOString();

    // Soma exata das durações do padrão premium: salao-2 + salao-3 a partir das 08:00
    const duracaoDe = (id: string) => cfg.servicos.find((s) => s.id === id)!.duracao_min!;
    const totalMin = duracaoDe('salao-2') + duracaoDe('salao-3');
    const horaDeMinutos = (min: number) =>
      `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
    const res = await criarAgendamentoPublico({
      slug: site.slug,
      servicoIds: ['salao-2', 'salao-3'],
      inicioIso: inicio0800,
      nomeCliente: 'Fernanda Dias',
      telefone: '31988887777',
      profissionalId: 'pro-unica',
      agora: agoraManha,
    });
    expect(res.agendamento.duracao_total_min).toBe(totalMin);
    expect(res.agendamento.fim).toBe(
      spParaUtcDate(dataQuarta, horaDeMinutos(480 + totalMin)).toISOString(),
    );

    const livres = await listarHorariosLivresPublico({
      slug: site.slug,
      data: dataQuarta,
      servicoIds: ['salao-3'],
      profissionalId: 'pro-unica',
      agora: agoraManha,
    });
    const horas = livres.map((s) => s.hora);
    expect(horas).not.toContain('08:00');
    expect(horas).not.toContain(horaDeMinutos(480 + totalMin - 15));
    // próximo slot da grade de 15 min após o fim exato do intervalo ocupado
    expect(horas).toContain(horaDeMinutos(Math.ceil((480 + totalMin) / 15) * 15));
  });

  it('(d) suporta "Qualquer profissional (primeiro disponível)" alocando livre e bloqueando quando todas estão ocupadas', async () => {
    const cli = await criarCliente({
      nome: 'Espaço Essencial',
      site_url: 'https://espacoessencial-teste.com.br',
      whatsapp: '31988886666',
      endereco: 'Av. Brasil, 200',
      valor_mensal: 200,
      status: 'ativo',
    });

    const cfg = clonarDefaultConfig('salao');
    cfg.agenda = {
      ...cfg.agenda!,
      ativa: true,
      passo_min: 15,
      antecedencia_min: 0,
      limite_dias: 30,
    };

    const site = await criarSite({
      cliente_id: cli.id,
      slug: 'espaco-essencial-qualquer',
      template_id: 'salao',
      template_version: 1,
      config: cfg,
      publicado: true,
    });

    const dataQuarta = '2026-12-16';
    const agoraManha = spParaUtcDate(dataQuarta, '07:00');
    const inicio0800 = spParaUtcDate(dataQuarta, '08:00').toISOString();

    // Reservas simultâneas com "qualquer" às 08:00 devem alocar cada profissional
    // do padrão (equipe premium) sem colidir; com todas ocupadas, 08:00 some.
    const equipe = cfg.agenda!.profissionais;
    const duracaoSalao2 = cfg.servicos.find((s) => s.id === 'salao-2')!.duracao_min!;
    const horaDeMinutos = (min: number) =>
      `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
    const reservas = await Promise.all(
      equipe.map((_, i) =>
        criarAgendamentoPublico({
          slug: site.slug,
          servicoIds: ['salao-2'],
          inicioIso: inicio0800,
          nomeCliente: `Cliente ${i + 1}`,
          telefone: `3199999000${i + 1}`,
          profissionalId: i === 1 ? null : 'qualquer',
          agora: agoraManha,
        }),
      ),
    );
    expect(reservas.map((r) => r.agendamento.profissional_id)).toEqual(
      equipe.map((p) => p.id),
    );

    const livresDepois = await listarHorariosLivresPublico({
      slug: site.slug,
      data: dataQuarta,
      servicoIds: ['salao-2'],
      profissionalId: 'qualquer',
      agora: agoraManha,
    });
    expect(livresDepois.map((s) => s.hora)).not.toContain('08:00');
    expect(livresDepois.map((s) => s.hora)).toContain(horaDeMinutos(480 + duracaoSalao2));

    // Tentativa extra às 08:00 deve falhar
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['salao-2'],
        inicioIso: inicio0800,
        nomeCliente: 'Cliente Extra',
        telefone: '31999990009',
        profissionalId: 'qualquer',
        agora: agoraManha,
      }),
    ).rejects.toThrow(/ocupado|disponível/i);
  });

  it('(e) valida fallback de fotos, upload seguro (rejeita SVG disfarçado) e teto de 2 MB', async () => {
    const cfg = clonarDefaultConfig('salao');
    // O padrão premium já vem com fotos; o fallback é testado removendo-as.
    const cfgSemFoto: SiteConfig = {
      ...cfg,
      heroFoto: null,
      galeria: [],
      servicos: cfg.servicos.map((s) => ({ ...s, foto: undefined, fotoAlt: undefined })),
      agenda: cfg.agenda
        ? {
            ...cfg.agenda,
            profissionais: cfg.agenda.profissionais.map((p) => ({
              ...p,
              foto: undefined,
              fotoAlt: undefined,
            })),
          }
        : cfg.agenda,
    };
    const htmlSemFoto = renderToStaticMarkup(
      <SiteRenderer siteId="salao-sem-foto" templateId="salao" config={cfgSemFoto} />,
    );
    expect(htmlSemFoto).toContain('vw-site-hero-fallback-salao');
    expect(htmlSemFoto).toContain('vw-site-srv-fallback');
    expect(htmlSemFoto).toContain('vw-site-team-avatar-salao');
    expect(htmlSemFoto).not.toContain('<img');

    const cfgComFoto: SiteConfig = {
      ...cfg,
      logo: { url: PNG_1X1_DATA_URL, alt: 'Logo Studio' },
      heroFoto: { url: PNG_1X1_DATA_URL, alt: 'Atendimento em salão' },
    };
    expect(SiteConfigSchema.safeParse(cfgComFoto).success).toBe(true);
    const htmlComFoto = renderToStaticMarkup(
      <SiteRenderer siteId="salao-com-foto" templateId="salao" config={cfgComFoto} />,
    );
    expect(htmlComFoto).toContain('alt="Atendimento em salão"');
    expect(htmlComFoto).toContain('alt="Logo Studio"');

    // Rejeita SVG renomeado como JPG
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script /></svg>');
    const svgFalso = new File([svg], 'capa.jpg', { type: 'image/jpeg' });
    await expect(processarArquivoImagemNavegador(svgFalso, 'hero')).rejects.toThrow(/Formato inválido/i);

    // Teto total de 2 MB por site
    const cfgPesado = clonarDefaultConfig('salao');
    const b64 = 'A'.repeat(300_000);
    cfgPesado.galeria = Array.from({ length: 9 }, (_, i) => ({
      id: `g-${i}`,
      url: `data:image/webp;base64,${b64}`,
      alt: `Foto ${i + 1}`,
    }));
    const chk = validarLimiteTotalSiteImagens(cfgPesado, 200_000);
    expect(chk.valido).toBe(false);
    expect(chk.totalDepois).toBeGreaterThan(MAX_TOTAL_SITE_IMAGENS_BYTES);
  });

  it('(f) garante isolamento total entre dois sites de Salão e ocultação imediata se cliente for suspenso', async () => {
    const cliA = await criarCliente({
      nome: 'Salão Ametista',
      site_url: 'https://ametista-teste.com.br',
      whatsapp: '31999991111',
      endereco: 'Rua A, 10',
      valor_mensal: 80,
      status: 'ativo',
    });
    const cliB = await criarCliente({
      nome: 'Salão Jasmin',
      site_url: 'https://jasmin-teste.com.br',
      whatsapp: '31999992222',
      endereco: 'Rua B, 20',
      valor_mensal: 200,
      status: 'ativo',
    });

    const cfgA = clonarDefaultConfig('salao');
    cfgA.nomeNegocio = 'Salão Ametista';
    cfgA.slogan = 'Beleza Única';

    const cfgB = clonarDefaultConfig('salao');
    cfgB.nomeNegocio = 'Salão Jasmin';
    cfgB.corDestaque = '#E11D48';

    const siteA = await criarSite({
      cliente_id: cliA.id,
      slug: 'salao-ametista',
      template_id: 'salao',
      template_version: 1,
      config: cfgA,
      publicado: true,
    });
    const siteB = await criarSite({
      cliente_id: cliB.id,
      slug: 'salao-jasmin',
      template_id: 'salao',
      template_version: 1,
      config: cfgB,
      publicado: true,
    });

    await editarSite(siteA.id, {
      config: { ...siteA.config, nomeNegocio: 'Ametista Studio Editado', slogan: 'Novo Slogan' },
    });

    const sites = await listarSites();
    const bAtual = sites.find((s) => s.id === siteB.id)!;
    expect(bAtual.config.nomeNegocio).toBe('Salão Jasmin');
    expect(bAtual.config.slogan).toBe('Beleza · Autoestima · Você');
    expect(bAtual.config.corDestaque).toBe('#E11D48');

    // Suspende cliente A -> oculta site A, mantém B intacto
    await alterarStatus(cliA.id, 'suspenso');
    const pubA = await obterSitePublico(siteA.slug);
    expect(pubA.encontrado).toBe(true);
    expect(pubA.suspenso).toBe(true);
    expect(pubA.config).toBeUndefined();

    const pubB = await obterSitePublico(siteB.slug);
    expect(pubB.encontrado).toBe(true);
    expect(pubB.suspenso).toBe(false);
    expect(pubB.config?.nomeNegocio).toBe('Salão Jasmin');
  });

  it('(g) assegura contraste WCAG >= 4,5:1, neutralização de XSS e bloqueio de URLs perigosas', () => {
    // Contraste do degradê rosa padrão (#FF6FA5 .. #E0457B) com texto #0E0709
    expect(razaoContrasteWcag('#FF6FA5', '#0E0709')).toBeGreaterThanOrEqual(4.5);
    expect(razaoContrasteWcag('#E0457B', '#0E0709')).toBeGreaterThanOrEqual(4.5);
    expect(razaoContrasteWcag('#FF6FA5', corTextoContraste('#FF6FA5'))).toBeGreaterThanOrEqual(4.5);

    // Cor de destaque clara ajustada para contraste mínimo 4,5:1 no tema claro sobre #FFFFFF
    const ajustadaClara = garantirContrasteDestaqueSuperficie('#FF6FA5', 'claro');
    expect(razaoContrasteWcag(ajustadaClara, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);

    // XSS neutralizado
    const xss = '<script>alert(1)</script><img src=x onerror=alert(2)>';
    const htmlXss = renderToStaticMarkup(
      <SiteRenderer
        siteId="salao-xss"
        templateId="salao"
        config={{
          ...clonarDefaultConfig('salao'),
          nomeNegocio: xss,
          slogan: xss,
        }}
      />,
    );
    expect(htmlXss).not.toContain('<script>');
    expect(htmlXss).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

    // URL javascript: barrada no schema
    expect(
      SiteConfigSchema.safeParse({
        ...clonarDefaultConfig('salao'),
        instagram: 'javascript:alert(1)',
      }).success,
    ).toBe(false);
  });

  it('(h) aplica anti-spam (honeypot + limite 3 reservas) e renderiza fluxo mobile de 5 etapas com "Qualquer profissional"', async () => {
    const cli = await criarCliente({
      nome: 'Studio AntiSpam',
      site_url: 'https://antispam-teste.com.br',
      whatsapp: '31977771111',
      endereco: 'Rua Central, 55',
      valor_mensal: 120,
      status: 'ativo',
    });

    const cfg = clonarDefaultConfig('salao');
    cfg.agenda = {
      ...cfg.agenda!,
      ativa: true,
      antecedencia_min: 0,
      limite_dias: 30,
    };

    const site = await criarSite({
      cliente_id: cli.id,
      slug: 'salao-antispam',
      template_id: 'salao',
      template_version: 1,
      config: cfg,
      publicado: true,
    });

    // Stepper mobile de 5 passos + honeypot + opção "Qualquer profissional"
    const htmlFluxo = renderToStaticMarkup(
      <SiteAgendamentoFluxo
        siteId={site.id}
        siteSlug={site.slug}
        config={cfg}
        modelo="salao"
      />,
    );
    expect(htmlFluxo).toContain('Passo 1 de 5');
    expect(htmlFluxo).toContain('Etapa 2: Profissional');
    expect(htmlFluxo).toContain('Qualquer profissional (primeiro disponível)');
    expect(htmlFluxo).toContain('class="vw-site-hp"');

    const dataQuarta = '2026-12-16';
    const agoraManha = spParaUtcDate(dataQuarta, '07:00');

    // Honeypot preenchido deve ser bloqueado imediatamente
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['salao-2'],
        inicioIso: spParaUtcDate(dataQuarta, '08:00').toISOString(),
        nomeCliente: 'Bot Teste',
        telefone: '31999994444',
        honeypot: 'https://spam.example.com',
        agora: agoraManha,
      }),
    ).rejects.toThrow(/verificação de segurança/i);

    // 3 reservas futuras válidas para o mesmo telefone
    for (const hora of ['08:00', '09:00', '10:00']) {
      await criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['salao-2'],
        inicioIso: spParaUtcDate(dataQuarta, hora).toISOString(),
        nomeCliente: 'Cliente Real',
        telefone: '31999995555',
        agora: agoraManha,
      });
    }

    // 4ª reserva futura deve ser rejeitada
    await expect(
      criarAgendamentoPublico({
        slug: site.slug,
        servicoIds: ['salao-2'],
        inicioIso: spParaUtcDate(dataQuarta, '11:00').toISOString(),
        nomeCliente: 'Cliente Real',
        telefone: '31999995555',
        agora: agoraManha,
      }),
    ).rejects.toThrow(/Limite de 3 agendamentos/i);
  });

  it('(i) integra Salão de Beleza ao catálogo e detecção por ideia preservando a regra de receita (R$ 80 + R$ 200 = R$ 280,00)', () => {
    const registro = TEMPLATES_LISTA.find((t) => t.id === 'salao');
    expect(registro).toBeDefined();
    expect(registro?.nome).toBe('Salão de Beleza');
    expect(registro?.categoria).toBe('Beleza e Cuidados');

    expect(detectarTemplatePorIdeia('Um site para meu salão de beleza e manicure')).toBe('salao');
    expect(detectarTemplatePorIdeia('Studio de sobrancelhas e maquiagem')).toBe('salao');
    expect(detectarTemplatePorIdeia('Barbearia masculina corte e barba')).toBe('barbearia');

    // Regra sagrada de receita intacta
    const clientesExemplo: Cliente[] = [
      {
        id: '1',
        user_id: 'admin-1',
        nome: 'Cliente 1',
        site_url: 'https://c1.com.br',
        whatsapp: '31999991111',
        endereco: 'Rua 1',
        valor_mensal: 80,
        status: 'ativo',
        created_at: '2026-12-01T10:00:00Z',
        updated_at: '2026-12-01T10:00:00Z',
      },
      {
        id: '2',
        user_id: 'admin-1',
        nome: 'Cliente 2',
        site_url: 'https://c2.com.br',
        whatsapp: '31999992222',
        endereco: 'Rua 2',
        valor_mensal: 200,
        status: 'ativo',
        created_at: '2026-12-01T10:00:00Z',
        updated_at: '2026-12-01T10:00:00Z',
      },
      {
        id: '3',
        user_id: 'admin-1',
        nome: 'Cliente 3 Suspenso',
        site_url: 'https://c3.com.br',
        whatsapp: '31999993333',
        endereco: 'Rua 3',
        valor_mensal: 500,
        status: 'suspenso',
        created_at: '2026-12-01T10:00:00Z',
        updated_at: '2026-12-01T10:00:00Z',
      },
    ];
    const soma = receitaMensalAtiva(clientesExemplo);
    expect(soma).toBe(280);
    expect(formatarReais(soma)).toContain('280,00');
  });
});
