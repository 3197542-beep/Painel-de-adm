import type { AppMode } from '../types/cliente';

export interface EntradaModoApp {
  /** true em build de produção (import.meta.env.PROD). */
  prod: boolean;
  /** VITE_MODO_LOCAL === 'true' (opt-in explícito, só para desenvolvimento). */
  modoLocalFlag: boolean;
  /** VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY presentes e URL válida. */
  supabaseConfigurado: boolean;
}

/**
 * Decisão do modo do app — FAIL-CLOSED.
 *
 * Antes, sem variáveis do Supabase o app caía em modo 'local' e o painel
 * abria como admin sem login (fail-open crítico: bastava a Vercel perder as
 * variáveis para o painel ficar aberto).
 *
 * Regras:
 * - Supabase configurado => 'supabase' (produção e desenvolvimento).
 * - Sem Supabase, modo 'local' (sem login, dados no navegador) SÓ em
 *   desenvolvimento E com opt-in explícito VITE_MODO_LOCAL=true.
 * - Qualquer outro caso (produção sem variáveis, dev sem flag) =>
 *   'nao-configurado': nenhuma rota libera acesso.
 */
export function decidirModoApp({
  prod,
  modoLocalFlag,
  supabaseConfigurado,
}: EntradaModoApp): AppMode {
  if (supabaseConfigurado) return 'supabase';
  if (!prod && modoLocalFlag) return 'local';
  return 'nao-configurado';
}
