import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  AppWindow,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Globe,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useClientes } from '../contexts/ClientesContext';

interface LayoutProps {
  children: React.ReactNode;
  onAddCliente: () => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/sites', label: 'Sites', icon: Globe },
  { to: '/financeiro', label: 'Financeiro', icon: Wallet },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3 },
  { to: '/assinaturas', label: 'Assinaturas', icon: CreditCard },
  { to: '/meus-apps', label: 'Meus Apps', icon: AppWindow },
  { to: '/suporte', label: 'Suporte', icon: Headphones },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
];

export function Layout({ children, onAddCliente }: LayoutProps) {
  const { mode, user, role, signOut } = useAuth();
  const { loading, error, successMessage, recarregar } = useClientes();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avisoLocalFechado, setAvisoLocalFechado] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Lucas';

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    await signOut();
    navigate('/login');
  };

  const renderSidebarInner = () => (
    <div className="flex min-h-full flex-col justify-between px-4 py-5">
      <div>
        <div className="mb-6 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-lg shadow-sky-500/25">
            <span className="text-lg font-bold tracking-tight text-white">W</span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-bold tracking-tight text-white">Visão Web</p>
            <p className="truncate text-[11px] text-slate-400">Sua ideia, nosso poder</p>
          </div>
        </div>

        <nav className="space-y-1" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                  isActive
                    ? 'vw-nav-active text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-3 border-t border-white/10 pt-4">
        <div className="rounded-xl border border-sky-400/15 bg-sky-500/5 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Gate do Site</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Consulte se um domínio está ativo ou suspenso.
          </p>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate('/site');
            }}
            className="mt-2.5 min-h-[38px] w-full rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/20"
          >
            Verificar domínio
          </button>
        </div>

        {mode === 'supabase' && user && (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sair</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="vw-bg-canvas flex min-h-screen w-full overflow-x-hidden text-slate-100">
      {/* Sidebar Desktop com scroll independente */}
      <aside className="vw-glass-sidebar hidden lg:block lg:h-screen lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:overflow-y-auto">
        {renderSidebarInner()}
      </aside>

      {/* Drawer Mobile rolável que fecha ao clicar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="vw-glass-sidebar relative z-10 h-[100dvh] w-72 max-w-[85vw] overflow-y-auto overscroll-contain">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Fechar menu"
              className="absolute right-3 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarInner()}
          </aside>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-sky-400/10 px-4 py-4 sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Abrir menu"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/15 bg-white/5 text-slate-200 hover:bg-white/10 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-2xl">
                  Olá, {displayName}!
                </h1>
                <p className="truncate text-xs text-slate-400 sm:text-sm">
                  Gerencie seus sites e mensalidades em tempo real.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void recarregar()}
                disabled={loading}
                aria-label="Atualizar dados"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/15 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={onAddCliente}
                className="vw-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-all whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Adicionar cliente</span>
              </button>

              <div className="hidden md:flex items-center gap-2.5 rounded-xl border border-sky-400/15 bg-white/5 px-3 py-1.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-xs font-bold text-white">
                  {displayName.slice(0, 2).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <p className="max-w-[140px] truncate text-xs font-semibold text-white">
                    {mode === 'supabase' ? (user?.email ?? 'Admin') : 'Modo Local'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {mode === 'supabase' ? (role === 'admin' ? 'Administrador' : 'Cliente') : 'Navegador'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Selo discreto e fechável de Modo Local */}
          {mode === 'local' && !avisoLocalFechado && (
            <div className="mx-auto mt-3 flex max-w-7xl items-center justify-between gap-2 rounded-xl border border-sky-400/15 bg-sky-500/5 px-3 py-1.5 text-[11px] text-slate-300">
              <span>
                Modo local (apenas testes): não há segurança de acesso neste modo e os dados ficam só neste navegador. Conecte o Supabase para produção.
              </span>
              <button
                type="button"
                onClick={() => setAvisoLocalFechado(true)}
                aria-label="Fechar aviso de modo local"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-8 sm:py-6">
          {/* Mensagem de erro com botão Tentar novamente */}
          {error && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void recarregar()}
                className="rounded-lg border border-rose-400/30 bg-rose-500/20 px-3 py-1.5 font-semibold text-white hover:bg-rose-500/30"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {/* Aviso de sucesso */}
          {successMessage && (
            <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{successMessage}</span>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
