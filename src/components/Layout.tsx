import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  AppWindow,
  BarChart3,
  Calendar,
  CheckCircle2,
  CreditCard,
  Globe,
  Globe2,
  Headphones,
  Home,
  LayoutDashboard,
  LayoutGrid,
  Layers,
  LineChart,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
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

const TEMA_STORAGE_KEY = 'visaoweb:tema';

const NAV_GERADOR = [
  { to: '/gerador', label: 'Início', icon: Home, exact: true },
  { to: '/gerador/meus-sites', label: 'Meus Sites', icon: Layers, exact: false },
  { to: '/gerador/agenda', label: 'Agenda', icon: Calendar, exact: false },
  { to: '/gerador/profissionais', label: 'Profissionais', icon: Users, exact: false },
  { to: '/gerador/templates', label: 'Templates', icon: LayoutGrid, exact: false },
  { to: '/gerador/dominios', label: 'Domínios', icon: Globe2, exact: false },
  { to: '/gerador/analytics', label: 'Analytics', icon: LineChart, exact: false },
];

const NAV_PAINEL = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/clientes', label: 'Clientes', icon: Users, exact: false },
  { to: '/mapa-clientes', label: 'Mapa de Clientes', icon: MapPin, exact: false },
  { to: '/sites', label: 'Sites', icon: Globe, exact: false },
  { to: '/financeiro', label: 'Financeiro', icon: Wallet, exact: false },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3, exact: false },
  { to: '/assinaturas', label: 'Assinaturas', icon: CreditCard, exact: false },
  { to: '/meus-apps', label: 'Meus Apps', icon: AppWindow, exact: false },
];

const NAV_SISTEMA = [
  { to: '/seguranca', label: 'Segurança', icon: ShieldCheck, exact: false },
  { to: '/configuracoes', label: 'Configurações', icon: Settings, exact: false },
  { to: '/suporte', label: 'Suporte', icon: Headphones, exact: false },
];

export function Layout({ children, onAddCliente }: LayoutProps) {
  const { mode, user, role, signOut } = useAuth();
  const { loading, error, successMessage, recarregar } = useClientes();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avisoLocalFechado, setAvisoLocalFechado] = useState(false);
  const [temaEscuro, setTemaEscuro] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TEMA_STORAGE_KEY) !== 'claro';
    } catch {
      return true;
    }
  });

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const html = document.documentElement;
    if (temaEscuro) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    try {
      localStorage.setItem(TEMA_STORAGE_KEY, temaEscuro ? 'escuro' : 'claro');
    } catch {
      // Ignora erro de preferência visual
    }
  }, [temaEscuro]);

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Lucas';

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    await signOut();
    navigate('/login');
  };

  const renderNavLink = (
    item: { to: string; label: string; icon: React.ComponentType<{ className?: string }>; exact: boolean },
    variant: 'azul' | 'roxo' = 'azul',
  ) => {
    const Icon = item.icon;
    const isActive = item.exact
      ? location.pathname === item.to
      : location.pathname.startsWith(item.to);

    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={() => setMobileMenuOpen(false)}
        className={`flex min-h-[40px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-all whitespace-nowrap ${
          isActive
            ? variant === 'roxo'
              ? 'vw-nav-gen-active text-slate-900 dark:text-white'
              : 'vw-nav-active text-white'
            : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span>{item.label}</span>
      </NavLink>
    );
  };

  const renderSidebarInner = () => (
    <div className="flex min-h-full flex-col justify-between px-4 py-5">
      <div className="space-y-5">
        <div className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 shadow-lg shadow-violet-500/25">
            <span className="text-lg font-bold tracking-tight text-white">W</span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Visão Web
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              Crie. Personalize. Gerencie.
            </p>
          </div>
        </div>

        <nav className="space-y-5" aria-label="Navegação principal">
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 px-3 text-[11px] font-semibold text-violet-600 dark:text-violet-300">
              <Sparkles className="h-3 w-3" />
              <span>Gerador de Sites</span>
            </p>
            <div className="space-y-1">
              {NAV_GERADOR.map((item) => renderNavLink(item, 'roxo'))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-3 text-[11px] font-semibold text-sky-600 dark:text-sky-300">
              Gestão de Clientes
            </p>
            <div className="space-y-1">
              {NAV_PAINEL.filter(
                (item) =>
                  item.to !== '/mapa-clientes' || mode === 'local' || role === 'admin',
              ).map((item) => renderNavLink(item, 'azul'))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Sistema
            </p>
            <div className="space-y-1">
              {NAV_SISTEMA.map((item) => renderNavLink(item, 'azul'))}
            </div>
          </div>
        </nav>
      </div>

      <div className="mt-6 space-y-3 border-t border-slate-200 pt-4 dark:border-white/10">
        <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Gate do Site</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Consulte se um domínio está ativo ou suspenso.
          </p>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate('/site');
            }}
            className="mt-2.5 min-h-[38px] w-full rounded-lg border border-sky-500/25 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-500/20 dark:text-sky-200"
          >
            Verificar domínio
          </button>
        </div>

        {/* Interruptor Claro / Escuro */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/5">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            {temaEscuro ? <Moon className="h-3.5 w-3.5 text-violet-400" /> : <Sun className="h-3.5 w-3.5 text-amber-500" />}
            <span>{temaEscuro ? 'Tema escuro' : 'Tema claro'}</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={temaEscuro}
            aria-label="Alternar entre tema claro e escuro"
            onClick={() => setTemaEscuro((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              temaEscuro ? 'bg-violet-600' : 'bg-slate-400'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                temaEscuro ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {mode === 'supabase' && user && (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-300"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sair</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="vw-bg-canvas flex min-h-screen w-full overflow-x-hidden">
      {/* Sidebar Desktop com scroll independente */}
      <aside className="vw-glass-sidebar hidden lg:block lg:h-screen lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:overflow-y-auto">
        {renderSidebarInner()}
      </aside>

      {/* Drawer Mobile rolável que fecha ao tocar */}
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
              className="absolute right-3 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarInner()}
          </aside>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-slate-200/80 px-4 py-4 dark:border-sky-400/10 sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Abrir menu"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white/70 text-slate-700 hover:bg-white dark:border-sky-400/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                  Olá, {displayName}!
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  Gerencie clientes, mensalidades e sites publicados em um só lugar.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void recarregar()}
                disabled={loading}
                aria-label="Atualizar dados"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white/70 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 disabled:opacity-50 dark:border-sky-400/15 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => navigate('/gerador/criar')}
                className="vw-gen-cta hidden min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-all whitespace-nowrap sm:inline-flex"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>Criar Site</span>
              </button>

              <button
                type="button"
                onClick={onAddCliente}
                className="vw-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-all whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Adicionar cliente</span>
              </button>

              <div className="hidden md:flex items-center gap-2.5 rounded-xl border border-slate-300 bg-white/70 px-3 py-1.5 dark:border-sky-400/15 dark:bg-white/5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-blue-600 text-xs font-bold text-white">
                  {displayName.slice(0, 2).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <p className="max-w-[140px] truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {mode === 'supabase' ? (user?.email ?? 'Admin') : mode === 'local' ? 'Modo Local' : 'Não configurado'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {mode === 'supabase' ? (role === 'admin' ? 'Administrador' : 'Cliente') : mode === 'local' ? 'Navegador' : 'Bloqueado'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Selo discreto e fechável de Modo Local */}
          {mode === 'local' && !avisoLocalFechado && (
            <div className="mx-auto mt-3 flex max-w-7xl items-center justify-between gap-2 rounded-xl border border-sky-500/20 bg-sky-500/5 px-3 py-1.5 text-[11px] text-slate-700 dark:text-slate-300">
              <span>
                Modo local (apenas testes): não há segurança de acesso neste modo e os dados ficam só neste navegador. Conecte o Supabase para produção.
              </span>
              <button
                type="button"
                onClick={() => setAvisoLocalFechado(true)}
                aria-label="Fechar aviso de modo local"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-8 sm:py-6">
          {error && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void recarregar()}
                className="rounded-lg border border-rose-400/30 bg-rose-500/20 px-3 py-1.5 font-semibold text-rose-900 hover:bg-rose-500/30 dark:text-white"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {successMessage && (
            <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
              <span>{successMessage}</span>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
