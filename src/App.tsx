import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ClienteModal } from './components/ClienteModal';
import { ConfiguracaoAusente } from './components/ConfiguracaoAusente';
import { ReauthProvider } from './components/ReauthModal';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ClientesProvider, useClientes } from './contexts/ClientesContext';
import { SitesProvider } from './contexts/SitesContext';
import { AssinaturasPage } from './pages/AssinaturasPage';
import { ClientSiteGatePage } from './pages/ClientSiteGatePage';
import { ClientesPage } from './pages/ClientesPage';
import { ConfiguracoesPage } from './pages/ConfiguracoesPage';
import { DashboardPage } from './pages/DashboardPage';
import { DonoPainelPage } from './pages/DonoPainelPage';
import { FinanceiroPage } from './pages/FinanceiroPage';
import { LoginPage } from './pages/LoginPage';
import { MapaClientesPage } from './pages/MapaClientesPage';
import { MeusAppsPage } from './pages/MeusAppsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PublicSitePage } from './pages/PublicSitePage';
import { RedefinirSenhaPage } from './pages/RedefinirSenhaPage';
import { RelatoriosPage } from './pages/RelatoriosPage';
import { SegurancaPage } from './pages/SegurancaPage';
import { SitesPage } from './pages/SitesPage';
import { SuportePage } from './pages/SuportePage';
import { GeradorAgendaPage } from './pages/gerador/GeradorAgendaPage';
import { GeradorCriarSitePage } from './pages/gerador/GeradorCriarSitePage';
import { GeradorEmBrevePage } from './pages/gerador/GeradorEmBrevePage';
import { GeradorInicioPage } from './pages/gerador/GeradorInicioPage';
import { GeradorMeusSitesPage } from './pages/gerador/GeradorMeusSitesPage';
import { GeradorProfissionaisPage } from './pages/gerador/GeradorProfissionaisPage';
import { GeradorTemplatesPage } from './pages/gerador/GeradorTemplatesPage';
import { appMode } from './lib/supabase';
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
        <Route
          path="/mapa-clientes"
          element={
            <MapaClientesPage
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
        <Route path="/seguranca" element={<SegurancaPage />} />

        {/* Módulo Gerador de Sites */}
        <Route path="/gerador" element={<GeradorInicioPage />} />
        <Route path="/gerador/meus-sites" element={<GeradorMeusSitesPage />} />
        <Route path="/gerador/agenda" element={<GeradorAgendaPage />} />
        <Route path="/gerador/agenda/:siteId" element={<GeradorAgendaPage />} />
        <Route path="/gerador/profissionais" element={<GeradorProfissionaisPage />} />
        <Route path="/gerador/profissionais/:siteId" element={<GeradorProfissionaisPage />} />
        <Route path="/gerador/templates" element={<GeradorTemplatesPage />} />
        <Route
          path="/gerador/criar"
          element={<GeradorCriarSitePage onAddCliente={openNewCliente} />}
        />
        <Route
          path="/gerador/editar/:id"
          element={<GeradorCriarSitePage onAddCliente={openNewCliente} />}
        />
        <Route path="/gerador/dominios" element={<GeradorEmBrevePage tipo="dominios" />} />
        <Route path="/gerador/analytics" element={<GeradorEmBrevePage tipo="analytics" />} />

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
  // Fail-closed: sem Supabase configurado (e sem opt-in local de dev),
  // TODAS as rotas mostram "Configuração ausente" — painel, /login,
  // /s/:slug, /dono/:slug e /site não liberam nada.
  if (appMode === 'nao-configurado') {
    return <ConfiguracaoAusente />;
  }

  return (
    <AuthProvider>
      <ReauthProvider>
        <ClientesProvider>
        <SitesProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
              <Route path="/site" element={<ClientSiteGatePage />} />
              <Route path="/s/:slug" element={<PublicSitePage />} />
              <Route path="/dono/:slug" element={<DonoPainelPage />} />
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
        </SitesProvider>
        </ClientesProvider>
      </ReauthProvider>
    </AuthProvider>
  );
}
