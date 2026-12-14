import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppMode } from '../types/cliente';
import { decidirModoApp } from './modoApp';

const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  isValidHttpUrl(supabaseUrl);

// URL e chave anon são públicas por design (vão no bundle); exportadas para a
// reautenticação criar um cliente efêmero sem tocar na sessão principal.
export const supabaseUrlPublica = supabaseUrl;
export const supabaseAnonKeyPublica = supabaseAnonKey;

/**
 * FAIL-CLOSED: sem Supabase configurado, o modo local (painel aberto como
 * admin, dados no navegador) só existe em desenvolvimento com opt-in
 * explícito VITE_MODO_LOCAL=true. Em produção sem variáveis o app entra em
 * 'nao-configurado' e nenhuma rota libera acesso (ver lib/modoApp.ts).
 *
 * MODE === 'test' (vitest) conta como opt-in do modo local: os testes
 * automatizados rodam contra os repositórios locais. Um build de produção
 * nunca tem MODE 'test' e PROD é sempre true nele, então isso não abre
 * brecha em produção.
 */
export const appMode: AppMode = decidirModoApp({
  prod: Boolean(import.meta.env?.PROD),
  modoLocalFlag:
    import.meta.env?.VITE_MODO_LOCAL === 'true' || import.meta.env?.MODE === 'test',
  supabaseConfigurado: isSupabaseConfigured,
});

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
