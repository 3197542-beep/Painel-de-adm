import { MAPA_VIEWBOX, projetarBrasil } from '../data/brasilGeo';
import {
  JEQUERI_SEDE_COORD,
  UF_BY_SIGLA,
  buscarMunicipioLocal,
  buscarMunicipioPorTermo,
  normalizarTextoGeo,
  normalizarUf,
  obterCapitaisCarregadas,
  obterMunicipiosCarregados,
  resolverLocalizacaoCliente,
  type LocalizacaoResolvida,
} from '../data/municipiosBr';
import type { Cliente } from '../types/cliente';
import { novosNoMes } from './metricas';

export type StatusVisualMapa = 'ativo' | 'novo' | 'suspenso';

export type FiltroStatusMapa = 'todos' | 'ativo' | 'suspenso' | 'novo';

export type PeriodoCadastroFiltro = 'todos' | '7d' | '30d' | '90d' | 'mais_90d';

export type ZoomNivel = 1 | 2 | 3 | 4;

export const ZOOM_LABELS: Record<ZoomNivel, string> = {
  1: 'Brasil',
  2: 'Estados',
  3: 'Cidades',
  4: 'Individual',
};

export const DIAS_NOVO_CLIENTE = 30;
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const SEDE_STORAGE_KEY = 'visaoweb:mapa:sede';

export interface SedeEmpresa {
  nomeEmpresa: string;
  cidade: string;
  uf: string;
  lat: number;
  lon: number;
}

export const SEDE_PADRAO: SedeEmpresa = {
  nomeEmpresa: 'Minha Empresa',
  cidade: JEQUERI_SEDE_COORD.cidade,
  uf: JEQUERI_SEDE_COORD.uf,
  lat: JEQUERI_SEDE_COORD.lat,
  lon: JEQUERI_SEDE_COORD.lon,
};

export function carregarSedeEmpresaLocal(): SedeEmpresa {
  try {
    const bruto = localStorage.getItem(SEDE_STORAGE_KEY);
    if (!bruto) return SEDE_PADRAO;
    const parsed = JSON.parse(bruto) as Partial<SedeEmpresa>;
    const uf = normalizarUf(parsed.uf);
    const cidade = (parsed.cidade || '').trim();
    const municipio = buscarMunicipioLocal(cidade, uf);
    if (municipio) {
      return {
        nomeEmpresa: (parsed.nomeEmpresa || SEDE_PADRAO.nomeEmpresa).trim() || SEDE_PADRAO.nomeEmpresa,
        cidade: municipio.cidade,
        uf: municipio.uf,
        lat: municipio.lat,
        lon: municipio.lon,
      };
    }
    if (uf && UF_BY_SIGLA.has(uf)) {
      const info = UF_BY_SIGLA.get(uf)!;
      return {
        nomeEmpresa: (parsed.nomeEmpresa || SEDE_PADRAO.nomeEmpresa).trim() || SEDE_PADRAO.nomeEmpresa,
        cidade: cidade || info.capital,
        uf,
        lat: info.lat,
        lon: info.lon,
      };
    }
    return SEDE_PADRAO;
  } catch {
    return SEDE_PADRAO;
  }
}

export function salvarSedeEmpresaLocal(
  cidade: string,
  uf: string,
  nomeEmpresa = SEDE_PADRAO.nomeEmpresa,
): SedeEmpresa {
  const ufLimpa = normalizarUf(uf) || SEDE_PADRAO.uf;
  const municipio = buscarMunicipioLocal(cidade, ufLimpa);
  const ufInfo = UF_BY_SIGLA.get(ufLimpa) ?? UF_BY_SIGLA.get(SEDE_PADRAO.uf)!;

  const novaSede: SedeEmpresa = {
    nomeEmpresa: nomeEmpresa.trim().slice(0, 80) || SEDE_PADRAO.nomeEmpresa,
    cidade: municipio?.cidade || cidade.trim() || ufInfo.capital,
    uf: municipio?.uf || ufInfo.uf,
    lat: municipio?.lat ?? ufInfo.lat,
    lon: municipio?.lon ?? ufInfo.lon,
  };

  try {
    localStorage.setItem(SEDE_STORAGE_KEY, JSON.stringify(novaSede));
  } catch {
    // Ignora erro de storage
  }
  return novaSede;
}

export function ehNovoCliente30Dias(
  createdAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!createdAt) return false;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return false;
  const diff = now.getTime() - d.getTime();
  return diff >= -MS_POR_DIA && diff <= DIAS_NOVO_CLIENTE * MS_POR_DIA;
}

export function obterStatusVisualCliente(
  cliente: Pick<Cliente, 'status' | 'created_at'>,
  now: Date = new Date(),
): StatusVisualMapa {
  if (cliente.status === 'suspenso') {
    return 'suspenso';
  }
  if (ehNovoCliente30Dias(cliente.created_at, now)) {
    return 'novo';
  }
  return 'ativo';
}

export interface ClienteLocalizado {
  cliente: Cliente;
  statusVisual: StatusVisualMapa;
  localizacao: LocalizacaoResolvida | null;
  x: number | null;
  y: number | null;
}

export function localizarClientes(
  clientes: Cliente[],
  now: Date = new Date(),
): ClienteLocalizado[] {
  return clientes.map((cliente) => {
    const statusVisual = obterStatusVisualCliente(cliente, now);
    const localizacao = resolverLocalizacaoCliente(cliente);
    if (!localizacao) {
      return {
        cliente,
        statusVisual,
        localizacao: null,
        x: null,
        y: null,
      };
    }
    const { x, y } = projetarBrasil(localizacao.lat, localizacao.lon);
    return {
      cliente,
      statusVisual,
      localizacao,
      x,
      y,
    };
  });
}

export interface FiltrosMapaClientes {
  busca: string;
  status: FiltroStatusMapa;
  uf: string; // 'TODAS' ou sigla UF
  cidade?: string; // 'TODAS' ou nome cidade
  periodoCadastro?: PeriodoCadastroFiltro;
}

function passaPeriodoCadastro(
  createdAt: string | null | undefined,
  periodo: PeriodoCadastroFiltro,
  now: Date,
): boolean {
  if (periodo === 'todos') return true;
  if (!createdAt) return false;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return false;
  const dias = (now.getTime() - d.getTime()) / MS_POR_DIA;
  if (periodo === '7d') return dias <= 7;
  if (periodo === '30d') return dias <= 30;
  if (periodo === '90d') return dias <= 90;
  if (periodo === 'mais_90d') return dias > 90;
  return true;
}

export function filtrarClientesMapa(
  clientes: Cliente[],
  filtros: FiltrosMapaClientes,
  now: Date = new Date(),
): Cliente[] {
  const termo = normalizarTextoGeo(filtros.busca);
  const ufFiltro = filtros.uf === 'TODAS' ? '' : normalizarUf(filtros.uf);
  const cidadeFiltro =
    !filtros.cidade || filtros.cidade === 'TODAS'
      ? ''
      : normalizarTextoGeo(filtros.cidade);
  const periodo = filtros.periodoCadastro ?? 'todos';

  return clientes.filter((c) => {
    const statusVisual = obterStatusVisualCliente(c, now);

    if (filtros.status === 'ativo' && c.status !== 'ativo') return false;
    if (filtros.status === 'suspenso' && c.status !== 'suspenso') return false;
    if (filtros.status === 'novo' && statusVisual !== 'novo') return false;

    if (!passaPeriodoCadastro(c.created_at, periodo, now)) return false;

    const loc = resolverLocalizacaoCliente(c);
    if (ufFiltro) {
      const ufCliente = normalizarUf(c.uf) || loc?.uf || '';
      if (ufCliente !== ufFiltro) return false;
    }

    if (cidadeFiltro) {
      const cidCliente = normalizarTextoGeo(c.cidade || loc?.cidade || '');
      if (cidCliente !== cidadeFiltro) return false;
    }

    if (!termo) return true;

    const campos = [
      c.nome,
      c.cidade || '',
      c.uf || '',
      loc?.cidade || '',
      loc?.uf || '',
      c.site_url,
      c.whatsapp,
      c.endereco || '',
    ];

    return campos.some((campo) => normalizarTextoGeo(campo).includes(termo));
  });
}

export interface MetricasMapa {
  totalClientes: number;
  ativos: number;
  suspensos: number;
  novosNoMes: number;
  novosMesAnterior: number;
  crescimentoMesPercentual: number | null;
  novos30Dias: number;
  receitaMensal: number;
  cidadesUnicas: number;
  estadosUnicos: number;
  clientesComLocalizacao: number;
  clientesSemLocalizacao: number;
  totalConexoes: number;
}

export function calcularMetricasMapa(
  clientes: Cliente[],
  now: Date = new Date(),
): MetricasMapa {
  let ativos = 0;
  let suspensos = 0;
  let novos30Dias = 0;
  let novosMesAnterior = 0;
  let receitaMensal = 0;
  let clientesComLocalizacao = 0;
  let clientesSemLocalizacao = 0;

  const anoAtual = now.getFullYear();
  const mesAtual = now.getMonth();
  const refAnterior = new Date(anoAtual, mesAtual - 1, 1);
  const anoAnt = refAnterior.getFullYear();
  const mesAnt = refAnterior.getMonth();

  const cidades = new Set<string>();
  const estados = new Set<string>();

  for (const c of clientes) {
    if (c.status === 'suspenso') {
      suspensos++;
    } else {
      ativos++;
      const val = Number(c.valor_mensal);
      if (Number.isFinite(val) && val >= 0) {
        receitaMensal += val;
      }
      if (ehNovoCliente30Dias(c.created_at, now)) {
        novos30Dias++;
      }
    }

    const d = new Date(c.created_at);
    if (!Number.isNaN(d.getTime()) && d.getFullYear() === anoAnt && d.getMonth() === mesAnt) {
      novosMesAnterior++;
    }

    const loc = resolverLocalizacaoCliente(c);
    if (loc) {
      clientesComLocalizacao++;
      cidades.add(`${normalizarTextoGeo(loc.cidade)}-${loc.uf}`);
      estados.add(loc.uf);
    } else {
      clientesSemLocalizacao++;
    }
  }

  const novosMesAtual = novosNoMes(clientes, now);
  const crescimentoMesPercentual =
    novosMesAnterior > 0
      ? Math.round(((novosMesAtual - novosMesAnterior) / novosMesAnterior) * 100)
      : novosMesAtual > 0
        ? 100
        : null;

  return {
    totalClientes: clientes.length,
    ativos,
    suspensos,
    novosNoMes: novosMesAtual,
    novosMesAnterior,
    crescimentoMesPercentual,
    novos30Dias,
    receitaMensal,
    cidadesUnicas: cidades.size,
    estadosUnicos: estados.size,
    clientesComLocalizacao,
    clientesSemLocalizacao,
    totalConexoes: clientesComLocalizacao,
  };
}

export interface ClusterMapa {
  id: string;
  x: number;
  y: number;
  tipo: 'cliente' | 'cluster';
  clientes: ClienteLocalizado[];
  contagem: number;
  cidade: string;
  uf: string;
  statusPredominante: StatusVisualMapa;
  contagemPorStatus: {
    ativo: number;
    novo: number;
    suspenso: number;
  };
}

function calcularStatusPredominante(contagem: {
  ativo: number;
  novo: number;
  suspenso: number;
}): StatusVisualMapa {
  if (contagem.novo > 0 && contagem.ativo + contagem.novo >= contagem.suspenso) {
    return 'novo';
  }
  if (contagem.ativo > 0) {
    return 'ativo';
  }
  return 'suspenso';
}

function raioAgrupamentoPorZoom(nivelZoom: ZoomNivel, totalPontos: number): number {
  if (nivelZoom === 4) return 0;

  if (totalPontos <= 30) {
    switch (nivelZoom) {
      case 1:
        return 0.8;
      case 2:
        return 0.4;
      case 3:
      default:
        return 0.2;
    }
  }

  switch (nivelZoom) {
    case 1:
      return 10;
    case 2:
      return 5;
    case 3:
    default:
      return 1.5;
  }
}

export function agruparPontosMapa(
  pontosLocalizados: ClienteLocalizado[],
  nivelZoom: ZoomNivel,
): ClusterMapa[] {
  const validos = pontosLocalizados.filter(
    (p): p is ClienteLocalizado & { x: number; y: number; localizacao: LocalizacaoResolvida } =>
      p.x !== null && p.y !== null && p.localizacao !== null,
  );

  if (validos.length === 0) return [];

  if (nivelZoom === 4) {
    const porCoord = new Map<string, typeof validos>();
    for (const p of validos) {
      const chave = `${p.x.toFixed(1)}|${p.y.toFixed(1)}`;
      const grupo = porCoord.get(chave) ?? [];
      grupo.push(p);
      porCoord.set(chave, grupo);
    }

    const resultado: ClusterMapa[] = [];
    for (const grupo of porCoord.values()) {
      const total = grupo.length;
      grupo.forEach((item, idx) => {
        let px = item.x;
        let py = item.y;
        if (total > 1) {
          const ang = (idx / total) * Math.PI * 2;
          const raio = Math.min(18, 6 + Math.floor(idx / 8) * 5);
          px = Math.round((item.x + Math.cos(ang) * raio) * 10) / 10;
          py = Math.round((item.y + Math.sin(ang) * raio) * 10) / 10;
        }
        resultado.push({
          id: `cliente-${item.cliente.id}`,
          x: px,
          y: py,
          tipo: 'cliente',
          clientes: [item],
          contagem: 1,
          cidade: item.localizacao.cidade,
          uf: item.localizacao.uf,
          statusPredominante: item.statusVisual,
          contagemPorStatus: {
            ativo: item.statusVisual === 'ativo' ? 1 : 0,
            novo: item.statusVisual === 'novo' ? 1 : 0,
            suspenso: item.statusVisual === 'suspenso' ? 1 : 0,
          },
        });
      });
    }
    return resultado;
  }

  const raio = raioAgrupamentoPorZoom(nivelZoom, validos.length);
  const raioSq = raio * raio;
  const clustersInternos: Array<{
    sumX: number;
    sumY: number;
    cx: number;
    cy: number;
    items: typeof validos;
  }> = [];

  for (const item of validos) {
    let alvo: (typeof clustersInternos)[number] | null = null;
    let melhorDist = Infinity;

    for (const cl of clustersInternos) {
      const dx = item.x - cl.cx;
      const dy = item.y - cl.cy;
      const distSq = dx * dx + dy * dy;
      if (distSq <= raioSq && distSq < melhorDist) {
        melhorDist = distSq;
        alvo = cl;
      }
    }

    if (alvo) {
      alvo.items.push(item);
      alvo.sumX += item.x;
      alvo.sumY += item.y;
      alvo.cx = alvo.sumX / alvo.items.length;
      alvo.cy = alvo.sumY / alvo.items.length;
    } else {
      clustersInternos.push({
        sumX: item.x,
        sumY: item.y,
        cx: item.x,
        cy: item.y,
        items: [item],
      });
    }
  }

  return clustersInternos.map((cl, idx) => {
    const contagemPorStatus = { ativo: 0, novo: 0, suspenso: 0 };
    for (const it of cl.items) {
      contagemPorStatus[it.statusVisual]++;
    }

    const primeiro = cl.items[0];
    const ehUnico = cl.items.length === 1;
    const mesmoEstado = cl.items.every((it) => it.localizacao.uf === primeiro.localizacao.uf);
    const mesmaCidade =
      mesmoEstado &&
      cl.items.every(
        (it) =>
          normalizarTextoGeo(it.localizacao.cidade) ===
          normalizarTextoGeo(primeiro.localizacao.cidade),
      );

    return {
      id: ehUnico ? `cliente-${primeiro.cliente.id}` : `cluster-${nivelZoom}-${idx}-${primeiro.localizacao.uf}`,
      x: Math.round(cl.cx * 10) / 10,
      y: Math.round(cl.cy * 10) / 10,
      tipo: ehUnico ? 'cliente' : 'cluster',
      clientes: cl.items,
      contagem: cl.items.length,
      cidade: mesmaCidade ? primeiro.localizacao.cidade : `${cl.items.length} pontos`,
      uf: mesmoEstado ? primeiro.localizacao.uf : 'BR',
      statusPredominante: calcularStatusPredominante(contagemPorStatus),
      contagemPorStatus,
    };
  });
}

export interface ViewportSvg {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Filtra apenas os clusters/pontos visíveis dentro do viewport atual (+ margem),
 * mantendo fluidez mesmo com 1.000 clientes cadastrados.
 */
export function filtrarClustersNoViewport(
  clusters: ClusterMapa[],
  viewport: ViewportSvg,
  margem = 45,
): ClusterMapa[] {
  const minX = viewport.x - margem;
  const maxX = viewport.x + viewport.width + margem;
  const minY = viewport.y - margem;
  const maxY = viewport.y + viewport.height + margem;

  return clusters.filter(
    (c) => c.x >= minX && c.x <= maxX && c.y >= minY && c.y <= maxY,
  );
}

export interface RotaEmpresaCliente {
  id: string;
  clusterId: string;
  origem: { x: number; y: number };
  destino: { x: number; y: number };
  pathD: string;
  statusPredominante: StatusVisualMapa;
  contagem: number;
  clientes: ClienteLocalizado[];
}

export function gerarCurvaRota(
  origem: { x: number; y: number },
  destino: { x: number; y: number },
): string {
  const dx = destino.x - origem.x;
  const dy = destino.y - origem.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 2) {
    return `M ${origem.x} ${origem.y} L ${destino.x} ${destino.y}`;
  }

  const midX = (origem.x + destino.x) / 2;
  const midY = (origem.y + destino.y) / 2;

  const nx = -dy / dist;
  const ny = dx / dist;
  const sinalArco = ny <= 0 ? 1 : -1;
  const curvatura = Math.min(85, Math.max(12, dist * 0.22)) * sinalArco;

  const ctrlX = Math.round((midX + nx * curvatura) * 10) / 10;
  const ctrlY = Math.round((midY + ny * curvatura) * 10) / 10;

  return `M ${origem.x} ${origem.y} Q ${ctrlX} ${ctrlY} ${destino.x} ${destino.y}`;
}

export function construirRotasDaSede(
  sede: { x: number; y: number },
  clusters: ClusterMapa[],
): RotaEmpresaCliente[] {
  return clusters.map((cluster) => ({
    id: `rota-${cluster.id}`,
    clusterId: cluster.id,
    origem: { x: sede.x, y: sede.y },
    destino: { x: cluster.x, y: cluster.y },
    pathD: gerarCurvaRota(sede, { x: cluster.x, y: cluster.y }),
    statusPredominante: cluster.statusPredominante,
    contagem: cluster.contagem,
    clientes: cluster.clientes,
  }));
}

export function calcularEstiloLinha(totalLinhas: number): {
  strokeWidth: number;
  opacity: number;
} {
  if (totalLinhas <= 15) return { strokeWidth: 1.8, opacity: 0.72 };
  if (totalLinhas <= 60) return { strokeWidth: 1.3, opacity: 0.5 };
  if (totalLinhas <= 250) return { strokeWidth: 0.9, opacity: 0.32 };
  if (totalLinhas <= 600) return { strokeWidth: 0.7, opacity: 0.22 };
  return { strokeWidth: 0.55, opacity: 0.15 };
}

export interface RotuloCidadeMapa {
  chave: string;
  nome: string;
  uf: string;
  x: number;
  y: number;
  categoria: 'sede' | 'cliente' | 'capital' | 'municipio';
}

/**
 * Seleciona rótulos de cidade respeitando:
 * - Níveis afastados (1 e 2): apenas capitais e cidades que têm clientes (+ sede).
 * - Níveis próximos (3 e 4): municípios visíveis dentro da tela (além de clientes/sede).
 * - Regra anti-sobreposição: nunca coloca dois textos cujas caixas colidem no espaço atual.
 */
export function selecionarRotulosCidadesVisiveis(params: {
  nivelZoom: ZoomNivel;
  viewport: ViewportSvg;
  cidadesComClientes: ReadonlyArray<{ cidade: string; uf: string; x: number; y: number }>;
  sede: { cidade: string; uf: string; x: number; y: number };
}): RotuloCidadeMapa[] {
  const { nivelZoom, viewport, cidadesComClientes, sede } = params;
  const escalaZoom = MAPA_VIEWBOX.width / Math.max(120, viewport.width);

  const candidatos = new Map<string, RotuloCidadeMapa & { prioridade: number }>();

  // 1) Sede sempre tem prioridade máxima
  candidatos.set(`${normalizarTextoGeo(sede.cidade)}|${sede.uf}`, {
    chave: `sede-${sede.cidade}-${sede.uf}`,
    nome: sede.cidade,
    uf: sede.uf,
    x: sede.x,
    y: sede.y,
    categoria: 'sede',
    prioridade: 100,
  });

  // 2) Cidades com clientes
  for (const c of cidadesComClientes) {
    const key = `${normalizarTextoGeo(c.cidade)}|${c.uf}`;
    if (!candidatos.has(key)) {
      candidatos.set(key, {
        chave: `cli-${key}`,
        nome: c.cidade,
        uf: c.uf,
        x: c.x,
        y: c.y,
        categoria: 'cliente',
        prioridade: 80,
      });
    }
  }

  // 3) Capitais (sempre elegíveis) e demais municípios (apenas zooms 3 e 4 dentro da janela visível)
  const fonteMunicipios =
    nivelZoom <= 2 ? obterCapitaisCarregadas() : obterMunicipiosCarregados();

  const innerW = MAPA_VIEWBOX.width - MAPA_VIEWBOX.padX * 2;
  const innerH = MAPA_VIEWBOX.height - MAPA_VIEWBOX.padY * 2;
  const minLonVis = -74.2 + ((viewport.x - MAPA_VIEWBOX.padX) / innerW) * ( -34.5 - (-74.2) );
  const maxLonVis = -74.2 + ((viewport.x + viewport.width - MAPA_VIEWBOX.padX) / innerW) * ( -34.5 - (-74.2) );
  const maxLatVis = 5.4 - ((viewport.y - MAPA_VIEWBOX.padY) / innerH) * (5.4 - (-33.9));
  const minLatVis = 5.4 - ((viewport.y + viewport.height - MAPA_VIEWBOX.padY) / innerH) * (5.4 - (-33.9));

  for (const m of fonteMunicipios) {
    const ehCapital = Boolean(m.capital);
    if (nivelZoom <= 2 && !ehCapital) continue;
    if (
      m.lat < minLatVis ||
      m.lat > maxLatVis ||
      m.lon < minLonVis ||
      m.lon > maxLonVis
    ) {
      continue;
    }

    const pt = projetarBrasil(m.lat, m.lon);
    const key = `${normalizarTextoGeo(m.cidade)}|${m.uf}`;
    if (!candidatos.has(key)) {
      candidatos.set(key, {
        chave: `mun-${key}`,
        nome: m.cidade,
        uf: m.uf,
        x: pt.x,
        y: pt.y,
        categoria: ehCapital ? 'capital' : 'municipio',
        prioridade: ehCapital ? 50 : 20,
      });
    }
  }

  // Ordena por prioridade decrescente e checa colisão de bounding boxes no espaço SVG ajustado pela escala
  const ordenados = [...candidatos.values()].sort((a, b) => b.prioridade - a.prioridade);
  const colocados: Array<{ minX: number; maxX: number; minY: number; maxY: number }> = [];
  const resultado: RotuloCidadeMapa[] = [];

  const alturaCaixa = 15 / escalaZoom;
  const charLargura = 6.2 / escalaZoom;
  const paddingX = 6 / escalaZoom;
  const paddingY = 4 / escalaZoom;

  for (const item of ordenados) {
    if (
      item.x < viewport.x - 20 ||
      item.x > viewport.x + viewport.width + 20 ||
      item.y < viewport.y - 20 ||
      item.y > viewport.y + viewport.height + 20
    ) {
      continue;
    }

    const largura = Math.max(28 / escalaZoom, item.nome.length * charLargura) + paddingX * 2;
    const minX = item.x - largura / 2;
    const maxX = item.x + largura / 2;
    const minY = item.y - alturaCaixa - paddingY;
    const maxY = item.y + paddingY;

    const colide = colocados.some(
      (b) => !(maxX < b.minX || minX > b.maxX || maxY < b.minY || minY > b.maxY),
    );

    if (!colide || item.categoria === 'sede') {
      colocados.push({ minX, maxX, minY, maxY });
      resultado.push({
        chave: item.chave,
        nome: item.nome,
        uf: item.uf,
        x: item.x,
        y: item.y,
        categoria: item.categoria,
      });
    }
  }

  return resultado;
}

export type ResultadoBuscaAchar =
  | { tipo: 'cliente'; cliente: ClienteLocalizado }
  | { tipo: 'cidade'; cidade: string; uf: string; x: number; y: number }
  | null;

export function buscarAlvoAchar(
  termo: string,
  clientesLocalizados: ClienteLocalizado[],
): ResultadoBuscaAchar {
  const norm = normalizarTextoGeo(termo);
  if (!norm) return null;

  // 1) Tenta achar cliente específico por nome, cidade, site ou WhatsApp
  const clienteExato = clientesLocalizados.find(
    (c) => normalizarTextoGeo(c.cliente.nome) === norm,
  );
  if (clienteExato) {
    return { tipo: 'cliente', cliente: clienteExato };
  }

  const clienteMatch = clientesLocalizados.find(
    (c) =>
      normalizarTextoGeo(c.cliente.nome).includes(norm) ||
      normalizarTextoGeo(c.localizacao?.cidade || c.cliente.cidade || '').includes(norm) ||
      normalizarTextoGeo(c.cliente.site_url).includes(norm) ||
      normalizarTextoGeo(c.cliente.whatsapp).includes(norm),
  );
  if (clienteMatch) {
    return { tipo: 'cliente', cliente: clienteMatch };
  }

  // 2) Senão, localiza município brasileiro no arquivo JSON local
  const mun = buscarMunicipioPorTermo(termo);
  if (mun) {
    const pt = projetarBrasil(mun.lat, mun.lon);
    return { tipo: 'cidade', cidade: mun.cidade, uf: mun.uf, x: pt.x, y: pt.y };
  }

  return null;
}
