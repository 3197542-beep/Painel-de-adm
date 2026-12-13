import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ESTADOS_BRASIL_GEO,
  MAPA_VIEWBOX,
  construirPathEstado,
  projetarBrasil,
} from '../../data/brasilGeo';
import {
  LAT_BR_MAX,
  LAT_BR_MIN,
  LNG_BR_MAX,
  LNG_BR_MIN,
  UFS_BRASIL,
  buscarMunicipioLocal,
  buscarMunicipiosPorPrefixo,
  carregarMunicipiosBrasil,
  normalizarTextoGeo,
  obterCapitaisCarregadas,
  obterMunicipiosCarregados,
  resolverLocalizacaoCliente,
} from '../../data/municipiosBr';
import {
  alterarStatus,
  criarCliente,
  editarCliente,
  excluirCliente,
  limparDadosLocais,
  listarClientes,
} from '../../data/clientesRepo';
import type { Cliente } from '../../types/cliente';
import {
  SEDE_PADRAO,
  ZOOM_LABELS,
  agruparPontosMapa,
  buscarAlvoAchar,
  calcularEstiloLinha,
  calcularMetricasMapa,
  carregarSedeEmpresaLocal,
  construirRotasDaSede,
  ehNovoCliente30Dias,
  filtrarClientesMapa,
  filtrarClustersNoViewport,
  localizarClientes,
  obterStatusVisualCliente,
  salvarSedeEmpresaLocal,
  selecionarRotulosCidadesVisiveis,
} from '../mapaClientes';
import { formatarReais, receitaMensalAtiva } from '../metricas';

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

function makeCliente(overrides: Partial<Cliente> = {}): Cliente {
  const nowIso = '2026-12-01T12:00:00.000Z';
  return {
    id: overrides.id ?? 'cli-1',
    user_id: null,
    nome: overrides.nome ?? 'Barbearia Alpha',
    site_url: overrides.site_url ?? 'https://alpha.com.br',
    whatsapp: overrides.whatsapp ?? '(31) 99999-8888',
    endereco: overrides.endereco ?? '',
    cidade: overrides.cidade !== undefined ? overrides.cidade : 'Belo Horizonte',
    uf: overrides.uf !== undefined ? overrides.uf : 'MG',
    latitude: overrides.latitude ?? null,
    longitude: overrides.longitude ?? null,
    valor_mensal: overrides.valor_mensal ?? 200,
    status: overrides.status ?? 'ativo',
    created_at: overrides.created_at ?? nowIso,
    updated_at: overrides.updated_at ?? nowIso,
  };
}

const DATA_REF = new Date('2026-12-10T12:00:00.000Z');

describe('Mapa de Clientes — Sede Jequeri, Rotas, Rótulos, Busca Achar e Regras', () => {
  beforeEach(async () => {
    const storage = criarMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true,
      writable: true,
    });
    await carregarMunicipiosBrasil();
  });

  afterEach(() => {
    limparDadosLocais();
  });

  it('carrega base completa IBGE (> 5.000 municípios), sem duplicados nome+UF, dentro da faixa BR e com Jequeri em -20.4558 / -42.6658', () => {
    const todos = obterMunicipiosCarregados();
    expect(todos.length).toBeGreaterThan(5000);
    expect(todos.length).toBe(5570);

    const chaves = new Set<string>();
    for (const m of todos) {
      expect(m.lat).toBeGreaterThanOrEqual(LAT_BR_MIN);
      expect(m.lat).toBeLessThanOrEqual(LAT_BR_MAX);
      expect(m.lon).toBeGreaterThanOrEqual(LNG_BR_MIN);
      expect(m.lon).toBeLessThanOrEqual(LNG_BR_MAX);

      const chave = `${normalizarTextoGeo(m.cidade)}|${m.uf}`;
      expect(chaves.has(chave)).toBe(false);
      chaves.add(chave);
    }

    // Capitais marcadas (27 UFs)
    expect(obterCapitaisCarregadas()).toHaveLength(27);

    // Coordenadas exatas da sede de Jequeri - MG
    const jequeri = buscarMunicipioLocal('Jequeri', 'MG');
    expect(jequeri).not.toBeNull();
    expect(jequeri!.lat).toBeCloseTo(-20.4558, 4);
    expect(jequeri!.lon).toBeCloseTo(-42.6658, 4);

    // Amostragem de cidades da região e capitais
    const amostragem: Array<[string, string]> = [
      ['Belo Horizonte', 'MG'],
      ['São Paulo', 'SP'],
      ['Ponte Nova', 'MG'],
      ['Urucânia', 'MG'],
      ['Oratórios', 'MG'],
      ['Rio Casca', 'MG'],
      ['Amparo do Serra', 'MG'],
      ['Sericita', 'MG'],
      ['Canaã', 'MG'],
    ];
    for (const [cidade, uf] of amostragem) {
      const encontrado = buscarMunicipioLocal(cidade, uf);
      expect(encontrado, `Município ausente: ${cidade}-${uf}`).not.toBeNull();
      expect(encontrado!.uf).toBe(uf);
    }

    // Busca rápida por prefixo limitada para o seletor de cidades
    const prefixoJeq = buscarMunicipiosPorPrefixo('Jeq', 'MG', 30);
    expect(prefixoJeq.some((m) => m.cidade === 'Jequeri')).toBe(true);
    expect(prefixoJeq.every((m) => normalizarTextoGeo(m.cidade).startsWith('jeq'))).toBe(true);
    expect(buscarMunicipiosPorPrefixo('', 'MG', 30).length).toBeLessThanOrEqual(30);
  });

  it('define Jequeri - MG (-20.4558 / -42.6658) como sede padrão da empresa e permite alterar', () => {
    expect(SEDE_PADRAO.cidade).toBe('Jequeri');
    expect(SEDE_PADRAO.uf).toBe('MG');
    expect(SEDE_PADRAO.lat).toBeCloseTo(-20.4558, 4);
    expect(SEDE_PADRAO.lon).toBeCloseTo(-42.6658, 4);

    expect(carregarSedeEmpresaLocal().cidade).toBe('Jequeri');

    const alterada = salvarSedeEmpresaLocal('Ponte Nova', 'MG', 'Visão Web HQ');
    expect(alterada.cidade).toBe('Ponte Nova');
    expect(alterada.uf).toBe('MG');
    expect(carregarSedeEmpresaLocal().nomeEmpresa).toBe('Visão Web HQ');
  });

  it('cobre todos os 27 estados no mapa vetorial e projeta coordenadas locais sem APIs externas', () => {
    expect(ESTADOS_BRASIL_GEO).toHaveLength(27);
    expect(UFS_BRASIL).toHaveLength(27);

    for (const estado of ESTADOS_BRASIL_GEO) {
      const path = construirPathEstado(estado.poligono);
      expect(path.startsWith('M ')).toBe(true);
      expect(path.endsWith(' Z')).toBe(true);
    }

    for (const uf of UFS_BRASIL) {
      const loc = resolverLocalizacaoCliente({ cidade: uf.capital, uf: uf.uf });
      expect(loc).not.toBeNull();
      expect(loc!.uf).toBe(uf.uf);
      expect(loc!.precisao).toBe('municipio');
    }
  });

  it('gera exatamente 5 linhas saindo SOMENTE de Jequeri para Urucânia, Rio Casca, Oratórios, Belo Horizonte e São Paulo', () => {
    const cincoClientes: Cliente[] = [
      makeCliente({ id: 'c1', nome: 'Cliente Urucânia', cidade: 'Urucânia', uf: 'MG' }),
      makeCliente({ id: 'c2', nome: 'Cliente Rio Casca', cidade: 'Rio Casca', uf: 'MG' }),
      makeCliente({ id: 'c3', nome: 'Cliente Oratórios', cidade: 'Oratórios', uf: 'MG' }),
      makeCliente({ id: 'c4', nome: 'Cliente BH', cidade: 'Belo Horizonte', uf: 'MG' }),
      makeCliente({ id: 'c5', nome: 'Cliente SP', cidade: 'São Paulo', uf: 'SP' }),
    ];

    const sedeXY = projetarBrasil(SEDE_PADRAO.lat, SEDE_PADRAO.lon);
    const localizados = localizarClientes(cincoClientes, DATA_REF);
    const clusters = agruparPontosMapa(localizados, 1);
    const rotas = construirRotasDaSede(sedeXY, clusters);

    expect(clusters).toHaveLength(5);
    expect(rotas).toHaveLength(5);

    const destinos = new Set<string>();
    for (const rota of rotas) {
      // Origem é sempre exatamente Jequeri (nunca outro cliente)
      expect(rota.origem).toEqual(sedeXY);
      expect(rota.pathD.startsWith(`M ${sedeXY.x} ${sedeXY.y} Q `)).toBe(true);
      destinos.add(`${rota.destino.x},${rota.destino.y}`);
    }
    expect(destinos.size).toBe(5);
  });

  it('separa clientes da mesma cidade em leque no nível Individual (zoom 4) e agrupa nos zooms menores', () => {
    expect(Object.keys(ZOOM_LABELS)).toEqual(['1', '2', '3', '4']);

    const mesmaCidade: Cliente[] = [
      makeCliente({ id: 'm1', nome: 'Barbearia A', cidade: 'São Paulo', uf: 'SP' }),
      makeCliente({ id: 'm2', nome: 'Barbearia B', cidade: 'São Paulo', uf: 'SP' }),
      makeCliente({ id: 'm3', nome: 'Barbearia C', cidade: 'São Paulo', uf: 'SP' }),
    ];

    const localizados = localizarClientes(mesmaCidade, DATA_REF);

    const nivelBrasil = agruparPontosMapa(localizados, 1);
    expect(nivelBrasil).toHaveLength(1);
    expect(nivelBrasil[0].tipo).toBe('cluster');
    expect(nivelBrasil[0].contagem).toBe(3);

    const nivelIndividual = agruparPontosMapa(localizados, 4);
    expect(nivelIndividual).toHaveLength(3);
    expect(nivelIndividual.every((p) => p.tipo === 'cliente' && p.contagem === 1)).toBe(true);

    const coords = new Set(nivelIndividual.map((p) => `${p.x},${p.y}`));
    expect(coords.size).toBe(3);
  });

  it('exibe rótulos sem sobreposição: apenas capitais/clientes no zoom distante e municípios no zoom próximo', () => {
    const sedeXY = projetarBrasil(SEDE_PADRAO.lat, SEDE_PADRAO.lon);
    const bhXY = projetarBrasil(-19.9167, -43.9345);

    const rotulosBrasil = selecionarRotulosCidadesVisiveis({
      nivelZoom: 1,
      viewport: { x: 0, y: 0, width: MAPA_VIEWBOX.width, height: MAPA_VIEWBOX.height },
      cidadesComClientes: [{ cidade: 'Belo Horizonte', uf: 'MG', x: bhXY.x, y: bhXY.y }],
      sede: { cidade: 'Jequeri', uf: 'MG', x: sedeXY.x, y: sedeXY.y },
    });

    // No nível Brasil (1), não exibe municípios pequenos sem cliente
    expect(rotulosBrasil.some((r) => r.categoria === 'municipio')).toBe(false);
    expect(rotulosBrasil.some((r) => r.nome === 'Jequeri')).toBe(true);

    // No nível Cidades (3) focado na Zona da Mata MG, inclui municípios próximos sem colisão
    const rotulosCidades = selecionarRotulosCidadesVisiveis({
      nivelZoom: 3,
      viewport: {
        x: sedeXY.x - 90,
        y: sedeXY.y - 85,
        width: 180,
        height: 170,
      },
      cidadesComClientes: [{ cidade: 'Belo Horizonte', uf: 'MG', x: bhXY.x, y: bhXY.y }],
      sede: { cidade: 'Jequeri', uf: 'MG', x: sedeXY.x, y: sedeXY.y },
    });

    expect(rotulosCidades.some((r) => r.categoria === 'municipio')).toBe(true);
    expect(rotulosCidades.length).toBeGreaterThanOrEqual(2);
  });

  it('localiza clientes e cidades via buscarAlvoAchar (botão Achar)', () => {
    const lista = localizarClientes(
      [
        makeCliente({ id: 'a1', nome: 'Barbearia Oratórios', cidade: 'Oratórios', uf: 'MG' }),
      ],
      DATA_REF,
    );

    const achouCliente = buscarAlvoAchar('Barbearia Oratórios', lista);
    expect(achouCliente?.tipo).toBe('cliente');

    const achouCidade = buscarAlvoAchar('Urucânia', lista);
    expect(achouCidade?.tipo).toBe('cidade');
    if (achouCidade?.tipo === 'cidade') {
      expect(achouCidade.cidade).toBe('Urucânia');
      expect(achouCidade.uf).toBe('MG');
    }

    expect(buscarAlvoAchar('CidadeInexistenteXYZ', lista)).toBeNull();
  });

  it('mantém cálculo de receita R$ 80 + R$ 200 = R$ 280,00, atualiza ao suspender e remove ao excluir', async () => {
    const c1 = await criarCliente({
      nome: 'Barbearia 1',
      site_url: 'b1.com.br',
      whatsapp: '31998887766',
      cidade: 'Urucânia',
      uf: 'MG',
      valor_mensal: 80,
      status: 'ativo',
    });

    const c2 = await criarCliente({
      nome: 'Barbearia 2',
      site_url: 'b2.com.br',
      whatsapp: '31997776655',
      cidade: 'Rio Casca',
      uf: 'MG',
      valor_mensal: 200,
      status: 'ativo',
    });

    let atuais = await listarClientes();
    expect(receitaMensalAtiva(atuais)).toBe(280);
    expect(formatarReais(receitaMensalAtiva(atuais))).toBe('R$\u00a0280,00');

    expect(ehNovoCliente30Dias(c1.created_at, new Date())).toBe(true);
    expect(obterStatusVisualCliente(c1, new Date())).toBe('novo');

    // Suspender c1 -> cor muda para suspenso e receita cai para R$ 200,00
    await alterarStatus(c1.id, 'suspenso');
    atuais = await listarClientes();
    expect(obterStatusVisualCliente(atuais.find((x) => x.id === c1.id)!, new Date())).toBe(
      'suspenso',
    );
    expect(calcularMetricasMapa(atuais, new Date()).receitaMensal).toBe(200);

    // Excluir c2 -> ponto e rota somem do mapa
    await excluirCliente(c2.id);
    atuais = await listarClientes();
    const locAposExcluir = localizarClientes(atuais, new Date());
    const clustersAposExcluir = agruparPontosMapa(locAposExcluir, 1);
    const rotasAposExcluir = construirRotasDaSede(
      projetarBrasil(SEDE_PADRAO.lat, SEDE_PADRAO.lon),
      clustersAposExcluir,
    );
    expect(atuais).toHaveLength(1);
    expect(rotasAposExcluir).toHaveLength(1);
  });

  it('permite cliente sem cidade/UF e rejeita coordenadas fora do intervalo do Brasil', async () => {
    const semCidade = await criarCliente({
      nome: 'Cliente Sem Cidade',
      site_url: 'semcidade.com.br',
      whatsapp: '31990001122',
      valor_mensal: 120,
      status: 'ativo',
    });

    expect(semCidade.cidade).toBeNull();
    expect(semCidade.uf).toBeNull();
    expect(semCidade.latitude).toBeNull();
    expect(semCidade.longitude).toBeNull();

    const metricas = calcularMetricasMapa([semCidade], DATA_REF);
    expect(metricas.clientesSemLocalizacao).toBe(1);
    expect(metricas.totalConexoes).toBe(0);

    await expect(
      criarCliente({
        nome: 'Fora do Brasil',
        site_url: 'forabr.com.br',
        whatsapp: '31990001123',
        cidade: 'Lisboa',
        uf: 'MG',
        latitude: 38.7,
        longitude: -9.1,
        valor_mensal: 100,
        status: 'ativo',
      }),
    ).rejects.toThrow();
  });

  it('aplica filtros combináveis (busca, status, UF, cidade e período de cadastro)', () => {
    const lista: Cliente[] = [
      makeCliente({
        id: 'f1',
        nome: 'Barbearia Mineira',
        cidade: 'Jequeri',
        uf: 'MG',
        status: 'ativo',
        created_at: '2026-12-06T10:00:00.000Z', // 4 dias
      }),
      makeCliente({
        id: 'f2',
        nome: 'Restaurante Paulista',
        cidade: 'Campinas',
        uf: 'SP',
        status: 'ativo',
        created_at: '2026-07-01T10:00:00.000Z', // > 90 dias
      }),
      makeCliente({
        id: 'f3',
        nome: 'Clínica Gaúcha',
        cidade: 'Porto Alegre',
        uf: 'RS',
        status: 'suspenso',
        created_at: '2026-11-25T10:00:00.000Z', // 15 dias
      }),
    ];

    expect(
      filtrarClientesMapa(
        lista,
        { busca: '', status: 'todos', uf: 'MG', cidade: 'Jequeri', periodoCadastro: '7d' },
        DATA_REF,
      ).map((c) => c.id),
    ).toEqual(['f1']);

    expect(
      filtrarClientesMapa(
        lista,
        { busca: '', status: 'ativo', uf: 'TODAS', periodoCadastro: 'mais_90d' },
        DATA_REF,
      ).map((c) => c.id),
    ).toEqual(['f2']);

    expect(
      filtrarClientesMapa(
        lista,
        { busca: '', status: 'suspenso', uf: 'RS', periodoCadastro: '30d' },
        DATA_REF,
      ).map((c) => c.id),
    ).toEqual(['f3']);
  });

  it('suporta 1.000 clientes com recorte de viewport e linhas finas', async () => {
    const criado = await criarCliente({
      nome: 'Estúdio Norte',
      site_url: 'estudionorte.com.br',
      whatsapp: '92991112233',
      cidade: 'Manaus',
      uf: 'AM',
      valor_mensal: 180,
      status: 'ativo',
    });

    await editarCliente(criado.id, { cidade: 'Belém', uf: 'PA' });
    const listados = await listarClientes();
    expect(listados[0].cidade).toBe('Belém');
    expect(listados[0].uf).toBe('PA');

    const todos = obterMunicipiosCarregados();
    const milClientes: Cliente[] = Array.from({ length: 1000 }, (_, i) => {
      const m = todos[i % todos.length];
      return makeCliente({
        id: `mil-${i}`,
        nome: `Cliente ${i}`,
        cidade: m.cidade,
        uf: m.uf,
        status: i % 10 === 0 ? 'suspenso' : 'ativo',
      });
    });

    const sedeXY = projetarBrasil(SEDE_PADRAO.lat, SEDE_PADRAO.lon);
    const localizados = localizarClientes(milClientes, DATA_REF);
    const clusters = agruparPontosMapa(localizados, 4);
    const rotas = construirRotasDaSede(sedeXY, clusters);
    const estilo = calcularEstiloLinha(rotas.length);

    expect(rotas).toHaveLength(1000);
    expect(estilo.strokeWidth).toBeLessThanOrEqual(0.7);
    expect(estilo.opacity).toBeLessThanOrEqual(0.2);

    // Recorte de viewport reduz quantidade renderizada quando o usuário dá zoom
    const recorteMg = filtrarClustersNoViewport(clusters, {
      x: sedeXY.x - 40,
      y: sedeXY.y - 40,
      width: 80,
      height: 80,
    });
    expect(recorteMg.length).toBeLessThan(clusters.length);
  });
});
