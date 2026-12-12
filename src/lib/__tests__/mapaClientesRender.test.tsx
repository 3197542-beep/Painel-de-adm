import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../../components/ProtectedRoute';
import * as AuthModule from '../../contexts/AuthContext';
import { ClientesProvider } from '../../contexts/ClientesContext';
import { MapaClientesPage } from '../../pages/MapaClientesPage';
import type { Cliente } from '../../types/cliente';

function criarMemoryStorage(seed: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(seed));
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

describe('Renderização SSR e Proteção de Rota do Mapa de Clientes', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    const agora = new Date().toISOString();
    const clientes: Cliente[] = [
      {
        id: 'r1',
        user_id: null,
        nome: 'Barbearia Urucânia',
        site_url: 'https://urucania.com.br',
        whatsapp: '(31) 99999-1111',
        endereco: '',
        cidade: 'Urucânia',
        uf: 'MG',
        valor_mensal: 80,
        status: 'ativo',
        created_at: agora,
        updated_at: agora,
      },
      {
        id: 'r2',
        user_id: null,
        nome: 'Restaurante Rio Casca',
        site_url: 'https://riocasca.com.br',
        whatsapp: '(31) 99999-2222',
        endereco: '',
        cidade: 'Rio Casca',
        uf: 'MG',
        valor_mensal: 200,
        status: 'ativo',
        created_at: agora,
        updated_at: agora,
      },
      {
        id: 'r3',
        user_id: null,
        nome: 'Clínica Oratórios',
        site_url: 'https://oratorios.com.br',
        whatsapp: '(31) 99999-3333',
        endereco: '',
        cidade: 'Oratórios',
        uf: 'MG',
        valor_mensal: 400,
        status: 'ativo',
        created_at: agora,
        updated_at: agora,
      },
      {
        id: 'r4',
        user_id: null,
        nome: 'Estúdio BH',
        site_url: 'https://estudiobh.com.br',
        whatsapp: '(31) 99999-4444',
        endereco: '',
        cidade: 'Belo Horizonte',
        uf: 'MG',
        valor_mensal: 180,
        status: 'suspenso',
        created_at: agora,
        updated_at: agora,
      },
      {
        id: 'r5',
        user_id: null,
        nome: 'Oficina Paulista',
        site_url: 'https://oficinasp.com.br',
        whatsapp: '(11) 99999-5555',
        endereco: '',
        cidade: 'São Paulo',
        uf: 'SP',
        valor_mensal: 220,
        status: 'ativo',
        created_at: agora,
        updated_at: agora,
      },
    ];

    Object.defineProperty(globalThis, 'localStorage', {
      value: criarMemoryStorage({
        'visaoweb:clientes': JSON.stringify(clientes),
      }),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('renderiza MapaClientesPage com controles novos, Jequeri como sede padrão e sem URLs externas', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/mapa-clientes']}>
        <AuthModule.AuthProvider>
          <ClientesProvider>
            <MapaClientesPage
              onAddCliente={() => undefined}
              onEditCliente={() => undefined}
            />
          </ClientesProvider>
        </AuthModule.AuthProvider>
      </MemoryRouter>,
    );

    expect(html).toContain('Mapa de Clientes');
    expect(html).toContain('Rotas Ativas');
    expect(html).toContain('Legenda');
    expect(html).toContain('Achar');
    expect(html).toContain('Ver todos');
    expect(html).toContain('Centralizar em Jequeri');
    expect(html).toContain('Modo terreno');
    expect(html).toContain('Em breve');
    expect(html).toContain('data-testid="mapa-sede-empresa"');

    expect(html.toLowerCase()).not.toContain('vision empire');
    expect(html.toLowerCase()).not.toContain('conquistas');
    expect(html.toLowerCase()).not.toContain('recompensas');
    expect(html.toLowerCase()).not.toContain('animatemotion');
    const htmlSemXmlns = html.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    expect(htmlSemXmlns).not.toMatch(/https?:\/\//i);
  });

  it('mostra 404 genérico em /mapa-clientes quando usuário não é admin no modo Supabase', () => {
    vi.spyOn(AuthModule, 'useAuth').mockReturnValue({
      mode: 'supabase',
      isConfigured: true,
      session: null,
      user: null,
      role: 'client',
      loading: false,
      authError: null,
      failedAttempts: 0,
      lockoutUntil: null,
      signIn: async () => ({ error: null }),
      signUp: async () => ({ error: null }),
      signOut: async () => undefined,
      refreshAuth: async () => undefined,
    });

    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/mapa-clientes']}>
        <Routes>
          <Route
            path="/mapa-clientes"
            element={
              <ProtectedRoute notFoundOnNonAdmin>
                <div>CONTEUDO_SECRETO_MAPA</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(html).toContain('404');
    expect(html).toContain('Página não encontrada');
    expect(html).not.toContain('CONTEUDO_SECRETO_MAPA');
  });
});
