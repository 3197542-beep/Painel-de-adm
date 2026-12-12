import municipiosJson from './municipiosBr.json';

export interface UfInfo {
  uf: string;
  nome: string;
  regiao: 'Norte' | 'Nordeste' | 'Centro-Oeste' | 'Sudeste' | 'Sul';
  capital: string;
  lat: number;
  lon: number;
}

export interface MunicipioJsonItem {
  nome: string;
  uf: string;
  lat: number;
  lon: number;
  capital?: boolean;
}

export interface MunicipioBr {
  cidade: string;
  uf: string;
  lat: number;
  lon: number;
  capital?: boolean;
}

export interface LocalizacaoResolvida {
  cidade: string;
  uf: string;
  lat: number;
  lon: number;
  precisao: 'exata' | 'municipio' | 'uf_aproximada';
}

export const LAT_BR_MIN = -35;
export const LAT_BR_MAX = 6;
export const LNG_BR_MIN = -75;
export const LNG_BR_MAX = -33;

export function validarLatitudeBrasil(lat: unknown): boolean {
  if (lat === null || lat === undefined || lat === '') return true;
  const num = Number(lat);
  return Number.isFinite(num) && num >= LAT_BR_MIN && num <= LAT_BR_MAX;
}

export function validarLongitudeBrasil(lon: unknown): boolean {
  if (lon === null || lon === undefined || lon === '') return true;
  const num = Number(lon);
  return Number.isFinite(num) && num >= LNG_BR_MIN && num <= LNG_BR_MAX;
}

export const UFS_BRASIL: ReadonlyArray<UfInfo> = [
  { uf: 'AC', nome: 'Acre', regiao: 'Norte', capital: 'Rio Branco', lat: -9.9747, lon: -67.81 },
  { uf: 'AL', nome: 'Alagoas', regiao: 'Nordeste', capital: 'Maceió', lat: -9.6658, lon: -35.7353 },
  { uf: 'AP', nome: 'Amapá', regiao: 'Norte', capital: 'Macapá', lat: 0.0349, lon: -51.0694 },
  { uf: 'AM', nome: 'Amazonas', regiao: 'Norte', capital: 'Manaus', lat: -3.119, lon: -60.0217 },
  { uf: 'BA', nome: 'Bahia', regiao: 'Nordeste', capital: 'Salvador', lat: -12.9714, lon: -38.5014 },
  { uf: 'CE', nome: 'Ceará', regiao: 'Nordeste', capital: 'Fortaleza', lat: -3.7319, lon: -38.5267 },
  { uf: 'DF', nome: 'Distrito Federal', regiao: 'Centro-Oeste', capital: 'Brasília', lat: -15.7975, lon: -47.8919 },
  { uf: 'ES', nome: 'Espírito Santo', regiao: 'Sudeste', capital: 'Vitória', lat: -20.3155, lon: -40.3128 },
  { uf: 'GO', nome: 'Goiás', regiao: 'Centro-Oeste', capital: 'Goiânia', lat: -16.6869, lon: -49.2648 },
  { uf: 'MA', nome: 'Maranhão', regiao: 'Nordeste', capital: 'São Luís', lat: -2.5307, lon: -44.3068 },
  { uf: 'MT', nome: 'Mato Grosso', regiao: 'Centro-Oeste', capital: 'Cuiabá', lat: -15.6014, lon: -56.0979 },
  { uf: 'MS', nome: 'Mato Grosso do Sul', regiao: 'Centro-Oeste', capital: 'Campo Grande', lat: -20.4697, lon: -54.6201 },
  { uf: 'MG', nome: 'Minas Gerais', regiao: 'Sudeste', capital: 'Belo Horizonte', lat: -19.9167, lon: -43.9345 },
  { uf: 'PA', nome: 'Pará', regiao: 'Norte', capital: 'Belém', lat: -1.4558, lon: -48.5044 },
  { uf: 'PB', nome: 'Paraíba', regiao: 'Nordeste', capital: 'João Pessoa', lat: -7.1195, lon: -34.845 },
  { uf: 'PR', nome: 'Paraná', regiao: 'Sul', capital: 'Curitiba', lat: -25.4284, lon: -49.2733 },
  { uf: 'PE', nome: 'Pernambuco', regiao: 'Nordeste', capital: 'Recife', lat: -8.0476, lon: -34.877 },
  { uf: 'PI', nome: 'Piauí', regiao: 'Nordeste', capital: 'Teresina', lat: -5.0892, lon: -42.8019 },
  { uf: 'RJ', nome: 'Rio de Janeiro', regiao: 'Sudeste', capital: 'Rio de Janeiro', lat: -22.9068, lon: -43.1729 },
  { uf: 'RN', nome: 'Rio Grande do Norte', regiao: 'Nordeste', capital: 'Natal', lat: -5.7945, lon: -35.211 },
  { uf: 'RS', nome: 'Rio Grande do Sul', regiao: 'Sul', capital: 'Porto Alegre', lat: -30.0346, lon: -51.2177 },
  { uf: 'RO', nome: 'Rondônia', regiao: 'Norte', capital: 'Porto Velho', lat: -8.7619, lon: -63.9039 },
  { uf: 'RR', nome: 'Roraima', regiao: 'Norte', capital: 'Boa Vista', lat: 2.8235, lon: -60.6758 },
  { uf: 'SC', nome: 'Santa Catarina', regiao: 'Sul', capital: 'Florianópolis', lat: -27.5954, lon: -48.548 },
  { uf: 'SP', nome: 'São Paulo', regiao: 'Sudeste', capital: 'São Paulo', lat: -23.5505, lon: -46.6333 },
  { uf: 'SE', nome: 'Sergipe', regiao: 'Nordeste', capital: 'Aracaju', lat: -10.9472, lon: -37.0731 },
  { uf: 'TO', nome: 'Tocantins', regiao: 'Norte', capital: 'Palmas', lat: -10.184, lon: -48.3336 },
];

export const UF_BY_SIGLA = new Map<string, UfInfo>(
  UFS_BRASIL.map((item) => [item.uf, item]),
);

export const MUNICIPIOS_BRASIL: ReadonlyArray<MunicipioBr> = (
  municipiosJson as MunicipioJsonItem[]
).map((m) => ({
  cidade: m.nome,
  uf: m.uf,
  lat: m.lat,
  lon: m.lon,
  capital: m.capital,
}));

export function normalizarTextoGeo(texto: string): string {
  return (texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function normalizarUf(uf: string | null | undefined): string {
  const limpo = (uf || '').trim().toUpperCase();
  return UF_BY_SIGLA.has(limpo) ? limpo : '';
}

export function validarUf(uf: string | null | undefined): boolean {
  const limpo = (uf || '').trim().toUpperCase();
  return limpo === '' || UF_BY_SIGLA.has(limpo);
}

export function listarMunicipiosPorUf(uf?: string): MunicipioBr[] {
  const ufLimpa = normalizarUf(uf);
  const base = ufLimpa
    ? MUNICIPIOS_BRASIL.filter((m) => m.uf === ufLimpa)
    : [...MUNICIPIOS_BRASIL];
  return [...base].sort((a, b) => a.cidade.localeCompare(b.cidade, 'pt-BR'));
}

const MUNICIPIO_INDEX = new Map<string, MunicipioBr>();
const MUNICIPIO_POR_NOME = new Map<string, MunicipioBr[]>();

for (const item of MUNICIPIOS_BRASIL) {
  const key = `${normalizarTextoGeo(item.cidade)}|${item.uf}`;
  MUNICIPIO_INDEX.set(key, item);
  const nomeKey = normalizarTextoGeo(item.cidade);
  const lista = MUNICIPIO_POR_NOME.get(nomeKey) ?? [];
  lista.push(item);
  MUNICIPIO_POR_NOME.set(nomeKey, lista);
}

export function inferirCidadeUfDeEndereco(
  endereco?: string | null,
): { cidade: string; uf: string } | null {
  const texto = (endereco || '').trim();
  if (!texto) return null;

  const match = texto.match(/([A-Za-zÀ-ÿ0-9\s.'-]{2,60})\s*(?:-|\/|,)\s*([A-Z]{2})\b/);
  if (match) {
    const possivelUf = match[2].toUpperCase();
    if (UF_BY_SIGLA.has(possivelUf)) {
      const partes = match[1].split(/[,;]/);
      const cidadeCandidata = (partes[partes.length - 1] || '').trim();
      if (cidadeCandidata.length >= 2) {
        return { cidade: cidadeCandidata, uf: possivelUf };
      }
      return { cidade: UF_BY_SIGLA.get(possivelUf)!.capital, uf: possivelUf };
    }
  }

  const normEnd = normalizarTextoGeo(texto);
  for (const m of MUNICIPIOS_BRASIL) {
    if (normEnd.includes(normalizarTextoGeo(m.cidade))) {
      return { cidade: m.cidade, uf: m.uf };
    }
  }

  return null;
}

function deslocamentoDeterministicoPorTexto(texto: string): { dLat: number; dLon: number } {
  let hash = 0;
  for (let i = 0; i < texto.length; i++) {
    hash = (hash * 31 + texto.charCodeAt(i)) | 0;
  }
  const ang = ((Math.abs(hash) % 360) * Math.PI) / 180;
  const dist = 0.25 + ((Math.abs(hash >> 4) % 100) / 100) * 0.65;
  return {
    dLat: Math.sin(ang) * dist,
    dLon: Math.cos(ang) * dist,
  };
}

export function buscarMunicipioLocal(
  cidade?: string | null,
  uf?: string | null,
): MunicipioBr | null {
  const cidadeNorm = normalizarTextoGeo(cidade || '');
  const ufLimpa = normalizarUf(uf);

  if (cidadeNorm && ufLimpa) {
    const exato = MUNICIPIO_INDEX.get(`${cidadeNorm}|${ufLimpa}`);
    if (exato) return exato;
  }

  if (cidadeNorm) {
    const porNome = MUNICIPIO_POR_NOME.get(cidadeNorm);
    if (porNome && porNome.length > 0) {
      if (ufLimpa) {
        const filtrado = porNome.find((m) => m.uf === ufLimpa);
        if (filtrado) return filtrado;
      }
      return porNome[0];
    }
  }

  return null;
}

export function buscarMunicipioPorTermo(termo: string): MunicipioBr | null {
  const norm = normalizarTextoGeo(termo);
  if (!norm) return null;

  const exato = buscarMunicipioLocal(termo);
  if (exato) return exato;

  const comecaCom = MUNICIPIOS_BRASIL.find((m) =>
    normalizarTextoGeo(m.cidade).startsWith(norm),
  );
  if (comecaCom) return comecaCom;

  const contem = MUNICIPIOS_BRASIL.find((m) =>
    normalizarTextoGeo(m.cidade).includes(norm),
  );
  return contem ?? null;
}

/**
 * Resolve localização do cliente exclusivamente por cidade/UF e coordenadas locais.
 * Nunca envia endereço de rua para geocodificação externa.
 */
export function resolverLocalizacaoCliente(cliente: {
  cidade?: string | null;
  uf?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  endereco?: string | null;
}): LocalizacaoResolvida | null {
  let cidade = (cliente.cidade || '').trim();
  let uf = normalizarUf(cliente.uf);

  const temCoordsSalvas =
    cliente.latitude !== null &&
    cliente.latitude !== undefined &&
    cliente.longitude !== null &&
    cliente.longitude !== undefined &&
    Number.isFinite(Number(cliente.latitude)) &&
    Number.isFinite(Number(cliente.longitude)) &&
    validarLatitudeBrasil(cliente.latitude) &&
    validarLongitudeBrasil(cliente.longitude);

  if (!cidade && !uf && !temCoordsSalvas) {
    const inferido = inferirCidadeUfDeEndereco(cliente.endereco);
    if (!inferido) return null;
    cidade = inferido.cidade;
    uf = inferido.uf;
  }

  if (temCoordsSalvas && (cidade || uf)) {
    return {
      cidade: cidade || (uf ? UF_BY_SIGLA.get(uf)?.capital ?? uf : 'Brasil'),
      uf: uf || 'BR',
      lat: Number(cliente.latitude),
      lon: Number(cliente.longitude),
      precisao: 'exata',
    };
  }

  const municipio = buscarMunicipioLocal(cidade, uf);
  if (municipio) {
    return {
      cidade: municipio.cidade,
      uf: municipio.uf,
      lat: temCoordsSalvas ? Number(cliente.latitude) : municipio.lat,
      lon: temCoordsSalvas ? Number(cliente.longitude) : municipio.lon,
      precisao: temCoordsSalvas ? 'exata' : 'municipio',
    };
  }

  if (uf && UF_BY_SIGLA.has(uf)) {
    const ufInfo = UF_BY_SIGLA.get(uf)!;
    const nomeCidade = cidade || ufInfo.capital;
    const offset = cidade ? deslocamentoDeterministicoPorTexto(`${cidade}-${uf}`) : { dLat: 0, dLon: 0 };
    return {
      cidade: nomeCidade,
      uf,
      lat: temCoordsSalvas ? Number(cliente.latitude) : ufInfo.lat + offset.dLat,
      lon: temCoordsSalvas ? Number(cliente.longitude) : ufInfo.lon + offset.dLon,
      precisao: temCoordsSalvas ? 'exata' : 'uf_aproximada',
    };
  }

  return null;
}
