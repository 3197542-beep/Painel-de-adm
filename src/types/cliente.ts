export type ClienteStatus = 'ativo' | 'suspenso';

export type AppMode = 'local' | 'supabase' | 'nao-configurado';

export type AppRole = 'admin' | 'client';

export type SiteStatusLookup = 'ativo' | 'suspenso' | 'nao_encontrado';

export interface Cliente {
  id: string;
  user_id: string | null;
  nome: string;
  site_url: string;
  whatsapp: string;
  endereco: string;
  cidade?: string | null;
  uf?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  valor_mensal: number;
  status: ClienteStatus;
  created_at: string;
  updated_at: string;
}

export interface ClienteInput {
  nome: string;
  site_url: string;
  whatsapp: string;
  endereco?: string;
  cidade?: string | null;
  uf?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  valor_mensal: number;
  status: ClienteStatus;
}

export interface AssinaturaMes {
  id: string;
  cliente_id: string;
  mes: string; // YYYY-MM-01
  valor: number;
  pago: boolean;
  created_at: string;
}
