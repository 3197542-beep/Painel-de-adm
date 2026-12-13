import { appMode, supabase } from './supabase';
import type { SiteConfig } from '../sites/types';

export const BUCKET_IMAGENS_SITE = 'site-imagens';
export const MAX_ARQUIVO_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB entrada antes de redimensionar
export const MAX_IMAGEM_COMPRIMIDA_BYTES = 250 * 1024; // 250 KB por imagem
export const MAX_TOTAL_SITE_IMAGENS_BYTES = 2 * 1024 * 1024; // 2 MB por site

export const DATA_IMAGE_SEGURA_REGEX = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
export const STORAGE_PATH_SEGURO_REGEX =
  /^[a-zA-Z0-9_-]{4,80}\/[a-zA-Z0-9_-]{6,64}\.(webp|jpg|jpeg|png)$/;
export const ASSET_PUBLICO_SEGURO_REGEX =
  /^\/assets\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+\.(webp|jpg|jpeg|png)$/;

export type FormatoImagemPermitido = 'jpeg' | 'png' | 'webp';

/**
 * Valida o formato real pelos primeiros bytes (magic numbers), ignorando extensão ou MIME declarado.
 * Rejeita SVG, GIF, PDF, EXE e qualquer arquivo renomeado.
 */
export function identificarFormatoImagemPorBytes(
  bytes: Uint8Array,
): FormatoImagemPermitido | null {
  if (!bytes || bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
}

export function validarUrlOuCaminhoImagem(valor: string): boolean {
  const texto = String(valor ?? '').trim();
  if (!texto) return true;
  if (ASSET_PUBLICO_SEGURO_REGEX.test(texto)) return true;
  if (DATA_IMAGE_SEGURA_REGEX.test(texto)) {
    return estimarBytesDataUrl(texto) <= MAX_IMAGEM_COMPRIMIDA_BYTES + 32_768;
  }
  return STORAGE_PATH_SEGURO_REGEX.test(texto);
}

export function estimarBytesDataUrl(dataUrl: string): number {
  const idx = dataUrl.indexOf('base64,');
  if (idx === -1) return 0;
  const b64 = dataUrl.slice(idx + 7);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

export function listarUrlsImagensConfig(config: SiteConfig): string[] {
  const lista: string[] = [];
  if (config.logo?.url) lista.push(config.logo.url);
  if (config.heroFoto?.url) lista.push(config.heroFoto.url);
  for (const s of config.servicos) {
    if (s.foto) lista.push(s.foto);
  }
  for (const pr of config.agenda?.profissionais ?? []) {
    if (pr.foto) lista.push(pr.foto);
  }
  for (const g of config.galeria ?? []) {
    if (g.url) lista.push(g.url);
  }
  return lista;
}

export function calcularBytesTotaisImagensSite(
  config: SiteConfig,
  tamanhosPorCaminho?: Record<string, number>,
  fotosExtras: string[] = [],
): number {
  let total = 0;
  const somarUrl = (url: string) => {
    if (DATA_IMAGE_SEGURA_REGEX.test(url)) {
      total += estimarBytesDataUrl(url);
    } else if (STORAGE_PATH_SEGURO_REGEX.test(url)) {
      total += tamanhosPorCaminho?.[url] ?? 180_000;
    }
  };

  for (const url of listarUrlsImagensConfig(config)) {
    somarUrl(url);
  }

  const fotosJaNaProjecao = new Set(
    (config.agenda?.profissionais ?? [])
      .map((pr) => pr.foto)
      .filter((u): u is string => Boolean(u)),
  );
  for (const url of fotosExtras) {
    if (!url || fotosJaNaProjecao.has(url)) continue;
    somarUrl(url);
  }

  return total;
}

export function validarLimiteTotalSiteImagens(
  config: SiteConfig,
  novoTamanhoBytes: number,
  urlSubstituida?: string | null,
  tamanhosPorCaminho?: Record<string, number>,
  fotosExtras: string[] = [],
): { valido: boolean; totalDepois: number; erro?: string } {
  const atual = calcularBytesTotaisImagensSite(config, tamanhosPorCaminho, fotosExtras);
  let descontar = 0;
  if (urlSubstituida) {
    if (DATA_IMAGE_SEGURA_REGEX.test(urlSubstituida)) {
      descontar = estimarBytesDataUrl(urlSubstituida);
    } else if (STORAGE_PATH_SEGURO_REGEX.test(urlSubstituida)) {
      descontar = tamanhosPorCaminho?.[urlSubstituida] ?? 180_000;
    }
  }
  const totalDepois = Math.max(0, atual - descontar) + novoTamanhoBytes;
  if (totalDepois > MAX_TOTAL_SITE_IMAGENS_BYTES) {
    const mbUsado = (totalDepois / (1024 * 1024)).toFixed(2);
    return {
      valido: false,
      totalDepois,
      erro: `Limite total de 2 MB de fotos por site atingido (ficaria em ${mbUsado} MB). Remova outra foto antes de enviar.`,
    };
  }
  return { valido: true, totalDepois };
}

export function resolverSrcImagemSite(valor: string | null | undefined): string | null {
  const texto = String(valor ?? '').trim();
  if (!texto) return null;
  if (ASSET_PUBLICO_SEGURO_REGEX.test(texto)) return texto;
  if (DATA_IMAGE_SEGURA_REGEX.test(texto)) return texto;
  if (STORAGE_PATH_SEGURO_REGEX.test(texto)) {
    const base = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, '');
    if (!base) return null;
    return `${base}/storage/v1/object/public/${BUCKET_IMAGENS_SITE}/${texto}`;
  }
  return null;
}

export interface ImagemProcessada {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  extensao: 'webp' | 'jpg';
  mime: 'image/webp' | 'image/jpeg';
}

function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Falha ao ler imagem processada.'));
      }
    };
    reader.onerror = () => reject(new Error('Falha ao converter imagem.'));
    reader.readAsDataURL(blob);
  });
}

async function carregarElementoImagem(
  blob: Blob,
): Promise<{ src: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      src: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({
        src: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Não foi possível decodificar a imagem. Arquivo inválido ou corrompido.'));
    };
    img.src = objectUrl;
  });
}

function canvasParaBlob(
  canvas: HTMLCanvasElement,
  mime: 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

/**
 * Valida magic bytes do arquivo, decodifica em Canvas (removendo 100% de EXIF/GPS/metadados),
 * redimensiona (1600px hero / 900px demais) e recomprime em WebP/JPEG até 250 KB.
 */
export async function processarArquivoImagemNavegador(
  arquivo: File | Blob,
  papel: 'hero' | 'padrao' = 'padrao',
): Promise<ImagemProcessada> {
  if (arquivo.size <= 0) {
    throw new Error('O arquivo selecionado está vazio.');
  }
  if (arquivo.size > MAX_ARQUIVO_UPLOAD_BYTES) {
    throw new Error('A foto original excede 15 MB. Escolha uma imagem menor.');
  }

  const headBuf = await arquivo.slice(0, 16).arrayBuffer();
  const formato = identificarFormatoImagemPorBytes(new Uint8Array(headBuf));
  if (!formato) {
    throw new Error(
      'Formato inválido pelo conteúdo do arquivo. Envie apenas JPEG, PNG ou WebP legítimos (SVG, GIF e PDF são bloqueados).',
    );
  }

  const decoded = await carregarElementoImagem(arquivo);
  try {
    const maxDim = papel === 'hero' ? 1600 : 900;
    let escala = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
    let w = Math.max(1, Math.round(decoded.width * escala));
    let h = Math.max(1, Math.round(decoded.height * escala));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Navegador sem suporte a processamento de imagem (Canvas).');
    }

    const tentarGerar = async (
      largura: number,
      altura: number,
      mime: 'image/webp' | 'image/jpeg',
      qualidade: number,
    ): Promise<Blob | null> => {
      canvas.width = largura;
      canvas.height = altura;
      ctx.clearRect(0, 0, largura, altura);
      ctx.drawImage(decoded.src, 0, 0, largura, altura);
      return canvasParaBlob(canvas, mime, qualidade);
    };

    const qualidades = [0.85, 0.74, 0.62, 0.5];
    let melhorBlob: Blob | null = null;
    let mimeUsado: 'image/webp' | 'image/jpeg' = 'image/webp';

    // Testa suporte real a WebP
    const testeWebp = await tentarGerar(w, h, 'image/webp', 0.85);
    if (!testeWebp || testeWebp.type !== 'image/webp') {
      mimeUsado = 'image/jpeg';
    }

    const escalasReducao = [1, 0.78, 0.6];
    outer: for (const fator of escalasReducao) {
      w = Math.max(1, Math.round(decoded.width * escala * fator));
      h = Math.max(1, Math.round(decoded.height * escala * fator));
      for (const q of qualidades) {
        const candidato = await tentarGerar(w, h, mimeUsado, q);
        if (candidato && candidato.size <= MAX_IMAGEM_COMPRIMIDA_BYTES) {
          melhorBlob = candidato;
          break outer;
        }
      }
    }

    if (!melhorBlob || melhorBlob.size > MAX_IMAGEM_COMPRIMIDA_BYTES) {
      throw new Error(
        'Não foi possível comprimir esta foto para até 250 KB mantendo legibilidade. Escolha outra imagem.',
      );
    }

    const dataUrl = await blobParaDataUrl(melhorBlob);
    if (!DATA_IMAGE_SEGURA_REGEX.test(dataUrl)) {
      throw new Error('Falha de validação da imagem gerada.');
    }

    return {
      blob: melhorBlob,
      dataUrl,
      width: w,
      height: h,
      bytes: melhorBlob.size,
      extensao: mimeUsado === 'image/webp' ? 'webp' : 'jpg',
      mime: mimeUsado,
    };
  } finally {
    decoded.cleanup();
  }
}

function gerarNomeAleatorioSeguro(extensao: 'webp' | 'jpg'): string {
  let rand = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    rand = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
  return `${rand}.${extensao}`;
}

export async function enviarImagemParaStorage(params: {
  siteId: string;
  processada: ImagemProcessada;
}): Promise<string> {
  if (appMode !== 'supabase' || !supabase) {
    return params.processada.dataUrl;
  }

  const pastaLimpa = params.siteId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!pastaLimpa) {
    throw new Error('Identificador de site inválido para envio da foto.');
  }

  const caminho = `${pastaLimpa}/${gerarNomeAleatorioSeguro(params.processada.extensao)}`;
  const { error } = await supabase.storage
    .from(BUCKET_IMAGENS_SITE)
    .upload(caminho, params.processada.blob, {
      contentType: params.processada.mime,
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    throw new Error('Não foi possível enviar a foto para o Storage. Verifique suas permissões de admin.');
  }

  return caminho;
}

export async function excluirImagemStorage(caminho: string | null | undefined): Promise<void> {
  if (appMode !== 'supabase' || !supabase || !caminho) return;
  if (!STORAGE_PATH_SEGURO_REGEX.test(caminho)) return;
  try {
    await supabase.storage.from(BUCKET_IMAGENS_SITE).remove([caminho]);
  } catch {
    // Não interrompe fluxo caso objeto já tenha sido removido
  }
}

export async function limparPastaImagensSiteStorage(siteId: string): Promise<void> {
  if (appMode !== 'supabase' || !supabase || !siteId) return;
  const pasta = siteId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!pasta) return;
  try {
    const { data, error } = await supabase.storage.from(BUCKET_IMAGENS_SITE).list(pasta, {
      limit: 100,
    });
    if (error || !data || data.length === 0) return;
    const arquivos = data
      .filter((item) => item.name && !item.name.endsWith('/'))
      .map((item) => `${pasta}/${item.name}`);
    if (arquivos.length > 0) {
      await supabase.storage.from(BUCKET_IMAGENS_SITE).remove(arquivos);
    }
  } catch {
    // Ignora falha silenciosa na limpeza
  }
}

export async function duplicarImagensStorageParaNovoSite(
  configOriginal: SiteConfig,
  novoSiteId: string,
): Promise<SiteConfig> {
  if (appMode !== 'supabase' || !supabase) {
    return configOriginal;
  }

  const clienteSupabase = supabase;
  const copiado = JSON.parse(JSON.stringify(configOriginal)) as SiteConfig;
  const pastaDestino = novoSiteId.replace(/[^a-zA-Z0-9_-]/g, '');
  const mapaCopias = new Map<string, string>();

  const copiarSeStorage = async (caminho: string | undefined | null): Promise<string | undefined> => {
    if (!caminho) return undefined;
    if (!STORAGE_PATH_SEGURO_REGEX.test(caminho)) return caminho;
    if (mapaCopias.has(caminho)) return mapaCopias.get(caminho);

    const ext = caminho.toLowerCase().endsWith('.jpg') || caminho.toLowerCase().endsWith('.jpeg')
      ? 'jpg'
      : 'webp';
    const novoCaminho = `${pastaDestino}/${gerarNomeAleatorioSeguro(ext)}`;

    const { error } = await clienteSupabase.storage
      .from(BUCKET_IMAGENS_SITE)
      .copy(caminho, novoCaminho);

    if (!error) {
      mapaCopias.set(caminho, novoCaminho);
      return novoCaminho;
    }
    return caminho;
  };

  if (copiado.logo?.url) {
    const nova = await copiarSeStorage(copiado.logo.url);
    if (nova) copiado.logo.url = nova;
  }
  if (copiado.heroFoto?.url) {
    const nova = await copiarSeStorage(copiado.heroFoto.url);
    if (nova) copiado.heroFoto.url = nova;
  }
  for (const s of copiado.servicos) {
    if (s.foto) {
      s.foto = await copiarSeStorage(s.foto);
    }
  }
  for (const pr of copiado.agenda?.profissionais ?? []) {
    if (pr.foto) {
      pr.foto = await copiarSeStorage(pr.foto);
    }
  }
  for (const g of copiado.galeria ?? []) {
    const nova = await copiarSeStorage(g.url);
    if (nova) g.url = nova;
  }

  return copiado;
}
