import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  categoriasDeServicos,
  filtrarProfissionaisAgendamento,
  filtrarServicosAgendamento,
  normalizarTextoBusca,
} from '../../lib/agenda';
import { SiteAgendamentoFluxo } from '../sections';
import { clonarDefaultConfig } from '../templates';
import type { ProfissionalPublico, SiteConfig, SiteServicoItem } from '../types';

function servico(parcial: Partial<SiteServicoItem> & { id: string; nome: string }): SiteServicoItem {
  return { descricao: '', preco: 50, duracao_min: 30, ...parcial };
}

const SERVICOS: SiteServicoItem[] = [
  servico({ id: 's1', nome: 'Corte Social', categoria: 'Cortes', descricao: 'Tesoura e acabamento' }),
  servico({ id: 's2', nome: 'Corte + Barba', categoria: 'Combos', descricao: 'Combo completo' }),
  servico({ id: 's3', nome: 'Pigmentação + Corte', categoria: 'Extras', descricao: 'Cor e disfarce' }),
  servico({ id: 's4', nome: 'Barba Terapia', categoria: 'Barba', descricao: 'Toalha quente' }),
  servico({ id: 's5', nome: 'Sobrancelha', descricao: 'Design na navalha' }),
];

function configComServicos(servicos: SiteServicoItem[]): SiteConfig {
  const cfg = clonarDefaultConfig('salao');
  cfg.servicos = servicos;
  cfg.agenda = { ...cfg.agenda!, ativa: true };
  return cfg;
}

function profissionais(quantidade: number, servicosIds: string[]): ProfissionalPublico[] {
  return Array.from({ length: quantidade }, (_, idx) => ({
    codigo: `prof-${idx + 1}`,
    nome: `Profissional ${idx + 1}`,
    especialidade: idx === 0 ? 'Coloração' : '',
    ordem: idx,
    servicos_ids: servicosIds,
  }));
}

describe('Busca e categorias do fluxo de agendamento (funções puras)', () => {
  it('normaliza acento, caixa e espaços', () => {
    expect(normalizarTextoBusca('  Pigmentação   Ágil ')).toBe('pigmentacao agil');
    expect(normalizarTextoBusca(null)).toBe('');
    expect(normalizarTextoBusca(undefined)).toBe('');
  });

  it('lista categorias distintas na ordem, com Outros só quando há categoria real', () => {
    expect(categoriasDeServicos(SERVICOS)).toEqual([
      'Cortes',
      'Combos',
      'Extras',
      'Barba',
      'Outros',
    ]);
    expect(categoriasDeServicos([servico({ id: 'a', nome: 'A' })])).toEqual([]);
    expect(
      categoriasDeServicos([
        servico({ id: 'a', nome: 'A', categoria: 'Cortes' }),
        servico({ id: 'b', nome: 'B', categoria: 'cortes' }),
      ]),
    ).toEqual(['Cortes']);
  });

  it('busca por nome sem acento, por descrição e por categoria', () => {
    expect(filtrarServicosAgendamento(SERVICOS, { busca: 'pigmentacao' }).map((s) => s.id)).toEqual(['s3']);
    expect(filtrarServicosAgendamento(SERVICOS, { busca: 'toalha' }).map((s) => s.id)).toEqual(['s4']);
    expect(filtrarServicosAgendamento(SERVICOS, { busca: 'combos' }).map((s) => s.id)).toEqual(['s2']);
  });

  it('busca com vários termos exige todos os termos', () => {
    expect(filtrarServicosAgendamento(SERVICOS, { busca: 'corte barba' }).map((s) => s.id)).toEqual(['s2']);
    expect(filtrarServicosAgendamento(SERVICOS, { busca: 'corte inexistente' })).toEqual([]);
  });

  it('combina categoria com busca; Outros pega quem não tem categoria', () => {
    expect(
      filtrarServicosAgendamento(SERVICOS, { categoria: 'Cortes', busca: 'social' }).map((s) => s.id),
    ).toEqual(['s1']);
    expect(
      filtrarServicosAgendamento(SERVICOS, { categoria: 'Cortes', busca: 'barba' }),
    ).toEqual([]);
    expect(filtrarServicosAgendamento(SERVICOS, { categoria: 'Outros' }).map((s) => s.id)).toEqual(['s5']);
    expect(filtrarServicosAgendamento(SERVICOS, { categoria: null })).toHaveLength(SERVICOS.length);
    expect(filtrarServicosAgendamento(SERVICOS, {})).toHaveLength(SERVICOS.length);
  });

  it('filtra profissionais por nome e especialidade sem acento', () => {
    const equipe = profissionais(3, ['s1']);
    expect(filtrarProfissionaisAgendamento(equipe, 'coloracao').map((p) => p.codigo)).toEqual(['prof-1']);
    expect(filtrarProfissionaisAgendamento(equipe, 'profissional 2').map((p) => p.codigo)).toEqual(['prof-2']);
    expect(filtrarProfissionaisAgendamento(equipe, '')).toHaveLength(3);
  });
});

describe('Busca e categorias do fluxo de agendamento (renderização)', () => {
  it('mostra busca, chips, extras e contador com mais de 6 serviços categorizados', () => {
    const muitos = [
      ...SERVICOS,
      servico({ id: 's6', nome: 'Luzes + Corte', categoria: 'Extras' }),
      servico({ id: 's7', nome: 'Nevou + Corte', categoria: 'Extras' }),
      servico({ id: 's8', nome: 'Degradê', categoria: 'Cortes' }),
    ];
    const html = renderToStaticMarkup(
      <SiteAgendamentoFluxo siteId="site-teste" config={configComServicos(muitos)} modoPreview />,
    );
    expect(html).toContain('placeholder="Buscar serviço..."');
    expect(html).toContain('Filtrar serviços por categoria');
    expect(html).toContain('>Todos</button>');
    expect(html).toContain('>Cortes</button>');
    expect(html).toContain('>Outros</button>');
    expect(html).toContain('Adicione extras ao mesmo horário');
    expect(html).toContain('1 serviço selecionado');
    // Resumo completo antes de confirmar
    expect(html).toContain('Seu Agendamento');
    expect(html).toContain('Duração total');
    expect(html).toContain('Valor total');
  });

  it('não mostra busca com poucos serviços, mas mantém chips se houver categorias', () => {
    const html = renderToStaticMarkup(
      <SiteAgendamentoFluxo siteId="site-teste" config={configComServicos(SERVICOS)} modoPreview />,
    );
    expect(html).not.toContain('placeholder="Buscar serviço..."');
    expect(html).toContain('Filtrar serviços por categoria');
    expect(html).toContain('Adicione extras ao mesmo horário');
  });

  it('não mostra chips quando nenhum serviço tem categoria', () => {
    const semCategoria = [
      servico({ id: 'a', nome: 'Banho' }),
      servico({ id: 'b', nome: 'Tosa' }),
    ];
    const html = renderToStaticMarkup(
      <SiteAgendamentoFluxo siteId="site-teste" config={configComServicos(semCategoria)} modoPreview />,
    );
    expect(html).not.toContain('Filtrar serviços por categoria');
    expect(html).toContain('Banho');
    expect(html).toContain('Tosa');
  });

  it('mostra busca de profissional só com mais de 4 na equipe compatível', () => {
    const ids = SERVICOS.map((s) => s.id);
    const htmlGrande = renderToStaticMarkup(
      <SiteAgendamentoFluxo
        siteId="site-teste"
        config={configComServicos(SERVICOS)}
        profissionais={profissionais(5, ids)}
        modoPreview
      />,
    );
    expect(htmlGrande).toContain('placeholder="Buscar profissional..."');
    expect(htmlGrande).toContain('Qualquer profissional (primeiro disponível)');

    const htmlPequena = renderToStaticMarkup(
      <SiteAgendamentoFluxo
        siteId="site-teste"
        config={configComServicos(SERVICOS)}
        profissionais={profissionais(4, ids)}
        modoPreview
      />,
    );
    expect(htmlPequena).not.toContain('placeholder="Buscar profissional..."');
  });
});
