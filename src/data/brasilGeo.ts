export interface CoordenadaGeo {
  lon: number;
  lat: number;
}

export interface EstadoGeo {
  uf: string;
  nome: string;
  regiao: 'Norte' | 'Nordeste' | 'Centro-Oeste' | 'Sudeste' | 'Sul';
  poligono: ReadonlyArray<readonly [number, number]>;
}

export const MAPA_VIEWBOX = {
  width: 1000,
  height: 940,
  padX: 65,
  padY: 55,
} as const;

const LON_MIN = -74.2;
const LON_MAX = -34.5;
const LAT_MAX = 5.4;
const LAT_MIN = -33.9;

/**
 * Projeta coordenadas geográficas reais (latitude, longitude) para o plano SVG
 * do mapa vetorial do Brasil (1000x940). 100% local, sem tiles externos.
 */
export function projetarBrasil(lat: number, lon: number): { x: number; y: number } {
  const innerW = MAPA_VIEWBOX.width - MAPA_VIEWBOX.padX * 2;
  const innerH = MAPA_VIEWBOX.height - MAPA_VIEWBOX.padY * 2;
  const x = MAPA_VIEWBOX.padX + ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * innerW;
  const y = MAPA_VIEWBOX.padY + ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * innerH;
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
  };
}

/**
 * Contornos vetoriais das 27 unidades federativas do Brasil em [longitude, latitude]
 * para projeção consistente entre fronteiras estaduais e coordenadas reais de municípios.
 */
export const ESTADOS_BRASIL_GEO: ReadonlyArray<EstadoGeo> = [
  {
    uf: 'RR',
    nome: 'Roraima',
    regiao: 'Norte',
    poligono: [
      [-64.7, 1.8],
      [-63.8, 3.8],
      [-61.5, 4.5],
      [-60.2, 5.2],
      [-59.7, 4.4],
      [-59.8, 2.2],
      [-58.9, 1.2],
      [-59.5, 0.2],
      [-61.2, -0.5],
      [-62.6, 0.5],
      [-64.1, 0.8],
    ],
  },
  {
    uf: 'AP',
    nome: 'Amapá',
    regiao: 'Norte',
    poligono: [
      [-54.6, 2.2],
      [-52.3, 3.4],
      [-51.5, 4.4],
      [-50.5, 2.6],
      [-49.8, 1.2],
      [-50.7, -0.3],
      [-52.1, -1.2],
      [-53.2, -0.5],
      [-54.3, 0.9],
    ],
  },
  {
    uf: 'AM',
    nome: 'Amazonas',
    regiao: 'Norte',
    poligono: [
      [-73.8, -7.2],
      [-70.1, -4.2],
      [-69.5, -1.2],
      [-67.2, 1.5],
      [-64.7, 1.8],
      [-64.1, 0.8],
      [-62.6, 0.5],
      [-61.2, -0.5],
      [-59.5, 0.2],
      [-58.1, -0.4],
      [-56.2, -2.3],
      [-56.8, -4.4],
      [-58.2, -7.8],
      [-61.5, -8.8],
      [-63.8, -8.6],
      [-66.6, -9.8],
      [-69.8, -9.2],
      [-72.9, -8.1],
    ],
  },
  {
    uf: 'AC',
    nome: 'Acre',
    regiao: 'Norte',
    poligono: [
      [-73.9, -7.5],
      [-72.9, -8.1],
      [-69.8, -9.2],
      [-66.6, -9.8],
      [-67.2, -10.8],
      [-69.5, -11.1],
      [-70.8, -10.3],
      [-72.8, -9.5],
    ],
  },
  {
    uf: 'RO',
    nome: 'Rondônia',
    regiao: 'Norte',
    poligono: [
      [-66.6, -9.8],
      [-63.8, -8.6],
      [-61.5, -8.8],
      [-60.2, -10.4],
      [-60.0, -13.1],
      [-62.3, -13.5],
      [-64.9, -12.4],
      [-65.4, -10.5],
    ],
  },
  {
    uf: 'PA',
    nome: 'Pará',
    regiao: 'Norte',
    poligono: [
      [-58.9, 1.2],
      [-56.2, 2.1],
      [-54.6, 2.2],
      [-54.3, 0.9],
      [-53.2, -0.5],
      [-52.1, -1.2],
      [-50.7, -0.3],
      [-48.4, -0.6],
      [-46.2, -1.1],
      [-46.8, -3.5],
      [-48.2, -5.2],
      [-48.6, -7.4],
      [-50.2, -9.5],
      [-52.8, -9.8],
      [-55.2, -9.2],
      [-58.2, -7.8],
      [-56.8, -4.4],
      [-56.2, -2.3],
      [-58.1, -0.4],
    ],
  },
  {
    uf: 'TO',
    nome: 'Tocantins',
    regiao: 'Norte',
    poligono: [
      [-48.6, -7.4],
      [-48.2, -5.2],
      [-46.8, -6.8],
      [-46.2, -9.2],
      [-45.9, -11.5],
      [-47.2, -13.1],
      [-49.5, -13.0],
      [-50.5, -11.2],
      [-50.2, -9.5],
    ],
  },
  {
    uf: 'MA',
    nome: 'Maranhão',
    regiao: 'Nordeste',
    poligono: [
      [-46.2, -1.1],
      [-44.2, -2.2],
      [-41.8, -2.7],
      [-41.4, -4.6],
      [-43.1, -6.7],
      [-45.2, -8.8],
      [-46.2, -9.2],
      [-46.8, -6.8],
      [-48.2, -5.2],
      [-46.8, -3.5],
    ],
  },
  {
    uf: 'PI',
    nome: 'Piauí',
    regiao: 'Nordeste',
    poligono: [
      [-41.8, -2.7],
      [-41.1, -3.2],
      [-40.7, -5.6],
      [-40.5, -8.2],
      [-42.8, -10.5],
      [-45.9, -11.0],
      [-45.2, -8.8],
      [-43.1, -6.7],
      [-41.4, -4.6],
    ],
  },
  {
    uf: 'CE',
    nome: 'Ceará',
    regiao: 'Nordeste',
    poligono: [
      [-41.1, -3.2],
      [-39.2, -3.0],
      [-37.3, -4.8],
      [-38.2, -6.6],
      [-39.2, -7.8],
      [-40.5, -7.4],
      [-40.7, -5.6],
    ],
  },
  {
    uf: 'RN',
    nome: 'Rio Grande do Norte',
    regiao: 'Nordeste',
    poligono: [
      [-37.3, -4.8],
      [-35.3, -5.2],
      [-35.0, -6.5],
      [-36.8, -6.9],
      [-38.2, -6.6],
    ],
  },
  {
    uf: 'PB',
    nome: 'Paraíba',
    regiao: 'Nordeste',
    poligono: [
      [-38.2, -6.6],
      [-36.8, -6.9],
      [-35.0, -6.5],
      [-34.8, -7.5],
      [-36.9, -7.9],
      [-38.6, -7.4],
    ],
  },
  {
    uf: 'PE',
    nome: 'Pernambuco',
    regiao: 'Nordeste',
    poligono: [
      [-40.5, -7.4],
      [-39.2, -7.8],
      [-38.6, -7.4],
      [-36.9, -7.9],
      [-34.8, -7.5],
      [-35.1, -8.9],
      [-37.2, -9.3],
      [-40.6, -9.4],
      [-41.0, -8.4],
    ],
  },
  {
    uf: 'AL',
    nome: 'Alagoas',
    regiao: 'Nordeste',
    poligono: [
      [-37.2, -9.3],
      [-35.1, -8.9],
      [-35.8, -9.9],
      [-36.5, -10.5],
      [-37.9, -9.7],
    ],
  },
  {
    uf: 'SE',
    nome: 'Sergipe',
    regiao: 'Nordeste',
    poligono: [
      [-37.9, -9.7],
      [-36.5, -10.5],
      [-37.3, -11.5],
      [-38.1, -11.1],
    ],
  },
  {
    uf: 'BA',
    nome: 'Bahia',
    regiao: 'Nordeste',
    poligono: [
      [-45.9, -11.0],
      [-42.8, -10.5],
      [-40.6, -9.4],
      [-37.9, -9.7],
      [-38.1, -11.1],
      [-37.3, -11.5],
      [-38.4, -12.9],
      [-38.9, -14.8],
      [-39.0, -16.8],
      [-39.7, -18.3],
      [-41.5, -17.9],
      [-42.8, -15.9],
      [-44.6, -14.8],
      [-46.2, -14.3],
      [-45.9, -11.5],
    ],
  },
  {
    uf: 'MT',
    nome: 'Mato Grosso',
    regiao: 'Centro-Oeste',
    poligono: [
      [-60.2, -10.4],
      [-58.2, -7.8],
      [-55.2, -9.2],
      [-52.8, -9.8],
      [-50.2, -9.5],
      [-50.5, -11.2],
      [-51.0, -14.8],
      [-53.2, -17.8],
      [-55.6, -17.8],
      [-57.8, -17.3],
      [-60.2, -15.5],
      [-60.0, -13.1],
    ],
  },
  {
    uf: 'GO',
    nome: 'Goiás',
    regiao: 'Centro-Oeste',
    poligono: [
      [-50.5, -11.2],
      [-49.5, -13.0],
      [-47.2, -13.1],
      [-46.2, -14.3],
      [-46.9, -16.5],
      [-47.6, -18.5],
      [-50.2, -18.9],
      [-51.8, -19.2],
      [-53.2, -17.8],
      [-51.0, -14.8],
    ],
  },
  {
    uf: 'DF',
    nome: 'Distrito Federal',
    regiao: 'Centro-Oeste',
    poligono: [
      [-48.2, -15.5],
      [-47.4, -15.5],
      [-47.4, -16.1],
      [-48.2, -16.1],
    ],
  },
  {
    uf: 'MS',
    nome: 'Mato Grosso do Sul',
    regiao: 'Centro-Oeste',
    poligono: [
      [-57.8, -17.3],
      [-55.6, -17.8],
      [-53.2, -17.8],
      [-51.8, -19.2],
      [-51.0, -20.2],
      [-52.5, -22.2],
      [-54.1, -24.0],
      [-55.8, -23.4],
      [-57.9, -22.1],
      [-58.1, -19.8],
    ],
  },
  {
    uf: 'MG',
    nome: 'Minas Gerais',
    regiao: 'Sudeste',
    poligono: [
      [-46.2, -14.3],
      [-44.6, -14.8],
      [-42.8, -15.9],
      [-41.5, -17.9],
      [-39.9, -18.1],
      [-41.2, -19.8],
      [-41.8, -21.2],
      [-43.2, -22.1],
      [-44.8, -22.5],
      [-46.5, -22.8],
      [-47.8, -20.2],
      [-50.9, -19.8],
      [-51.0, -19.2],
      [-47.6, -18.5],
      [-46.9, -16.5],
    ],
  },
  {
    uf: 'ES',
    nome: 'Espírito Santo',
    regiao: 'Sudeste',
    poligono: [
      [-41.5, -17.9],
      [-39.7, -18.3],
      [-39.8, -19.8],
      [-40.9, -21.3],
      [-41.8, -21.2],
      [-41.2, -19.8],
      [-39.9, -18.1],
    ],
  },
  {
    uf: 'RJ',
    nome: 'Rio de Janeiro',
    regiao: 'Sudeste',
    poligono: [
      [-43.2, -22.1],
      [-41.8, -21.2],
      [-40.9, -21.3],
      [-41.0, -22.3],
      [-42.0, -23.0],
      [-43.7, -23.0],
      [-44.7, -23.2],
      [-44.8, -22.5],
    ],
  },
  {
    uf: 'SP',
    nome: 'São Paulo',
    regiao: 'Sudeste',
    poligono: [
      [-51.0, -19.2],
      [-50.9, -19.8],
      [-47.8, -20.2],
      [-46.5, -22.8],
      [-44.8, -22.5],
      [-44.7, -23.2],
      [-46.2, -24.0],
      [-48.0, -25.2],
      [-49.4, -24.5],
      [-51.4, -22.7],
      [-53.1, -22.5],
      [-52.5, -22.2],
      [-51.0, -20.2],
    ],
  },
  {
    uf: 'PR',
    nome: 'Paraná',
    regiao: 'Sul',
    poligono: [
      [-54.1, -24.0],
      [-52.5, -22.2],
      [-51.4, -22.7],
      [-49.4, -24.5],
      [-48.0, -25.2],
      [-48.6, -26.0],
      [-51.2, -26.5],
      [-53.6, -26.6],
      [-54.6, -25.5],
    ],
  },
  {
    uf: 'SC',
    nome: 'Santa Catarina',
    regiao: 'Sul',
    poligono: [
      [-53.6, -26.6],
      [-51.2, -26.5],
      [-48.6, -26.0],
      [-48.4, -27.7],
      [-49.6, -29.3],
      [-51.3, -27.7],
      [-53.7, -27.1],
    ],
  },
  {
    uf: 'RS',
    nome: 'Rio Grande do Sul',
    regiao: 'Sul',
    poligono: [
      [-53.7, -27.1],
      [-51.3, -27.7],
      [-49.6, -29.3],
      [-50.5, -31.2],
      [-52.2, -32.2],
      [-53.4, -33.7],
      [-55.6, -31.5],
      [-57.6, -30.1],
      [-56.2, -28.4],
    ],
  },
];

export function construirPathEstado(poligono: ReadonlyArray<readonly [number, number]>): string {
  if (poligono.length === 0) return '';
  return (
    poligono
      .map(([lon, lat], idx) => {
        const pt = projetarBrasil(lat, lon);
        return `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`;
      })
      .join(' ') + ' Z'
  );
}

export interface BBoxSvg {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  cx: number;
  cy: number;
}

export function calcularBBoxEstado(uf: string): BBoxSvg | null {
  const encontrado = ESTADOS_BRASIL_GEO.find((e) => e.uf === uf.toUpperCase());
  if (!encontrado || encontrado.poligono.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const [lon, lat] of encontrado.poligono) {
    const { x, y } = projetarBrasil(lat, lon);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}
