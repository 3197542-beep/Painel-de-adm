import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  criarSite as repoCriarSite,
  duplicarSite as repoDuplicarSite,
  editarSite as repoEditarSite,
  excluirSite as repoExcluirSite,
  listarSites as repoListarSites,
  publicarSite as repoPublicarSite,
} from '../data/sitesRepo';
import type { SiteGerado, SiteGeradoInput, TemplateId } from '../sites/types';
import { useAuth } from './AuthContext';
import { useClientes } from './ClientesContext';

interface SitesContextValue {
  sites: SiteGerado[];
  loading: boolean;
  error: string | null;
  contagemPorTemplate: Record<TemplateId, number>;
  templateMaisUsado: TemplateId | null;
  recarregarSites: () => Promise<void>;
  criarSite: (dados: SiteGeradoInput) => Promise<SiteGerado>;
  editarSite: (id: string, dados: Partial<SiteGeradoInput>) => Promise<SiteGerado>;
  publicarSite: (id: string, publicado: boolean) => Promise<SiteGerado>;
  duplicarSite: (id: string) => Promise<SiteGerado>;
  excluirSite: (id: string) => Promise<void>;
}

const SitesContext = createContext<SitesContextValue | undefined>(undefined);

export function SitesProvider({ children }: { children: React.ReactNode }) {
  const { mode, user, role } = useAuth();
  const { clientes } = useClientes();
  const [sites, setSites] = useState<SiteGerado[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const podeCarregar = mode === 'local' || (Boolean(user) && role === 'admin');

  const recarregarSites = useCallback(async () => {
    if (!podeCarregar) {
      setSites([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const lista = await repoListarSites();
      setSites(lista);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar os sites gerados.');
    } finally {
      setLoading(false);
    }
  }, [podeCarregar]);

  useEffect(() => {
    void recarregarSites();
  }, [recarregarSites, clientes.length]);

  const contagemPorTemplate = useMemo<Record<TemplateId, number>>(() => {
    const base: Record<TemplateId, number> = {
      barbearia: 0,
      salao: 0,
      restaurante: 0,
      clinica: 0,
      academia: 0,
      'loja-virtual': 0,
      imobiliaria: 0,
      petshop: 0,
      oficina: 0,
      confeitaria: 0,
      floricultura: 0,
      'estetica-automotiva': 0,
      'servicos-residenciais': 0,
      limpeza: 0,
      fotografo: 0,
    };
    for (const s of sites) {
      if (s.template_id in base) {
        base[s.template_id] += 1;
      }
    }
    return base;
  }, [sites]);

  const templateMaisUsado = useMemo<TemplateId | null>(() => {
    let maior = 0;
    let vencedor: TemplateId | null = null;
    (Object.entries(contagemPorTemplate) as [TemplateId, number][]).forEach(([id, total]) => {
      if (total > maior) {
        maior = total;
        vencedor = id;
      }
    });
    return maior > 0 ? vencedor : null;
  }, [contagemPorTemplate]);

  const criarSite = useCallback(async (dados: SiteGeradoInput) => {
    const novo = await repoCriarSite(dados);
    setSites((prev) => [novo, ...prev]);
    return novo;
  }, []);

  const editarSite = useCallback(async (id: string, dados: Partial<SiteGeradoInput>) => {
    const atualizado = await repoEditarSite(id, dados);
    setSites((prev) => prev.map((s) => (s.id === id ? atualizado : s)));
    return atualizado;
  }, []);

  const publicarSite = useCallback(async (id: string, publicado: boolean) => {
    const atualizado = await repoPublicarSite(id, publicado);
    setSites((prev) => prev.map((s) => (s.id === id ? atualizado : s)));
    return atualizado;
  }, []);

  const duplicarSite = useCallback(async (id: string) => {
    const copia = await repoDuplicarSite(id);
    setSites((prev) => [copia, ...prev]);
    return copia;
  }, []);

  const excluirSite = useCallback(async (id: string) => {
    await repoExcluirSite(id);
    setSites((prev) => prev.filter((s) => s.id !== id));
  }, []);

  return (
    <SitesContext.Provider
      value={{
        sites,
        loading,
        error,
        contagemPorTemplate,
        templateMaisUsado,
        recarregarSites,
        criarSite,
        editarSite,
        publicarSite,
        duplicarSite,
        excluirSite,
      }}
    >
      {children}
    </SitesContext.Provider>
  );
}

export function useSites(): SitesContextValue {
  const ctx = useContext(SitesContext);
  if (!ctx) {
    throw new Error('useSites deve ser utilizado dentro de SitesProvider');
  }
  return ctx;
}
