import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { ConfirmDeleteModal } from '../../components/ConfirmDeleteModal';
import { DonoAcessoModal } from '../../components/DonoAcessoModal';
import { useReauth } from '../../components/ReauthModal';
import {
  adminListarAcessosDono,
  type DonoAcessoStatus,
} from '../../data/donoRepo';
import { SitePreviewModal } from '../../components/SitePreviewModal';
import { useClientes } from '../../contexts/ClientesContext';
import { useSites } from '../../contexts/SitesContext';
import { MAX_BUSCA_LEN } from '../../lib/metricas';
import { obterTemplate } from '../../sites/templates';
import type { SiteGerado } from '../../sites/types';

type FiltroStatusSite = 'todos' | 'publicado' | 'rascunho' | 'suspenso';

export function GeradorMeusSitesPage() {
  const { sites, loading, publicarSite, duplicarSite, excluirSite } = useSites();
  const { exigirReautenticacao } = useReauth();
  const { clientes } = useClientes();
  const navigate = useNavigate();

  const [busca, setBusca] = useState('');
  const [statusFiltro, setStatusFiltro] = useState<FiltroStatusSite>('todos');
  const [previewSite, setPreviewSite] = useState<SiteGerado | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SiteGerado | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [donoSite, setDonoSite] = useState<SiteGerado | null>(null);
  const [acessosDono, setAcessosDono] = useState<Map<string, DonoAcessoStatus>>(new Map());

  const recarregarAcessosDono = useCallback(async () => {
    try {
      const lista = await adminListarAcessosDono();
      setAcessosDono(new Map(lista.map((item) => [item.site_id, item])));
    } catch {
      // Antes de rodar o SQL do painel do dono, a lista só fica vazia;
      // o modal mostra a orientação ao tentar definir a senha.
      setAcessosDono(new Map());
    }
  }, []);

  useEffect(() => {
    void recarregarAcessosDono();
  }, [recarregarAcessosDono]);

  const clientesPorId = useMemo(
    () => new Map(clientes.map((c) => [c.id, c])),
    [clientes],
  );

  const obterStatusEfetivo = (site: SiteGerado): 'publicado' | 'rascunho' | 'suspenso' => {
    const cli = clientesPorId.get(site.cliente_id);
    if (cli?.status === 'suspenso') return 'suspenso';
    return site.publicado ? 'publicado' : 'rascunho';
  };

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase().slice(0, MAX_BUSCA_LEN);
    return sites.filter((s) => {
      const statusEfetivo = obterStatusEfetivo(s);
      if (statusFiltro !== 'todos' && statusEfetivo !== statusFiltro) return false;
      if (!q) return true;
      const nomeCliente = clientesPorId.get(s.cliente_id)?.nome ?? '';
      return (
        s.config.nomeNegocio.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        nomeCliente.toLowerCase().includes(q)
      );
    });
  }, [busca, clientesPorId, sites, statusFiltro]);

  const handleTogglePublicar = async (site: SiteGerado) => {
    setActionError(null);
    setActionMsg(null);
    setBusyId(site.id);
    try {
      const novoEstado = !site.publicado;
      await publicarSite(site.id, novoEstado);
      setActionMsg(
        novoEstado
          ? `Site "${site.config.nomeNegocio}" publicado em /s/${site.slug}.`
          : `Site "${site.config.nomeNegocio}" movido para rascunho.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao alterar publicação.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicar = async (site: SiteGerado) => {
    setActionError(null);
    setActionMsg(null);
    setBusyId(site.id);
    try {
      const copia = await duplicarSite(site.id);
      setActionMsg(`Cópia independente criada em /s/${copia.slug}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao duplicar site.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (!(await exigirReautenticacao('excluir este site'))) {
      setActionError('Confirmação de senha cancelada. O site não foi excluído.');
      return;
    }
    setActionError(null);
    setActionMsg(null);
    setBusyId(deleteTarget.id);
    try {
      await excluirSite(deleteTarget.id);
      setActionMsg(`Site "${deleteTarget.config.nomeNegocio}" excluído.`);
      setDeleteTarget(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao excluir site.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Meus Sites</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cada site possui sua própria configuração e slug isolado em <code className="text-violet-400">/s/slug</code>.
          </p>
        </div>

        <Link
          to="/gerador/criar"
          className="vw-gen-cta inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Criar novo site</span>
        </Link>
      </div>

      {actionError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200">
          {actionError}
        </div>
      )}
      {actionMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-200">
          {actionMsg}
        </div>
      )}

      {/* Busca e filtro por status */}
      <div className="vw-gen-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            maxLength={MAX_BUSCA_LEN}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome do negócio, slug ou cliente..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-white/10 dark:bg-slate-950/70 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-slate-950/60 sm:flex">
          {(['todos', 'publicado', 'rascunho', 'suspenso'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFiltro(tab)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFiltro === tab
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab === 'todos'
                ? 'Todos'
                : tab === 'publicado'
                  ? 'Publicados'
                  : tab === 'rascunho'
                    ? 'Rascunhos'
                    : 'Suspensos'}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Sites */}
      {loading && sites.length === 0 ? (
        <div className="vw-gen-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Carregando sites...
        </div>
      ) : sites.length === 0 ? (
        <div className="vw-gen-card rounded-2xl p-10 text-center">
          <Globe className="mx-auto h-9 w-9 text-violet-400" />
          <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
            Nenhum site criado ainda
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Crie seu primeiro site em 4 passos escolhendo um cliente e um template pronto.
          </p>
          <Link
            to="/gerador/criar"
            className="vw-gen-cta mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Criar Meu Site</span>
          </Link>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="vw-gen-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Nenhum site encontrado para os filtros aplicados.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((site) => {
            const tpl = obterTemplate(site.template_id);
            const Thumb = tpl.Thumbnail;
            const cli = clientesPorId.get(site.cliente_id);
            const statusEfetivo = obterStatusEfetivo(site);
            const isBusy = busyId === site.id;

            return (
              <article
                key={site.id}
                className="vw-gen-card flex flex-col overflow-hidden rounded-2xl"
              >
                <div className="relative aspect-[16/9] w-full border-b border-slate-200 dark:border-white/10">
                  <Thumb />
                  <span
                    className={`absolute right-3 top-3 rounded-lg px-2.5 py-1 text-[11px] font-bold shadow ${
                      statusEfetivo === 'publicado'
                        ? 'bg-emerald-600 text-white'
                        : statusEfetivo === 'suspenso'
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-800 text-slate-100'
                    }`}
                  >
                    {statusEfetivo === 'publicado'
                      ? 'Publicado'
                      : statusEfetivo === 'suspenso'
                        ? 'Suspenso'
                        : 'Rascunho'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-1.5">
                    <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                      {site.config.nomeNegocio}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Cliente: <strong className="text-slate-700 dark:text-slate-200">{cli?.nome ?? 'Cliente removido'}</strong>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Modelo: <strong className="text-violet-600 dark:text-violet-300">{tpl.nome}</strong> · v{site.template_version}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <code className="font-mono-tabular truncate text-xs text-sky-600 dark:text-sky-300">
                        /s/{site.slug}
                      </code>
                      {site.publicado && (
                        <Link
                          to={`/s/${encodeURIComponent(site.slug)}`}
                          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-violet-600 hover:underline dark:text-violet-300"
                        >
                          <span>Abrir</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/gerador/editar/${encodeURIComponent(site.id)}`)}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewSite(site)}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate(`/gerador/agenda/${encodeURIComponent(site.id)}`)}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-sky-400/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-200"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        <span>Agenda</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate(`/gerador/profissionais/${encodeURIComponent(site.id)}`)}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-violet-400/30 bg-violet-500/10 px-2.5 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-500/20 dark:text-violet-200"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Equipe</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDonoSite(site)}
                      className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>
                        Painel do dono
                        {acessosDono.get(site.id)?.senha_definida
                          ? ' · senha ativa'
                          : ' · definir senha'}
                      </span>
                    </button>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleTogglePublicar(site)}
                        className={`min-h-[36px] rounded-xl px-2 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
                          site.publicado
                            ? 'bg-amber-600 hover:bg-amber-500'
                            : 'bg-emerald-600 hover:bg-emerald-500'
                        }`}
                      >
                        {site.publicado ? 'Despublicar' : 'Publicar'}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDuplicar(site)}
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-violet-400/25 bg-violet-500/10 px-2 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-500/20 disabled:opacity-50 dark:text-violet-300"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Duplicar</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(site)}
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-rose-500/25 bg-rose-500/10 px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-300"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewSite && (
        <SitePreviewModal
          open={Boolean(previewSite)}
          titulo={`${previewSite.config.nomeNegocio} (/s/${previewSite.slug})`}
          siteId={`preview-saved-${previewSite.id}`}
          templateId={previewSite.template_id}
          config={previewSite.config}
          onClose={() => setPreviewSite(null)}
        />
      )}

      {donoSite && (
        <DonoAcessoModal
          site={donoSite}
          status={acessosDono.get(donoSite.id) ?? null}
          onClose={() => setDonoSite(null)}
          onChanged={async (mensagem) => {
            setActionMsg(mensagem);
            await recarregarAcessosDono();
          }}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Excluir site"
        description={
          deleteTarget
            ? `Tem certeza que deseja excluir o site "${deleteTarget.config.nomeNegocio}" (/s/${deleteTarget.slug})? Os demais sites não serão afetados.`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
