import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Crown,
  ExternalLink,
  Layers,
  MapPin,
  MessageCircle,
  Mountain,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  TrendingUp,
  Users,
  Wallet,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useClientes } from '../contexts/ClientesContext';
import {
  ESTADOS_BRASIL_GEO,
  MAPA_VIEWBOX,
  calcularBBoxEstado,
  construirPathEstado,
  projetarBrasil,
} from '../data/brasilGeo';
import {
  UFS_BRASIL,
  carregarMunicipiosBrasil,
  municipiosBrasilCarregados,
  normalizarTextoGeo,
} from '../data/municipiosBr';
import {
  ZOOM_LABELS,
  agruparPontosMapa,
  buscarAlvoAchar,
  calcularEstiloLinha,
  calcularMetricasMapa,
  carregarSedeEmpresaLocal,
  construirRotasDaSede,
  filtrarClientesMapa,
  filtrarClustersNoViewport,
  localizarClientes,
  selecionarRotulosCidadesVisiveis,
  type ClusterMapa,
  type FiltroStatusMapa,
  type PeriodoCadastroFiltro,
  type SedeEmpresa,
  type StatusVisualMapa,
  type ViewportSvg,
  type ZoomNivel,
} from '../lib/mapaClientes';
import {
  MAX_BUSCA_LEN,
  formatarDataBR,
  formatarReais,
  linkWhatsApp,
  normalizarDominio,
  urlSeguraParaLink,
} from '../lib/metricas';
import type { Cliente } from '../types/cliente';

interface MapaClientesPageProps {
  onAddCliente: () => void;
  onEditCliente: (cliente: Cliente) => void;
}

const CORES_STATUS: Record<
  StatusVisualMapa,
  { ponto: string; brilho: string; linha: string; texto: string; label: string }
> = {
  ativo: {
    ponto: '#22c55e',
    brilho: '#38bdf8',
    linha: '#38bdf8',
    texto: 'text-emerald-300',
    label: 'Ativo',
  },
  novo: {
    ponto: '#facc15',
    brilho: '#fde047',
    linha: '#facc15',
    texto: 'text-amber-300',
    label: 'Novo (30d)',
  },
  suspenso: {
    ponto: '#ef4444',
    brilho: '#64748b',
    linha: '#64748b',
    texto: 'text-rose-300',
    label: 'Suspenso',
  },
};

const FATOR_POR_NIVEL: Record<ZoomNivel, number> = {
  1: 1,
  2: 2.2,
  3: 5.5,
  4: 11.5,
};

const VIEWPORT_BRASIL_COMPLETO: ViewportSvg = {
  x: 0,
  y: 0,
  width: MAPA_VIEWBOX.width,
  height: MAPA_VIEWBOX.height,
};

function limitarViewport(vp: ViewportSvg): ViewportSvg {
  const minW = MAPA_VIEWBOX.width / 16;
  const maxW = MAPA_VIEWBOX.width;
  const width = Math.max(minW, Math.min(maxW, vp.width));
  const height = (width / MAPA_VIEWBOX.width) * MAPA_VIEWBOX.height;
  const x = Math.max(0, Math.min(MAPA_VIEWBOX.width - width, vp.x));
  const y = Math.max(0, Math.min(MAPA_VIEWBOX.height - height, vp.y));
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    width: Math.round(width * 10) / 10,
    height: Math.round(height * 10) / 10,
  };
}

function viewportCentrado(
  centro: { x: number; y: number },
  fator: number,
): ViewportSvg {
  const w = MAPA_VIEWBOX.width / fator;
  const h = MAPA_VIEWBOX.height / fator;
  return limitarViewport({
    x: centro.x - w / 2,
    y: centro.y - h / 2,
    width: w,
    height: h,
  });
}

function nivelParaViewport(vp: ViewportSvg): ZoomNivel {
  const fator = MAPA_VIEWBOX.width / Math.max(40, vp.width);
  if (fator < 1.6) return 1;
  if (fator < 3.8) return 2;
  if (fator < 8.2) return 3;
  return 4;
}

export function MapaClientesPage({ onAddCliente, onEditCliente }: MapaClientesPageProps) {
  const { clientes, loading } = useClientes();
  const navigate = useNavigate();

  const [busca, setBusca] = useState('');
  const [avisoAchar, setAvisoAchar] = useState<string | null>(null);
  const [statusFiltro, setStatusFiltro] = useState<FiltroStatusMapa>('todos');
  const [ufFiltro, setUfFiltro] = useState<string>('TODAS');
  const [cidadeFiltro, setCidadeFiltro] = useState<string>('TODAS');
  const [periodoFiltro, setPeriodoFiltro] = useState<PeriodoCadastroFiltro>('todos');
  const [mostrarCardsMobile, setMostrarCardsMobile] = useState(true);

  const [viewport, setViewport] = useState<ViewportSvg>(VIEWPORT_BRASIL_COMPLETO);
  const nivelZoom = useMemo(() => nivelParaViewport(viewport), [viewport]);

  const [sede, setSede] = useState<SedeEmpresa>(() => carregarSedeEmpresaLocal());
  const [municipiosProntos, setMunicipiosProntos] = useState(() =>
    municipiosBrasilCarregados(),
  );

  useEffect(() => {
    setSede(carregarSedeEmpresaLocal());
    if (!municipiosBrasilCarregados()) {
      void carregarMunicipiosBrasil().then(() => setMunicipiosProntos(true));
    }
  }, []);

  const [painelSelecionado, setPainelSelecionado] = useState<
    { tipo: 'empresa' } | { tipo: 'cliente'; clienteId: string; rotaId?: string } | null
  >(null);
  const [rotaDestacadaId, setRotaDestacadaId] = useState<string | null>(null);
  const [mostrarSemLocalizacao, setMostrarSemLocalizacao] = useState(false);

  // Referências para arrastar (pan) e pinça (pinch zoom)
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const panAnchorRef = useRef<{
    clientX: number;
    clientY: number;
    vp: ViewportSvg;
  } | null>(null);
  const pinchAnchorRef = useRef<{
    dist: number;
    centerSvgX: number;
    centerSvgY: number;
    vp: ViewportSvg;
  } | null>(null);
  const dragMovedRef = useRef(false);

  const estadosPaths = useMemo(
    () =>
      ESTADOS_BRASIL_GEO.map((estado) => ({
        ...estado,
        d: construirPathEstado(estado.poligono),
        bbox: calcularBBoxEstado(estado.uf),
      })),
    [],
  );

  const agora = useMemo(() => new Date(), [clientes]);

  const metricasGerais = useMemo(
    () => calcularMetricasMapa(clientes, agora),
    [clientes, agora],
  );

  const todosLocalizados = useMemo(
    () => localizarClientes(clientes, agora),
    [clientes, agora, municipiosProntos],
  );

  const cidadesDisponiveis = useMemo(() => {
    const mapa = new Map<string, { cidade: string; uf: string }>();
    for (const item of todosLocalizados) {
      if (!item.localizacao) continue;
      if (ufFiltro !== 'TODAS' && item.localizacao.uf !== ufFiltro) continue;
      const chave = `${normalizarTextoGeo(item.localizacao.cidade)}|${item.localizacao.uf}`;
      if (!mapa.has(chave)) {
        mapa.set(chave, {
          cidade: item.localizacao.cidade,
          uf: item.localizacao.uf,
        });
      }
    }
    return [...mapa.values()].sort((a, b) => a.cidade.localeCompare(b.cidade, 'pt-BR'));
  }, [todosLocalizados, ufFiltro]);

  const clientesFiltrados = useMemo(
    () =>
      filtrarClientesMapa(
        clientes,
        {
          busca,
          status: statusFiltro,
          uf: ufFiltro,
          cidade: cidadeFiltro,
          periodoCadastro: periodoFiltro,
        },
        agora,
      ),
    [clientes, busca, statusFiltro, ufFiltro, cidadeFiltro, periodoFiltro, agora, municipiosProntos],
  );

  const localizados = useMemo(
    () => localizarClientes(clientesFiltrados, agora),
    [clientesFiltrados, agora, municipiosProntos],
  );

  const semLocalizacaoFiltrados = useMemo(
    () => localizados.filter((item) => item.localizacao === null).map((item) => item.cliente),
    [localizados],
  );

  const sedeXY = useMemo(
    () => projetarBrasil(sede.lat, sede.lon),
    [sede.lat, sede.lon],
  );

  const clusters = useMemo(
    () => agruparPontosMapa(localizados, nivelZoom),
    [localizados, nivelZoom],
  );

  // Renderiza apenas clusters/clientes visíveis no viewport atual (preparo para até 1.000 clientes)
  const clustersVisiveis = useMemo(
    () => filtrarClustersNoViewport(clusters, viewport, 55),
    [clusters, viewport],
  );

  const rotasVisiveis = useMemo(
    () => construirRotasDaSede(sedeXY, clustersVisiveis),
    [sedeXY, clustersVisiveis],
  );

  const estiloLinha = useMemo(
    () => calcularEstiloLinha(rotasVisiveis.length),
    [rotasVisiveis.length],
  );

  const escalaMarcador = useMemo(() => {
    const proporcao = viewport.width / MAPA_VIEWBOX.width;
    return Math.max(0.18, Math.min(1, proporcao * 1.1));
  }, [viewport.width]);

  const rotulosCidades = useMemo(() => {
    const cidadesComClientes = localizados
      .filter((item) => item.localizacao !== null && item.x !== null && item.y !== null)
      .map((item) => ({
        cidade: item.localizacao!.cidade,
        uf: item.localizacao!.uf,
        x: item.x!,
        y: item.y!,
      }));

    return selecionarRotulosCidadesVisiveis({
      nivelZoom,
      viewport,
      cidadesComClientes,
      sede: {
        cidade: sede.cidade,
        uf: sede.uf,
        x: sedeXY.x,
        y: sedeXY.y,
      },
    });
  }, [localizados, nivelZoom, viewport, sede.cidade, sede.uf, sedeXY.x, sedeXY.y, municipiosProntos]);

  const rotasRecentes = useMemo(
    () =>
      [...localizados]
        .sort(
          (a, b) =>
            new Date(b.cliente.created_at).getTime() -
            new Date(a.cliente.created_at).getTime(),
        )
        .slice(0, 8),
    [localizados],
  );

  const clienteSelecionado = useMemo(() => {
    if (painelSelecionado?.tipo !== 'cliente') return null;
    return todosLocalizados.find((item) => item.cliente.id === painelSelecionado.clienteId) ?? null;
  }, [painelSelecionado, todosLocalizados]);

  const viewBoxStr = `${viewport.x} ${viewport.y} ${viewport.width} ${viewport.height}`;

  const aplicarNivelZoom = (proximoNivel: ZoomNivel, centro?: { x: number; y: number }) => {
    if (proximoNivel === 1 && !centro && ufFiltro === 'TODAS') {
      setViewport(VIEWPORT_BRASIL_COMPLETO);
      return;
    }
    const alvoCentro = centro ?? {
      x: viewport.x + viewport.width / 2,
      y: viewport.y + viewport.height / 2,
    };
    setViewport(viewportCentrado(alvoCentro, FATOR_POR_NIVEL[proximoNivel]));
  };

  const handleVerTodos = () => {
    setUfFiltro('TODAS');
    setCidadeFiltro('TODAS');
    setRotaDestacadaId(null);
    setAvisoAchar(null);
    setViewport(VIEWPORT_BRASIL_COMPLETO);
  };

  const handleCentralizarSede = () => {
    setAvisoAchar(`Centralizado na sede: ${sede.cidade} - ${sede.uf}.`);
    setViewport(viewportCentrado(sedeXY, FATOR_POR_NIVEL[3]));
  };

  const handleSelecionarUf = (novaUf: string) => {
    setUfFiltro(novaUf);
    setCidadeFiltro('TODAS');
    if (novaUf === 'TODAS') {
      setViewport(VIEWPORT_BRASIL_COMPLETO);
      return;
    }
    const bbox = calcularBBoxEstado(novaUf);
    if (bbox) {
      setViewport(viewportCentrado({ x: bbox.cx, y: bbox.cy }, FATOR_POR_NIVEL[2]));
    }
  };

  const handleSelecionarCliente = (clienteId: string, rotaId?: string) => {
    const encontrado = todosLocalizados.find((item) => item.cliente.id === clienteId);
    if (encontrado && encontrado.x !== null && encontrado.y !== null) {
      setViewport(viewportCentrado({ x: encontrado.x, y: encontrado.y }, FATOR_POR_NIVEL[4]));
    }
    if (rotaId) {
      setRotaDestacadaId(rotaId);
    } else {
      const rotaDoCliente = rotasVisiveis.find((r) =>
        r.clientes.some((c) => c.cliente.id === clienteId),
      );
      setRotaDestacadaId(rotaDoCliente?.id ?? `rota-cliente-${clienteId}`);
    }
    setPainelSelecionado({ tipo: 'cliente', clienteId, rotaId });
  };

  const handleClicarClusterOuPonto = (cluster: ClusterMapa, rotaId?: string) => {
    if (dragMovedRef.current) return;
    if (cluster.contagem === 1 && cluster.clientes[0]) {
      handleSelecionarCliente(cluster.clientes[0].cliente.id, rotaId);
      return;
    }

    const proximoZoom: ZoomNivel =
      nivelZoom === 1 ? 2 : nivelZoom === 2 ? 3 : 4;
    setViewport(viewportCentrado({ x: cluster.x, y: cluster.y }, FATOR_POR_NIVEL[proximoZoom]));
    if (rotaId) {
      setRotaDestacadaId(rotaId);
    }
  };

  const handleClicarEmpresa = () => {
    if (dragMovedRef.current) return;
    setRotaDestacadaId(null);
    setPainelSelecionado({ tipo: 'empresa' });
  };

  const handleAchar = async (e: React.FormEvent) => {
    e.preventDefault();
    const termo = busca.trim();
    if (!termo) {
      setAvisoAchar('Digite o nome de um cliente ou cidade para achar no mapa.');
      return;
    }

    if (!municipiosBrasilCarregados()) {
      await carregarMunicipiosBrasil();
      setMunicipiosProntos(true);
    }

    const alvo =
      buscarAlvoAchar(termo, localizados) ?? buscarAlvoAchar(termo, todosLocalizados);

    if (!alvo) {
      setAvisoAchar(`Nenhum cliente ou município encontrado para "${termo}".`);
      return;
    }

    if (alvo.tipo === 'cliente') {
      const cli = alvo.cliente;
      setAvisoAchar(
        cli.localizacao
          ? `Localizado: ${cli.cliente.nome} (${cli.localizacao.cidade} - ${cli.localizacao.uf})`
          : `Cliente encontrado sem localização no mapa: ${cli.cliente.nome}`,
      );
      if (cli.x !== null && cli.y !== null) {
        setViewport(viewportCentrado({ x: cli.x, y: cli.y }, FATOR_POR_NIVEL[4]));
      }
      setPainelSelecionado({ tipo: 'cliente', clienteId: cli.cliente.id });
      setRotaDestacadaId(`rota-cliente-${cli.cliente.id}`);
      return;
    }

    setAvisoAchar(`Município localizado: ${alvo.cidade} - ${alvo.uf}`);
    setViewport(viewportCentrado({ x: alvo.x, y: alvo.y }, FATOR_POR_NIVEL[3]));
  };

  const handleVerClienteCompleto = (cliente: Cliente) => {
    navigate(`/clientes?busca=${encodeURIComponent(cliente.nome)}`);
  };

  // Zoom por roda do mouse mantendo o ponto sob o cursor
  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const cursorSvgX = viewport.x + relX * viewport.width;
    const cursorSvgY = viewport.y + relY * viewport.height;

    const fatorEscala = e.deltaY < 0 ? 0.8 : 1.25;
    const novoW = viewport.width * fatorEscala;
    const novoH = (novoW / MAPA_VIEWBOX.width) * MAPA_VIEWBOX.height;

    setViewport(
      limitarViewport({
        x: cursorSvgX - relX * novoW,
        y: cursorSvgY - relY * novoH,
        width: novoW,
        height: novoH,
      }),
    );
  };

  // Pan (arrastar) e Pinch (2 dedos) via PointerEvents
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMovedRef.current = false;

    if (pointersRef.current.size === 1) {
      panAnchorRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        vp: viewport,
      };
      pinchAnchorRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = [...pointersRef.current.values()];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const rect = svgRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0 && dist > 5) {
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        pinchAnchorRef.current = {
          dist,
          centerSvgX: viewport.x + ((midX - rect.left) / rect.width) * viewport.width,
          centerSvgY: viewport.y + ((midY - rect.top) / rect.height) * viewport.height,
          vp: viewport,
        };
      }
      panAnchorRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    if (pointersRef.current.size === 2 && pinchAnchorRef.current) {
      const [p1, p2] = [...pointersRef.current.values()];
      const distAtual = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (distAtual <= 5) return;
      dragMovedRef.current = true;

      const escala = pinchAnchorRef.current.dist / distAtual;
      const novaW = pinchAnchorRef.current.vp.width * escala;
      const novaH = (novaW / MAPA_VIEWBOX.width) * MAPA_VIEWBOX.height;
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const relX = (midX - rect.left) / rect.width;
      const relY = (midY - rect.top) / rect.height;

      setViewport(
        limitarViewport({
          x: pinchAnchorRef.current.centerSvgX - relX * novaW,
          y: pinchAnchorRef.current.centerSvgY - relY * novaH,
          width: novaW,
          height: novaH,
        }),
      );
      return;
    }

    if (pointersRef.current.size === 1 && panAnchorRef.current) {
      const dxPx = e.clientX - panAnchorRef.current.clientX;
      const dyPx = e.clientY - panAnchorRef.current.clientY;
      if (Math.hypot(dxPx, dyPx) > 4) {
        dragMovedRef.current = true;
      }
      if (!dragMovedRef.current) return;

      const dxSvg = (dxPx / rect.width) * panAnchorRef.current.vp.width;
      const dySvg = (dyPx / rect.height) * panAnchorRef.current.vp.height;

      setViewport(
        limitarViewport({
          ...panAnchorRef.current.vp,
          x: panAnchorRef.current.vp.x - dxSvg,
          y: panAnchorRef.current.vp.y - dySvg,
        }),
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      panAnchorRef.current = null;
      pinchAnchorRef.current = null;
      setTimeout(() => {
        dragMovedRef.current = false;
      }, 0);
    }
  };

  const crescimentoLabel =
    metricasGerais.crescimentoMesPercentual === null
      ? '0%'
      : `${metricasGerais.crescimentoMesPercentual > 0 ? '+' : ''}${metricasGerais.crescimentoMesPercentual}%`;

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Mapa de Clientes
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Rede no Brasil conectada diretamente a partir da sua empresa ({sede.cidade} - {sede.uf}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/configuracoes"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-400/25 bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-slate-800"
          >
            <Building2 className="h-3.5 w-3.5 text-amber-400" />
            <span>
              Sede: {sede.cidade} - {sede.uf}
            </span>
          </Link>

          <button
            type="button"
            onClick={onAddCliente}
            className="vw-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Adicionar cliente</span>
          </button>
        </div>
      </div>

      {/* Botão para recolher/expandir os cards superiores no celular */}
      <div className="flex items-center justify-between sm:hidden">
        <span className="text-xs font-semibold text-slate-300">Resumo da rede</span>
        <button
          type="button"
          onClick={() => setMostrarCardsMobile((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-sky-300"
        >
          {mostrarCardsMobile ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Ocultar resumo</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Ver resumo</span>
            </>
          )}
        </button>
      </div>

      {/* 5 Cards superiores com dados 100% reais (começam em 0) */}
      <section
        className={`${
          mostrarCardsMobile ? 'grid' : 'hidden sm:grid'
        } grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5`}
      >
        <div className="vw-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Clientes ativos</span>
            <Users className="h-4 w-4 text-sky-400" />
          </div>
          <p className="font-mono-tabular mt-1.5 text-2xl font-bold text-white">
            {metricasGerais.ativos}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Total: <span className="font-mono-tabular text-slate-200">{metricasGerais.totalClientes}</span>{' '}
            · Suspensos: <span className="font-mono-tabular text-rose-300">{metricasGerais.suspensos}</span>
          </p>
        </div>

        <div className="vw-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Clientes no mapa</span>
            <MapPin className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="font-mono-tabular mt-1.5 text-2xl font-bold text-sky-300">
            {metricasGerais.clientesComLocalizacao}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Sem localização:{' '}
            <span className="font-mono-tabular text-amber-300">
              {metricasGerais.clientesSemLocalizacao}
            </span>
          </p>
        </div>

        <div className="vw-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Estados e cidades</span>
            <Layers className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="font-mono-tabular mt-1.5 text-2xl font-bold text-white">
            {metricasGerais.estadosUnicos}{' '}
            <span className="text-sm font-medium text-slate-400">
              UF / {metricasGerais.cidadesUnicas} cid.
            </span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Conexões ativas:{' '}
            <span className="font-mono-tabular text-sky-300">{metricasGerais.totalConexoes}</span>
          </p>
        </div>

        <div className="vw-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Receita mensal</span>
            <Wallet className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="font-mono-tabular mt-1.5 text-2xl font-bold text-emerald-300">
            {formatarReais(metricasGerais.receitaMensal)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Somente clientes ativos</p>
        </div>

        <div className="vw-glass-card col-span-2 rounded-2xl p-4 sm:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Crescimento do mês</span>
            <TrendingUp className="h-4 w-4 text-amber-400" />
          </div>
          <p className="font-mono-tabular mt-1.5 text-2xl font-bold text-amber-300">
            {crescimentoLabel}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Novos no mês:{' '}
            <span className="font-mono-tabular text-slate-200">{metricasGerais.novosNoMes}</span>{' '}
            (30d: <span className="font-mono-tabular text-slate-200">{metricasGerais.novos30Dias}</span>)
          </p>
        </div>
      </section>

      {/* Aviso não-bloqueante para clientes sem localização */}
      {metricasGerais.clientesSemLocalizacao > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span>
            <strong className="font-mono-tabular">{metricasGerais.clientesSemLocalizacao}</strong>{' '}
            cliente(s) ainda estão sem cidade/UF e não aparecem no mapa.
          </span>
          <button
            type="button"
            onClick={() => setMostrarSemLocalizacao((v) => !v)}
            className="rounded-lg border border-amber-300/30 bg-amber-400/15 px-3 py-1 font-semibold text-amber-100 hover:bg-amber-400/25"
          >
            {mostrarSemLocalizacao ? 'Ocultar lista' : 'Ver sem localização'}
          </button>
        </div>
      )}

      {mostrarSemLocalizacao && semLocalizacaoFiltrados.length > 0 && (
        <div className="vw-glass-card rounded-2xl p-4">
          <h3 className="mb-2 text-xs font-semibold text-slate-200">
            Sem localização — complete cidade e UF para exibir no mapa
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {semLocalizacaoFiltrados.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">{c.nome}</p>
                  <p className="truncate text-[11px] text-slate-400">
                    {c.endereco || 'Sem endereço'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onEditCliente(c)}
                  className="shrink-0 rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20"
                >
                  Definir cidade
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Barra Superior de Busca ("Achar"), Filtros Combináveis e Controles do Mapa */}
      <div className="vw-glass-card flex flex-col gap-3 rounded-2xl p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {/* Busca com botão Achar */}
          <form onSubmit={handleAchar} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                maxLength={MAX_BUSCA_LEN}
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);
                  if (avisoAchar) setAvisoAchar(null);
                }}
                placeholder="Buscar cliente ou cidade..."
                aria-label="Buscar cliente ou cidade"
                className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="vw-btn-primary min-h-[42px] shrink-0 rounded-xl px-4 py-2 text-xs font-bold text-white"
            >
              Achar
            </button>
          </form>

          {/* Filtros de status */}
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-sky-400/15 bg-slate-950/70 p-1">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'ativo', label: 'Ativos' },
                { id: 'novo', label: 'Novos 30d' },
                { id: 'suspenso', label: 'Suspensos' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFiltro(item.id)}
                className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFiltro === item.id
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filtros por Estado, Cidade e Período de Cadastro */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            value={ufFiltro}
            onChange={(e) => handleSelecionarUf(e.target.value)}
            aria-label="Filtrar por estado"
            className="min-h-[38px] rounded-xl border border-sky-400/20 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
          >
            <option value="TODAS">Todos os estados</option>
            {UFS_BRASIL.map((u) => (
              <option key={u.uf} value={u.uf}>
                {u.uf} — {u.nome}
              </option>
            ))}
          </select>

          <select
            value={cidadeFiltro}
            onChange={(e) => setCidadeFiltro(e.target.value)}
            aria-label="Filtrar por cidade"
            className="min-h-[38px] rounded-xl border border-sky-400/20 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
          >
            <option value="TODAS">Todas as cidades</option>
            {cidadesDisponiveis.map((c) => (
              <option key={`${c.cidade}-${c.uf}`} value={c.cidade}>
                {c.cidade} - {c.uf}
              </option>
            ))}
          </select>

          <select
            value={periodoFiltro}
            onChange={(e) => setPeriodoFiltro(e.target.value as PeriodoCadastroFiltro)}
            aria-label="Filtrar por período de cadastro"
            className="min-h-[38px] rounded-xl border border-sky-400/20 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
          >
            <option value="todos">Todo período de cadastro</option>
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="90d">Últimos 90 dias</option>
            <option value="mais_90d">Mais de 90 dias</option>
          </select>
        </div>

        {avisoAchar && (
          <p className="text-xs font-medium text-sky-300" role="status">
            {avisoAchar}
          </p>
        )}

        {/* Controles de zoom + Ver todos + Centralizar em Jequeri + Modo terreno (Em breve) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-400">Zoom:</span>
            {([1, 2, 3, 4] as ZoomNivel[]).map((nivel) => (
              <button
                key={nivel}
                type="button"
                onClick={() => aplicarNivelZoom(nivel)}
                className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  nivelZoom === nivel
                    ? 'border-sky-400 bg-sky-500/25 text-white'
                    : 'border-white/10 bg-slate-950/60 text-slate-300 hover:bg-white/10'
                }`}
              >
                {ZOOM_LABELS[nivel]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label="Diminuir zoom"
              disabled={nivelZoom === 1 && viewport.width >= MAPA_VIEWBOX.width}
              onClick={() => aplicarNivelZoom(Math.max(1, nivelZoom - 1) as ZoomNivel)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-950/60 text-slate-200 hover:bg-white/10 disabled:opacity-40"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Aumentar zoom"
              disabled={nivelZoom === 4}
              onClick={() => aplicarNivelZoom(Math.min(4, nivelZoom + 1) as ZoomNivel)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-950/60 text-slate-200 hover:bg-white/10 disabled:opacity-40"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleVerTodos}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-slate-950/60 px-2.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Ver todos</span>
            </button>

            <button
              type="button"
              onClick={handleCentralizarSede}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <Crosshair className="h-3 w-3" />
              <span>Centralizar em {sede.cidade}</span>
            </button>

            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Camada de terreno em desenvolvimento para a Fase 2"
              className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/40 px-2.5 text-xs font-medium text-slate-400 opacity-75"
            >
              <Mountain className="h-3 w-3" />
              <span>Modo terreno</span>
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                Em breve
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Área Principal: Rotas Ativas (esq) + Mapa Brasil (centro) + Detalhes (dir / drawer mobile) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Esquerda: Rotas Ativas */}
        <aside className="vw-glass-card flex flex-col justify-between rounded-2xl p-4 xl:col-span-3">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <h3 className="text-sm font-bold text-white">Rotas Ativas</h3>
              <span className="font-mono-tabular text-xs font-medium text-sky-300">
                {clientesFiltrados.length} cliente(s)
              </span>
            </div>

            {loading && clientes.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">Carregando rotas...</p>
            ) : rotasRecentes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-sky-400/20 bg-slate-950/50 p-5 text-center">
                <p className="text-xs text-slate-300">
                  {clientes.length === 0
                    ? 'Nenhum cliente cadastrado ainda. Adicione o primeiro cliente com cidade e UF.'
                    : 'Nenhum cliente encontrado para os filtros atuais.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-1.5">
                {rotasRecentes.map((item) => {
                  const cor = CORES_STATUS[item.statusVisual];
                  const selecionado =
                    painelSelecionado?.tipo === 'cliente' &&
                    painelSelecionado.clienteId === item.cliente.id;

                  return (
                    <li key={item.cliente.id}>
                      <button
                        type="button"
                        onClick={() => handleSelecionarCliente(item.cliente.id)}
                        className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                          selecionado
                            ? 'border-sky-400/60 bg-sky-500/15'
                            : 'border-white/5 bg-slate-950/45 hover:border-sky-400/30 hover:bg-slate-900/70'
                        }`}
                      >
                        <span
                          className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: cor.ponto,
                            boxShadow: `0 0 8px ${cor.brilho}`,
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white">
                            {item.cliente.nome}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {item.localizacao
                              ? `${item.localizacao.cidade} - ${item.localizacao.uf}`
                              : 'Sem localização'}
                          </p>
                          <p className={`text-[10px] font-semibold ${cor.texto}`}>
                            {cor.label}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Link
            to="/clientes"
            className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/20"
          >
            <span>Ver todos os clientes →</span>
          </Link>
        </aside>

        {/* Centro: Mapa Vetorial Dark Glowing do Brasil */}
        <section
          className={`relative overflow-hidden rounded-2xl border border-sky-400/25 bg-[#03091a] shadow-2xl ${
            painelSelecionado ? 'xl:col-span-6' : 'xl:col-span-9'
          }`}
        >
          {/* Fundo atmosférico azul escuro 100% local */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(circle at 52% 48%, rgba(37, 99, 235, 0.24) 0%, rgba(14, 165, 233, 0.08) 38%, rgba(2, 6, 23, 0.96) 76%)',
            }}
          />

          {/* Barra superior interna */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 px-4 py-3">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-400" />
              <span className="text-xs font-bold tracking-wide text-white">
                Visão Web · Rede no Brasil
              </span>
              <span className="text-[11px] text-slate-400">
                Nível: <strong className="text-sky-300">{ZOOM_LABELS[nivelZoom]}</strong>
              </span>
            </div>
            <span className="font-mono-tabular text-[11px] text-slate-300">
              {rotasVisiveis.length} rota(s) visíveis · Arraste ou use o scroll
            </span>
          </div>

          {/* Canvas SVG vetorial interativo (wheel, arraste e pinça no celular) */}
          <div className="relative z-10 aspect-[1000/860] min-h-[380px] w-full touch-none sm:min-h-[500px]">
            <svg
              ref={svgRef}
              viewBox={viewBoxStr}
              onWheel={handleWheel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="h-full w-full cursor-grab select-none active:cursor-grabbing"
              role="img"
              aria-label="Mapa de Clientes do Brasil — Visão Web"
            >
              <defs>
                <filter id="vwMapaGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <radialGradient id="vwBrasilFundo" cx="52%" cy="48%" r="55%">
                  <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#020617" stopOpacity="0" />
                </radialGradient>
              </defs>

              <rect
                x="0"
                y="0"
                width={MAPA_VIEWBOX.width}
                height={MAPA_VIEWBOX.height}
                fill="url(#vwBrasilFundo)"
              />

              {/* Contornos das 27 UFs */}
              <g aria-label="Estados do Brasil">
                {estadosPaths.map((estado) => {
                  const destacado = ufFiltro === estado.uf;
                  return (
                    <g key={estado.uf}>
                      <path
                        d={estado.d}
                        fill={destacado ? 'rgba(14, 165, 233, 0.24)' : 'rgba(12, 31, 74, 0.62)'}
                        stroke={destacado ? '#7dd3fc' : '#2563eb'}
                        strokeWidth={
                          (destacado ? 2.2 : 1.25) * Math.max(0.35, escalaMarcador)
                        }
                        strokeLinejoin="round"
                        filter="url(#vwMapaGlow)"
                        className="cursor-pointer transition-colors hover:fill-sky-900/50"
                        onClick={() => {
                          if (dragMovedRef.current) return;
                          handleSelecionarUf(ufFiltro === estado.uf ? 'TODAS' : estado.uf);
                        }}
                      >
                        <title>{`${estado.nome} (${estado.uf})`}</title>
                      </path>

                      {nivelZoom >= 2 && estado.bbox && (
                        <g
                          transform={`translate(${estado.bbox.cx}, ${estado.bbox.cy}) scale(${escalaMarcador})`}
                          className="pointer-events-none"
                        >
                          <text
                            textAnchor="middle"
                            dominantBaseline="middle"
                            className="fill-sky-300/45 text-[11px] font-bold"
                          >
                            {estado.uf}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>

              {/* Rotas: SOMENTE da Empresa (Sede) para cada Cliente/Cluster visível */}
              <g aria-label="Rotas de conexão Empresa para Clientes">
                {rotasVisiveis.map((rota) => {
                  const cor = CORES_STATUS[rota.statusPredominante];
                  const destacada =
                    rotaDestacadaId === rota.id ||
                    (painelSelecionado?.tipo === 'cliente' &&
                      rota.clientes.some((c) => c.cliente.id === painelSelecionado.clienteId));
                  const baseSw = Math.max(0.28, estiloLinha.strokeWidth * escalaMarcador);
                  const sw = destacada ? baseSw * 2.1 : baseSw;
                  const op = destacada ? 0.98 : estiloLinha.opacity;

                  return (
                    <g key={rota.id} data-testid="mapa-rota">
                      <path
                        d={rota.pathD}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={Math.max(4, 12 * escalaMarcador)}
                        className="cursor-pointer"
                        onClick={() => {
                          const alvoCluster = clustersVisiveis.find(
                            (c) => c.id === rota.clusterId,
                          );
                          if (alvoCluster) {
                            handleClicarClusterOuPonto(alvoCluster, rota.id);
                          }
                        }}
                      />
                      <path
                        d={rota.pathD}
                        fill="none"
                        stroke={destacada ? '#facc15' : cor.linha}
                        strokeWidth={sw}
                        strokeOpacity={op}
                        strokeLinecap="round"
                        filter={destacada ? 'url(#vwMapaGlow)' : undefined}
                        className="pointer-events-none"
                      />
                    </g>
                  );
                })}
              </g>

              {/* Rótulos de cidades com prevenção de sobreposição */}
              <g aria-label="Nomes de cidades" className="pointer-events-none">
                {rotulosCidades.map((rotulo) => (
                  <g
                    key={rotulo.chave}
                    data-testid="mapa-rotulo-cidade"
                    transform={`translate(${rotulo.x}, ${rotulo.y - 11 * escalaMarcador}) scale(${escalaMarcador})`}
                  >
                    <text
                      textAnchor="middle"
                      className={`text-[9.5px] font-semibold ${
                        rotulo.categoria === 'sede'
                          ? 'fill-amber-300'
                          : rotulo.categoria === 'cliente'
                            ? 'fill-sky-200'
                            : 'fill-slate-400'
                      }`}
                      style={{
                        paintOrder: 'stroke',
                        stroke: '#03091a',
                        strokeWidth: 3,
                      }}
                    >
                      {rotulo.nome}
                    </text>
                  </g>
                ))}
              </g>

              {/* Pontos de Clientes (ponto no zoom distante; casinha no zoom próximo) e Agrupamentos */}
              <g aria-label="Pontos de clientes">
                {clustersVisiveis.map((cluster) => {
                  const cor = CORES_STATUS[cluster.statusPredominante];
                  const ehUnico = cluster.contagem === 1;
                  const cli = cluster.clientes[0];
                  const selecionado =
                    ehUnico &&
                    painelSelecionado?.tipo === 'cliente' &&
                    painelSelecionado.clienteId === cli?.cliente.id;
                  const usarCasinha = ehUnico && nivelZoom >= 3;

                  const raioBase = ehUnico
                    ? selecionado
                      ? 7.5
                      : 5.5
                    : Math.min(18, 9 + Math.log2(cluster.contagem) * 2.4);

                  return (
                    <g
                      key={cluster.id}
                      data-testid={ehUnico ? 'mapa-pino-cliente' : 'mapa-cluster'}
                      transform={`translate(${cluster.x}, ${cluster.y}) scale(${escalaMarcador})`}
                      className="cursor-pointer"
                      onClick={() =>
                        handleClicarClusterOuPonto(cluster, `rota-${cluster.id}`)
                      }
                    >
                      <circle
                        r={raioBase + 4}
                        fill={cor.brilho}
                        fillOpacity={selecionado ? 0.42 : 0.18}
                      />

                      {usarCasinha ? (
                        <g data-testid="mapa-icone-casinha">
                          <circle
                            r={10}
                            fill="#081430"
                            stroke={selecionado ? '#ffffff' : cor.ponto}
                            strokeWidth={1.8}
                            filter="url(#vwMapaGlow)"
                          />
                          {/* Ícone de casinha em SVG puro */}
                          <path
                            d="M -5.5 0 L 0 -5 L 5.5 0 L 4 0 L 4 5 L 1.4 5 L 1.4 1.6 L -1.4 1.6 L -1.4 5 L -4 5 L -4 0 Z"
                            fill={cor.ponto}
                          />
                        </g>
                      ) : (
                        <>
                          <circle
                            r={raioBase}
                            fill={ehUnico ? cor.ponto : '#0f172a'}
                            stroke={selecionado ? '#ffffff' : cor.brilho}
                            strokeWidth={ehUnico ? 1.8 : 2}
                            filter="url(#vwMapaGlow)"
                          />
                          {!ehUnico && (
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              className="pointer-events-none fill-white text-[10px] font-bold"
                            >
                              {cluster.contagem}
                            </text>
                          )}
                        </>
                      )}

                      <title>
                        {ehUnico && cli
                          ? `${cli.cliente.nome} (${cluster.cidade} - ${cluster.uf})`
                          : `${cluster.contagem} clientes em ${cluster.cidade} - ${cluster.uf}`}
                      </title>
                    </g>
                  );
                })}
              </g>

              {/* Sede da Empresa (Coroa clicável) */}
              <g
                data-testid="mapa-sede-empresa"
                transform={`translate(${sedeXY.x}, ${sedeXY.y}) scale(${escalaMarcador})`}
                className="cursor-pointer"
                onClick={handleClicarEmpresa}
              >
                <circle r={17} fill="#0ea5e9" fillOpacity={0.22} />
                <circle
                  r={12}
                  fill="#0b1736"
                  stroke="#facc15"
                  strokeWidth={2.2}
                  filter="url(#vwMapaGlow)"
                />
                <path
                  d="M -5.5 3.5 L -6.5 -2.5 L -2.5 0.5 L 0 -4 L 2.5 0.5 L 6.5 -2.5 L 5.5 3.5 Z"
                  fill="#facc15"
                />
                <g transform="translate(0, 22)">
                  <rect
                    x={-56}
                    y={-10}
                    width={112}
                    height={22}
                    rx={6}
                    fill="rgba(6, 15, 38, 0.92)"
                    stroke="rgba(56, 189, 248, 0.55)"
                    strokeWidth={1}
                  />
                  <text
                    y={1}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-white text-[10px] font-bold"
                  >
                    {sede.nomeEmpresa}
                  </text>
                </g>
                <title>{`${sede.nomeEmpresa} (${sede.cidade} - ${sede.uf}) — Clique para resumo`}</title>
              </g>
            </svg>

            {/* Legenda no canto inferior direito */}
            <div className="pointer-events-auto absolute bottom-3 right-3 z-20 rounded-xl border border-sky-400/25 bg-[#050d24]/90 px-3.5 py-2.5 text-[11px] shadow-xl backdrop-blur-md">
              <p className="mb-1.5 font-bold text-white">Legenda</p>
              <ul className="space-y-1 text-slate-300">
                <li className="flex items-center gap-2">
                  <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>Sua Empresa ({sede.cidade})</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>Ativo</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
                  <span>Novo (30d)</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" />
                  <span>Suspenso</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-0.5 w-3.5 shrink-0 rounded-full bg-sky-400" />
                  <span>Rotas da Empresa</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Direita (Desktop) / Gaveta Inferior (Celular): Painel de Detalhes */}
        {painelSelecionado && (
          <>
            <div
              onClick={() => setPainelSelecionado(null)}
              className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-[2px] xl:hidden"
              aria-hidden="true"
            />
            <aside
              data-testid="mapa-painel-detalhes"
              className="vw-glass-card fixed inset-x-0 bottom-0 z-40 max-h-[75dvh] overflow-y-auto rounded-t-2xl border-t border-sky-400/35 bg-[#071129]/95 p-4 shadow-2xl xl:static xl:z-auto xl:col-span-3 xl:max-h-none xl:rounded-2xl xl:border xl:bg-transparent"
            >
              {painelSelecionado.tipo === 'empresa' ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                        <Crown className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">{sede.nomeEmpresa}</h3>
                        <p className="text-xs text-slate-400">
                          {sede.cidade} - {sede.uf}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Fechar painel da empresa"
                      onClick={() => setPainelSelecionado(null)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <dl className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-400">Total de clientes</dt>
                      <dd className="font-mono-tabular font-bold text-white">
                        {metricasGerais.totalClientes}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-400">Ativos</dt>
                      <dd className="font-mono-tabular font-bold text-emerald-300">
                        {metricasGerais.ativos}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-400">Suspensos</dt>
                      <dd className="font-mono-tabular font-bold text-rose-300">
                        {metricasGerais.suspensos}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-400">Novos no mês</dt>
                      <dd className="font-mono-tabular font-bold text-amber-300">
                        {metricasGerais.novosNoMes}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-t border-white/10 pt-2">
                      <dt className="text-slate-400">Receita mensal</dt>
                      <dd className="font-mono-tabular text-sm font-bold text-emerald-300">
                        {formatarReais(metricasGerais.receitaMensal)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-400">Nº de cidades</dt>
                      <dd className="font-mono-tabular font-semibold text-white">
                        {metricasGerais.cidadesUnicas}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-400">Nº de estados</dt>
                      <dd className="font-mono-tabular font-semibold text-white">
                        {metricasGerais.estadosUnicos}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-400">Total de conexões</dt>
                      <dd className="font-mono-tabular font-semibold text-sky-300">
                        {metricasGerais.totalConexoes}
                      </dd>
                    </div>
                  </dl>

                  <Link
                    to="/configuracoes"
                    className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Configurações &gt; Minha empresa</span>
                  </Link>
                </div>
              ) : clienteSelecionado ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-white">
                        {clienteSelecionado.cliente.nome}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {clienteSelecionado.localizacao
                          ? `${clienteSelecionado.localizacao.cidade} / ${clienteSelecionado.localizacao.uf}`
                          : 'Sem cidade/UF definida'}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Fechar painel do cliente"
                      onClick={() => {
                        setPainelSelecionado(null);
                        setRotaDestacadaId(null);
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <dl className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">Cidade / UF</dt>
                      <dd className="text-right font-medium text-white">
                        {clienteSelecionado.localizacao
                          ? `${clienteSelecionado.localizacao.cidade} - ${clienteSelecionado.localizacao.uf}`
                          : 'Não informado'}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">Data de cadastro</dt>
                      <dd className="font-mono-tabular text-slate-200">
                        {formatarDataBR(clienteSelecionado.cliente.created_at)}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">Status</dt>
                      <dd
                        className={`font-semibold ${CORES_STATUS[clienteSelecionado.statusVisual].texto}`}
                      >
                        {clienteSelecionado.cliente.status === 'suspenso'
                          ? 'Suspenso'
                          : clienteSelecionado.statusVisual === 'novo'
                            ? 'Ativo · Novo (30d)'
                            : 'Ativo'}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">Site</dt>
                      <dd className="max-w-[170px] truncate text-right">
                        {urlSeguraParaLink(clienteSelecionado.cliente.site_url) ? (
                          <a
                            href={urlSeguraParaLink(clienteSelecionado.cliente.site_url)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200"
                          >
                            <span className="truncate">
                              {normalizarDominio(clienteSelecionado.cliente.site_url)}
                            </span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-slate-400">Inválido</span>
                        )}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">WhatsApp</dt>
                      <dd className="text-right">
                        {linkWhatsApp(clienteSelecionado.cliente.whatsapp) ? (
                          <a
                            href={linkWhatsApp(clienteSelecionado.cliente.whatsapp)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono-tabular inline-flex items-center gap-1 font-medium text-emerald-300 hover:text-emerald-200"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>{clienteSelecionado.cliente.whatsapp}</span>
                          </a>
                        ) : (
                          <span className="font-mono-tabular text-slate-300">
                            {clienteSelecionado.cliente.whatsapp}
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                      <dt className="text-slate-400">Valor mensal</dt>
                      <dd className="font-mono-tabular text-sm font-bold text-white">
                        {formatarReais(clienteSelecionado.cliente.valor_mensal)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleVerClienteCompleto(clienteSelecionado.cliente)}
                      className="vw-btn-primary min-h-[38px] w-full rounded-xl px-3 py-2 text-xs font-semibold text-white"
                    >
                      Ver cliente completo
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditCliente(clienteSelecionado.cliente)}
                      className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar dados</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Cliente não encontrado.</p>
              )}
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
