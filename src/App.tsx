import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ClienteModal } from './components/ClienteModal';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ClientesProvider, useClientes } from './contexts/ClientesContext';
import { AssinaturasPage } from './pages/AssinaturasPage';
import { ClientSiteGatePage } from './pages/ClientSiteGatePage';
import { ClientesPage } from './pages/ClientesPage';
import { ConfiguracoesPage } from './pages/ConfiguracoesPage';
import { DashboardPage } from './pages/DashboardPage';
import { FinanceiroPage } from './pages/FinanceiroPage';
import { LoginPage } from './pages/LoginPage';
import { MeusAppsPage } from './pages/MeusAppsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RelatoriosPage } from './pages/RelatoriosPage';
import { SitesPage } from './pages/SitesPage';
import { SuportePage } from './pages/SuportePage';
import type { Cliente, ClienteInput } from './types/cliente';

function AdminWorkspace() {
  const { criarCliente, editarCliente } = useClientes();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);

  const openNewCliente = () => {
    setEditingCliente(null);
    setModalOpen(true);
  };

  const openEditCliente = (cliente: Cliente) => {
    setEditingCliente(cliente);
    setModalOpen(true);
  };

  const handleSaveCliente = async (dados: ClienteInput) => {
    if (editingCliente) {
      await editarCliente(editingCliente.id, dados);
    } else {
      await criarCliente(dados);
    }
  };

  return (
    <Layout onAddCliente={openNewCliente}>
      <Routes>
        <Route
          path="/"
          element={
            <DashboardPage
              onAddCliente={openNewCliente}
              onEditCliente={openEditCliente}
            />
          }
        />
        <Route
          path="/clientes"
          element={
            <ClientesPage
              onAddCliente={openNewCliente}
              onEditCliente={openEditCliente}
            />
          }
        />
        <Route path="/sites" element={<SitesPage />} />
        <Route path="/financeiro" element={<FinanceiroPage />} />
        <Route path="/relatorios" element={<RelatoriosPage />} />
        <Route path="/assinaturas" element={<AssinaturasPage />} />
        <Route path="/meus-apps" element={<MeusAppsPage />} />
        <Route path="/suporte" element={<SuportePage />} />
        <Route path="/configuracoes" element={<ConfiguracoesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>

      <ClienteModal
        open={modalOpen}
        initialData={editingCliente}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveCliente}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ClientesProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/site" element={<ClientSiteGatePage />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AdminWorkspace />
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </ClientesProvider>
    </AuthProvider>
  );
}
