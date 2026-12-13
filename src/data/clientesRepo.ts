import { z } from 'zod';
import {
  buscarMunicipioLocal,
  carregarMunicipiosBrasil,
  normalizarUf,
  validarLatitudeBrasil,
  validarLongitudeBrasil,
  validarUf,
} from '../data/municipiosBr';
import {
  MAX_CIDADE_LEN,
  MAX_ENDERECO_LEN,
  MAX_NOME_LEN,
  MAX_SITE_LEN,
  MAX_VALOR_MENSAL,
  normalizarDominio,
  normalizarSiteUrl,
  obterMensagemErroSegura,
  registrarErroSeguro,
  validarSiteUrl,
  validarValorMensal,
  validarWhatsApp,
} from '../lib/metricas';
import { appMode, supabase } from '../lib/supabase';
import type {
  AssinaturaMes,
  Cliente,
  ClienteInput,
  ClienteStatus,
  SiteStatusLookup,
} from '../types/cliente';

import { removerSitesDoClienteLocal } from './sitesRepo';

const STORAGE_CLIENTES_KEY = 'visaoweb:clientes';
const STORAGE_ASSINATURAS_KEY = 'visaoweb:assinaturas';

const ClienteInputSchema = z.object({
  nome: z.string().trim().min(1).max(MAX_NOME_LEN),
  site_url: z
    .string()
    .trim()
    .min(1)
    .max(MAX_SITE_LEN)
    .refine((v) => validarSiteUrl(v), 'URL inválida'),
  whatsapp: z
    .string()
    .trim()
    .min(10)
    .max(20)
    .refine((v) => validarWhatsApp(v), 'WhatsApp inválido'),
  endereco: z.string().trim().max(MAX_ENDERECO_LEN).optional().default(''),
  cidade: z.string().trim().max(MAX_CIDADE_LEN).nullable().optional().default(null),
  uf: z
    .string()
    .trim()
    .max(2)
    .refine((v) => validarUf(v), 'UF inválida')
    .nullable()
    .optional()
    .default(null),
  latitude: z
    .number()
    .finite()
    .refine((v) => validarLatitudeBrasil(v), 'Latitude fora do Brasil')
    .nullable()
    .optional()
    .default(null),
  longitude: z
    .number()
    .finite()
    .refine((v) => validarLongitudeBrasil(v), 'Longitude fora do Brasil')
    .nullable()
    .optional()
    .default(null),
  valor_mensal: z
    .number()
    .finite()
    .min(0)
    .max(MAX_VALOR_MENSAL)
    .refine((v) => validarValorMensal(v), 'Valor inválido'),
  status: z.enum(['ativo', 'suspenso']),
});

const ClienteArmazenadoSchema = z.object({
  id: z.string().min(1).max(100),
  user_id: z.string().nullable().optional().default(null),
  nome: z.string().trim().min(1).max(MAX_NOME_LEN),
  site_url: z
    .string()
    .trim()
    .min(1)
    .max(MAX_SITE_LEN)
    .refine((v) => validarSiteUrl(v)),
  whatsapp: z
    .string()
    .trim()
    .min(10)
    .max(20)
    .refine((v) => validarWhatsApp(v)),
  endereco: z.string().max(MAX_ENDERECO_LEN).optional().default(''),
  cidade: z.string().max(MAX_CIDADE_LEN).nullable().optional().default(null),
  uf: z.string().max(2).nullable().optional().default(null),
  latitude: z.coerce.number().finite().nullable().optional().default(null),
  longitude: z.coerce.number().finite().nullable().optional().default(null),
  valor_mensal: z.coerce.number().finite().min(0).max(MAX_VALOR_MENSAL),
  status: z.enum(['ativo', 'suspenso']),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
});

const AssinaturaArmazenadaSchema = z.object({
  id: z.string().min(1).max(100),
  cliente_id: z.string().min(1).max(100),
  mes: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  valor: z.coerce.number().finite().min(0).max(MAX_VALOR_MENSAL),
  pago: z.boolean(),
  created_at: z.string().min(1),
});

function gerarIdLocal(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function lerListaValidadaLocal<T>(chave: string, schema: z.ZodType<T>): T[] {
  try {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return [];
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return [];

    // Valida item a item: descarta entradas adulteradas ou corrompidas sem quebrar o app
    const validos: T[] = [];
    for (const item of parsed) {
      const res = schema.safeParse(item);
      if (res.success) {
        validos.push(res.data);
      } else {
        registrarErroSeguro('localStorage_item_invalido', res.error);
      }
    }
    return validos;
  } catch (err) {
    registrarErroSeguro('localStorage_corrompido', err);
    return [];
  }
}

function salvarJsonLocal<T>(chave: string, dados: T[]): void {
  try {
    localStorage.setItem(chave, JSON.stringify(dados));
  } catch (err) {
    throw new Error(
      obterMensagemErroSegura(err, 'Não foi possível salvar os dados no navegador.'),
    );
  }
}

function normalizarCoordenada(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function normalizarCampoTextoOpcional(val: string | null | undefined): string | null {
  const limpo = (val ?? '').trim();
  return limpo ? limpo : null;
}

function validarDadosEntrada(dados: ClienteInput): ClienteInput {
  const ufRaw = (dados.uf ?? '').trim().toUpperCase();
  if (ufRaw && !validarUf(ufRaw)) {
    throw new Error('UF inválida. Selecione uma sigla de estado brasileiro.');
  }

  const lat = normalizarCoordenada(dados.latitude);
  const lng = normalizarCoordenada(dados.longitude);
  if (lat !== null && !validarLatitudeBrasil(lat)) {
    throw new Error('Latitude fora da faixa permitida para o Brasil (-35 a 6).');
  }
  if (lng !== null && !validarLongitudeBrasil(lng)) {
    throw new Error('Longitude fora da faixa permitida para o Brasil (-75 a -33).');
  }

  const normalizado: ClienteInput = {
    nome: dados.nome.trim(),
    site_url: normalizarSiteUrl(dados.site_url),
    whatsapp: dados.whatsapp.trim(),
    endereco: (dados.endereco ?? '').trim(),
    cidade: normalizarCampoTextoOpcional(dados.cidade),
    uf: normalizarUf(ufRaw) || null,
    latitude: lat,
    longitude: lng,
    valor_mensal: Math.round((Number(dados.valor_mensal) || 0) * 100) / 100,
    status: dados.status === 'suspenso' ? 'suspenso' : 'ativo',
  };

  const parsed = ClienteInputSchema.safeParse(normalizado);
  if (!parsed.success) {
    throw new Error('Dados inválidos. Verifique os campos obrigatórios e limites permitidos.');
  }

  return parsed.data;
}

export async function listarClientes(): Promise<Cliente[]> {
  if (appMode === 'local') {
    const lista = lerListaValidadaLocal(STORAGE_CLIENTES_KEY, ClienteArmazenadoSchema).map(
      (item) => ({
        ...item,
        cidade: normalizarCampoTextoOpcional(item.cidade),
        uf: normalizarUf(item.uf) || null,
        latitude: normalizarCoordenada(item.latitude),
        longitude: normalizarCoordenada(item.longitude),
        site_url: normalizarSiteUrl(item.site_url),
      }),
    );
    return lista.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase
    .from('clientes')
    .select('id, user_id, nome, site_url, whatsapp, endereco, cidade, uf, latitude, longitude, valor_mensal, status, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível carregar os clientes. Tente novamente.'),
    );
  }

  const validos: Cliente[] = [];
  for (const row of data ?? []) {
    const parsed = ClienteArmazenadoSchema.safeParse(row);
    if (parsed.success) {
      validos.push({
        ...parsed.data,
        cidade: normalizarCampoTextoOpcional(parsed.data.cidade),
        uf: normalizarUf(parsed.data.uf) || null,
        latitude: normalizarCoordenada(parsed.data.latitude),
        longitude: normalizarCoordenada(parsed.data.longitude),
        site_url: normalizarSiteUrl(parsed.data.site_url),
      });
    }
  }
  return validos;
}

export async function criarCliente(dados: ClienteInput): Promise<Cliente> {
  const limpo = validarDadosEntrada(dados);
  if (limpo.cidade && (limpo.latitude === null || limpo.longitude === null)) {
    await carregarMunicipiosBrasil();
    const match = buscarMunicipioLocal(limpo.cidade, limpo.uf);
    if (match) {
      limpo.latitude = match.lat;
      limpo.longitude = match.lon;
      if (!limpo.uf) limpo.uf = match.uf;
    }
  }
  const agora = new Date().toISOString();

  if (appMode === 'local') {
    const atuais = lerListaValidadaLocal(STORAGE_CLIENTES_KEY, ClienteArmazenadoSchema);
    const novo: Cliente = {
      id: gerarIdLocal(),
      user_id: null,
      nome: limpo.nome,
      site_url: limpo.site_url,
      whatsapp: limpo.whatsapp,
      endereco: limpo.endereco ?? '',
      cidade: normalizarCampoTextoOpcional(limpo.cidade),
      uf: normalizarUf(limpo.uf) || null,
      latitude: normalizarCoordenada(limpo.latitude),
      longitude: normalizarCoordenada(limpo.longitude),
      valor_mensal: limpo.valor_mensal,
      status: limpo.status,
      created_at: agora,
      updated_at: agora,
    };
    salvarJsonLocal(STORAGE_CLIENTES_KEY, [novo, ...atuais]);
    return novo;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error('Sua sessão expirou. Faça login novamente.');
  }

  const { data, error } = await supabase
    .from('clientes')
    .insert({
      user_id: userData.user.id,
      nome: limpo.nome,
      site_url: limpo.site_url,
      whatsapp: limpo.whatsapp,
      endereco: limpo.endereco ?? '',
      cidade: normalizarCampoTextoOpcional(limpo.cidade),
      uf: normalizarUf(limpo.uf) || null,
      latitude: normalizarCoordenada(limpo.latitude),
      longitude: normalizarCoordenada(limpo.longitude),
      valor_mensal: limpo.valor_mensal,
      status: limpo.status,
    })
    .select('id, user_id, nome, site_url, whatsapp, endereco, cidade, uf, latitude, longitude, valor_mensal, status, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível cadastrar o cliente. Verifique suas permissões.'),
    );
  }

  const parsed = ClienteArmazenadoSchema.parse(data);
  return {
    ...parsed,
    cidade: normalizarCampoTextoOpcional(parsed.cidade),
    uf: normalizarUf(parsed.uf) || null,
    latitude: normalizarCoordenada(parsed.latitude),
    longitude: normalizarCoordenada(parsed.longitude),
    site_url: normalizarSiteUrl(parsed.site_url),
  };
}

export async function editarCliente(
  id: string,
  dados: Partial<ClienteInput>,
): Promise<Cliente> {
  const atualizacoes: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (dados.nome !== undefined) {
    const nome = dados.nome.trim();
    if (!nome || nome.length > MAX_NOME_LEN) {
      throw new Error(`Nome deve ter entre 1 e ${MAX_NOME_LEN} caracteres.`);
    }
    atualizacoes.nome = nome;
  }
  if (dados.site_url !== undefined) {
    if (!validarSiteUrl(dados.site_url)) {
      throw new Error('URL do site inválida. Use apenas domínios HTTP ou HTTPS.');
    }
    atualizacoes.site_url = normalizarSiteUrl(dados.site_url);
  }
  if (dados.whatsapp !== undefined) {
    if (!validarWhatsApp(dados.whatsapp)) {
      throw new Error('WhatsApp inválido. Informe 10 ou 11 dígitos.');
    }
    atualizacoes.whatsapp = dados.whatsapp.trim();
  }
  if (dados.endereco !== undefined) {
    const endereco = dados.endereco.trim();
    if (endereco.length > MAX_ENDERECO_LEN) {
      throw new Error(`Endereço deve ter no máximo ${MAX_ENDERECO_LEN} caracteres.`);
    }
    atualizacoes.endereco = endereco;
  }
  if (dados.cidade !== undefined) {
    const cidade = normalizarCampoTextoOpcional(dados.cidade);
    if (cidade && cidade.length > MAX_CIDADE_LEN) {
      throw new Error(`Cidade deve ter no máximo ${MAX_CIDADE_LEN} caracteres.`);
    }
    atualizacoes.cidade = cidade;
  }
  if (dados.uf !== undefined) {
    const ufRaw = (dados.uf ?? '').trim().toUpperCase();
    if (!validarUf(ufRaw)) {
      throw new Error('UF inválida.');
    }
    atualizacoes.uf = normalizarUf(ufRaw) || null;
  }
  if (dados.latitude !== undefined) {
    const lat = normalizarCoordenada(dados.latitude);
    if (lat !== null && !validarLatitudeBrasil(lat)) {
      throw new Error('Latitude fora da faixa permitida para o Brasil (-35 a 6).');
    }
    atualizacoes.latitude = lat;
  }
  if (dados.longitude !== undefined) {
    const lng = normalizarCoordenada(dados.longitude);
    if (lng !== null && !validarLongitudeBrasil(lng)) {
      throw new Error('Longitude fora da faixa permitida para o Brasil (-75 a -33).');
    }
    atualizacoes.longitude = lng;
  }
  if (dados.valor_mensal !== undefined) {
    const valor = Math.round(Number(dados.valor_mensal) * 100) / 100;
    if (!validarValorMensal(valor)) {
      throw new Error('Valor mensal deve estar entre R$ 0,00 e R$ 1.000.000,00.');
    }
    atualizacoes.valor_mensal = valor;
  }
  if (dados.status !== undefined) {
    if (dados.status !== 'ativo' && dados.status !== 'suspenso') {
      throw new Error('Status inválido.');
    }
    atualizacoes.status = dados.status;
  }

  if (typeof atualizacoes.cidade === 'string' && atualizacoes.latitude === undefined) {
    await carregarMunicipiosBrasil();
    const match = buscarMunicipioLocal(
      atualizacoes.cidade,
      typeof atualizacoes.uf === 'string' ? atualizacoes.uf : undefined,
    );
    if (match) {
      atualizacoes.latitude = match.lat;
      atualizacoes.longitude = match.lon;
      if (atualizacoes.uf === undefined) {
        atualizacoes.uf = match.uf;
      }
    }
  }

  if (appMode === 'local') {
    const atuais = lerListaValidadaLocal(STORAGE_CLIENTES_KEY, ClienteArmazenadoSchema);
    const indice = atuais.findIndex((c) => c.id === id);
    if (indice === -1) {
      throw new Error('Cliente não encontrado.');
    }
    const atual = atuais[indice];
    const atualizado = {
      ...atual,
      ...(atualizacoes as Partial<Cliente>),
      cidade:
        atualizacoes.cidade !== undefined
          ? normalizarCampoTextoOpcional(atualizacoes.cidade as string | null)
          : normalizarCampoTextoOpcional(atual.cidade),
      uf:
        atualizacoes.uf !== undefined
          ? normalizarUf(atualizacoes.uf as string | null) || null
          : normalizarUf(atual.uf) || null,
      latitude:
        atualizacoes.latitude !== undefined
          ? normalizarCoordenada(atualizacoes.latitude)
          : normalizarCoordenada(atual.latitude),
      longitude:
        atualizacoes.longitude !== undefined
          ? normalizarCoordenada(atualizacoes.longitude)
          : normalizarCoordenada(atual.longitude),
      updated_at: new Date().toISOString(),
    };
    const proximos = [...atuais];
    proximos[indice] = atualizado;
    salvarJsonLocal(STORAGE_CLIENTES_KEY, proximos);
    return atualizado;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase
    .from('clientes')
    .update(atualizacoes)
    .eq('id', id)
    .select('id, user_id, nome, site_url, whatsapp, endereco, cidade, uf, latitude, longitude, valor_mensal, status, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível atualizar o cliente. Verifique suas permissões.'),
    );
  }

  const parsed = ClienteArmazenadoSchema.parse(data);
  return {
    ...parsed,
    cidade: normalizarCampoTextoOpcional(parsed.cidade),
    uf: normalizarUf(parsed.uf) || null,
    latitude: normalizarCoordenada(parsed.latitude),
    longitude: normalizarCoordenada(parsed.longitude),
    site_url: normalizarSiteUrl(parsed.site_url),
  };
}

export async function alterarStatus(id: string, status: ClienteStatus): Promise<Cliente> {
  return editarCliente(id, { status });
}

export async function excluirCliente(id: string): Promise<void> {
  if (appMode === 'local') {
    const atuais = lerListaValidadaLocal(STORAGE_CLIENTES_KEY, ClienteArmazenadoSchema);
    salvarJsonLocal(
      STORAGE_CLIENTES_KEY,
      atuais.filter((c) => c.id !== id),
    );

    const assinaturas = lerListaValidadaLocal(STORAGE_ASSINATURAS_KEY, AssinaturaArmazenadaSchema);
    salvarJsonLocal(
      STORAGE_ASSINATURAS_KEY,
      assinaturas.filter((a) => a.cliente_id !== id),
    );

    removerSitesDoClienteLocal(id);
    return;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { error } = await supabase.from('clientes').delete().eq('id', id);
  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível excluir o cliente. Verifique suas permissões.'),
    );
  }
}

export async function listarAssinaturasMes(mes: string): Promise<AssinaturaMes[]> {
  if (appMode === 'local') {
    const todas = lerListaValidadaLocal(STORAGE_ASSINATURAS_KEY, AssinaturaArmazenadaSchema);
    return todas.filter((a) => a.mes === mes);
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase
    .from('assinaturas')
    .select('id, cliente_id, mes, valor, pago, created_at')
    .eq('mes', mes);

  if (error) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível carregar as assinaturas do mês.'),
    );
  }

  const validas: AssinaturaMes[] = [];
  for (const row of data ?? []) {
    const parsed = AssinaturaArmazenadaSchema.safeParse(row);
    if (parsed.success) validas.push(parsed.data);
  }
  return validas;
}

export async function definirPagamentoMes(
  clienteId: string,
  mes: string,
  valor: number,
  pago: boolean,
): Promise<AssinaturaMes> {
  const valorSeguro = Math.round((Number(valor) || 0) * 100) / 100;
  if (!validarValorMensal(valorSeguro)) {
    throw new Error('Valor inválido para assinatura.');
  }

  if (appMode === 'local') {
    const todas = lerListaValidadaLocal(STORAGE_ASSINATURAS_KEY, AssinaturaArmazenadaSchema);
    const idx = todas.findIndex((a) => a.cliente_id === clienteId && a.mes === mes);

    if (idx !== -1) {
      const atualizado: AssinaturaMes = {
        ...todas[idx],
        valor: valorSeguro,
        pago: Boolean(pago),
      };
      const proximas = [...todas];
      proximas[idx] = atualizado;
      salvarJsonLocal(STORAGE_ASSINATURAS_KEY, proximas);
      return atualizado;
    }

    const novo: AssinaturaMes = {
      id: gerarIdLocal(),
      cliente_id: clienteId,
      mes,
      valor: valorSeguro,
      pago: Boolean(pago),
      created_at: new Date().toISOString(),
    };
    salvarJsonLocal(STORAGE_ASSINATURAS_KEY, [...todas, novo]);
    return novo;
  }

  if (!supabase) {
    throw new Error('Serviço indisponível no momento.');
  }

  const { data, error } = await supabase
    .from('assinaturas')
    .upsert(
      {
        cliente_id: clienteId,
        mes,
        valor: valorSeguro,
        pago: Boolean(pago),
      },
      { onConflict: 'cliente_id,mes' },
    )
    .select('id, cliente_id, mes, valor, pago, created_at')
    .single();

  if (error || !data) {
    throw new Error(
      obterMensagemErroSegura(error, 'Não foi possível atualizar o pagamento da assinatura.'),
    );
  }

  return AssinaturaArmazenadaSchema.parse(data);
}

export async function verificarStatusSite(
  dominio: string,
): Promise<{ status: SiteStatusLookup; erro?: string }> {
  const alvo = normalizarDominio(dominio);
  if (!alvo || alvo.length > MAX_SITE_LEN) {
    return { status: 'nao_encontrado' };
  }

  if (appMode === 'local') {
    const lista = lerListaValidadaLocal(STORAGE_CLIENTES_KEY, ClienteArmazenadoSchema);
    const encontrado = lista.find((c) => normalizarDominio(c.site_url) === alvo);
    if (!encontrado) {
      return { status: 'nao_encontrado' };
    }
    return { status: encontrado.status };
  }

  if (!supabase) {
    return { status: 'nao_encontrado' };
  }

  const { data, error } = await supabase.rpc('get_site_status', {
    _site_url: alvo,
  });

  if (error) {
    return {
      status: 'nao_encontrado',
      erro: obterMensagemErroSegura(error, 'Não foi possível consultar o status no momento.'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  const statusRetornado = rows[0]?.status as string | null | undefined;

  if (statusRetornado === 'ativo' || statusRetornado === 'suspenso') {
    return { status: statusRetornado };
  }

  return { status: 'nao_encontrado' };
}

export function limparDadosLocais(): void {
  try {
    localStorage.removeItem(STORAGE_CLIENTES_KEY);
    localStorage.removeItem(STORAGE_ASSINATURAS_KEY);
    localStorage.removeItem('visaoweb:sites');
  } catch (err) {
    throw new Error(
      obterMensagemErroSegura(err, 'Não foi possível limpar os dados locais.'),
    );
  }
}
