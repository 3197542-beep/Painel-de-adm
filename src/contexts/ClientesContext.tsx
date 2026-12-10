import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  alterarStatus as repoAlterarStatus,
  criarCliente as repoCriarCliente,
  definirPagamentoMes as repoDefinirPagamentoMes,
  editarCliente as repoEditarCliente,
  excluirCliente as repoExcluirCliente,
  limparDadosLocais as repoLimparDadosLocais,
  listarAssinaturasMes as repoListarAssinaturasMes,
  listarClientes as repoListarClientes,
} from '../data/clientesRepo';
import { calcularMetricas, mesAtualISO, type MetricasResumo } from '../lib/metricas';
import type { AssinaturaMes, Cliente, ClienteInput, ClienteStatus } from '../types/cliente';
import { useAuth } from './AuthContext';

interface ClientesContextValue {
  clientes: Cliente[];
  assinaturasMes: AssinaturaMes[];
  mesAtual: string;
  metricas: MetricasResumo;
  loading: boolean;
  error: string | null;
  successMessage: string | null;
  clearMessages: () => void;
  recarregar: () => Promise<void>;
  criarCliente: (dados: ClienteInput) => Promise<Cliente>;
  editarCliente: (id: string, dados: Partial<ClienteInput>) => Promise<Cliente>;
  alterarStatus: (id: string, status: ClienteStatus) => Promise<Cliente>;
  excluirCliente: (id: string) => Promise<void>;
  marcarPagamentoMes: (clienteId: string, valor: number, pago: boolean) => Promise<void>;
  limparDadosLocais: () => Promise<void>;
}

const ClientesContext = createContext<ClientesContextValue | undefined>(undefined);

export function ClientesProvider({ children }: { children: React.ReactNode }) {
  const { mode, user, role } = useAuth();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [assinaturasMes, setAssinaturasMes] = useState<AssinaturaMes[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const mesAtual = useMemo(() => mesAtualISO(), []);

  const showSuccess = useCallback((msg: string) => {
    setSuccessMessage(msg);
  }, []);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const clearMessages = useCallback(() => {
    setError(null);
    setSuccessMessage(null);
  }, []);

  const podeCarregar = mode === 'local' || (Boolean(user) && role === 'admin');

  const recarregar = useCallback(async () => {
    if (!podeCarregar) {
      setClientes([]);
      setAssinaturasMes([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [listaClientes, listaAssinaturas] = await Promise.all([
        repoListarClientes(),
        repoListarAssinaturasMes(mesAtual),
      ]);
      setClientes(listaClientes);
      setAssinaturasMes(listaAssinaturas);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar os dados.');
    } finally {
      setLoading(false);
    }
  }, [mesAtual, podeCarregar]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const metricas = useMemo(() => calcularMetricas(clientes), [clientes]);

  const criarCliente = useCallback(
    async (dados: ClienteInput): Promise<Cliente> => {
      const novo = await repoCriarCliente(dados);
      setClientes((prev) => [novo, ...prev]);
      showSuccess(`Cliente "${novo.nome}" cadastrado com sucesso!`);
      return novo;
    },
    [showSuccess],
  );

  const editarCliente = useCallback(
    async (id: string, dados: Partial<ClienteInput>): Promise<Cliente> => {
      const atualizado = await repoEditarCliente(id, dados);
      setClientes((prev) => prev.map((c) => (c.id === id ? atualizado : c)));
      showSuccess(`Cliente "${atualizado.nome}" atualizado com sucesso!`);
      return atualizado;
    },
    [showSuccess],
  );

  const alterarStatus = useCallback(
    async (id: string, status: ClienteStatus): Promise<Cliente> => {
      const atualizado = await repoAlterarStatus(id, status);
      setClientes((prev) => prev.map((c) => (c.id === id ? atualizado : c)));
      showSuccess(
        status === 'ativo'
          ? `Site "${atualizado.nome}" reativado com sucesso!`
          : `Site "${atualizado.nome}" suspenso com sucesso!`,
      );
      return atualizado;
    },
    [showSuccess],
  );

  const excluirCliente = useCallback(
    async (id: string): Promise<void> => {
      await repoExcluirCliente(id);
      setClientes((prev) => prev.filter((c) => c.id !== id));
      setAssinaturasMes((prev) => prev.filter((a) => a.cliente_id !== id));
      showSuccess('Cliente excluído com sucesso.');
    },
    [showSuccess],
  );

  const marcarPagamentoMes = useCallback(
    async (clienteId: string, valor: number, pago: boolean): Promise<void> => {
      const registro = await repoDefinirPagamentoMes(clienteId, mesAtual, valor, pago);
      setAssinaturasMes((prev) => {
        const existe = prev.some((a) => a.cliente_id === clienteId && a.mes === mesAtual);
        if (existe) {
          return prev.map((a) =>
            a.cliente_id === clienteId && a.mes === mesAtual ? registro : a,
          );
        }
        return [...prev, registro];
      });
      showSuccess(pago ? 'Pagamento do mês marcado como Pago.' : 'Pagamento marcado como Pendente.');
    },
    [mesAtual, showSuccess],
  );

  const limparDadosLocais = useCallback(async (): Promise<void> => {
    repoLimparDadosLocais();
    setClientes([]);
    setAssinaturasMes([]);
    showSuccess('Dados locais apagados com sucesso.');
  }, [showSuccess]);

  return (
    <ClientesContext.Provider
      value={{
        clientes,
        assinaturasMes,
        mesAtual,
        metricas,
        loading,
        error,
        successMessage,
        clearMessages,
        recarregar,
        criarCliente,
        editarCliente,
        alterarStatus,
        excluirCliente,
        marcarPagamentoMes,
        limparDadosLocais,
      }}
    >
      {children}
    </ClientesContext.Provider>
  );
}

export function useClientes(): ClientesContextValue {
  const ctx = useContext(ClientesContext);
  if (!ctx) {
    throw new Error('useClientes deve ser utilizado dentro de ClientesProvider');
  }
  return ctx;
}
