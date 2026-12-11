import { Link } from 'react-router-dom';
import { AppWindow, ExternalLink, MessageCircle } from 'lucide-react';
import { useClientes } from '../contexts/ClientesContext';
import { linkWhatsApp, normalizarDominio, urlSeguraParaLink } from '../lib/metricas';

export function MeusAppsPage() {
  const { clientes } = useClientes();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Meus Apps</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Visão rápida dos sites e contatos vinculados aos seus clientes cadastrados.
        </p>
      </div>

      <div className="vw-glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <h3 className="text-sm font-bold text-white">Modelo Reutilizável de Site</h3>
          <p className="mt-1 text-xs text-slate-400">
            Página única responsiva configurável via <code className="text-sky-300">CONFIG</code> (exemplo: Barbearia Navalha Real).
          </p>
        </div>
        <a
          href="/modelo-cliente/index.html"
          className="vw-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Visualizar modelo</span>
        </a>
      </div>

      {clientes.length === 0 ? (
        <div className="vw-glass-card rounded-2xl p-10 text-center">
          <AppWindow className="mx-auto h-8 w-8 text-sky-400/70" />
          <p className="mt-3 text-sm font-medium text-slate-200">
            Nenhum aplicativo de cliente cadastrado ainda.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Quando você cadastrar clientes, os links dos sites e atalhos aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clientes.map((c) => {
            const siteSeguro = urlSeguraParaLink(c.site_url);
            const waSeguro = linkWhatsApp(c.whatsapp);

            return (
              <div
                key={c.id}
                className="vw-glass-card flex flex-col justify-between gap-4 rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-base font-bold text-white">{c.nome}</h3>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                        c.status === 'ativo'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {c.status === 'ativo' ? 'Ativo' : 'Suspenso'}
                    </span>
                  </div>
                  <p className="font-mono-tabular mt-1 truncate text-xs text-sky-300">
                    {normalizarDominio(c.site_url)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-white/5 pt-3">
                  {siteSeguro && (
                    <a
                      href={siteSeguro}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                    >
                      <span>Abrir site</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {waSeguro && (
                    <a
                      href={waSeguro}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  <Link
                    to={`/site?domain=${encodeURIComponent(normalizarDominio(c.site_url))}`}
                    className="inline-flex min-h-[36px] w-full items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Verificar no Gate
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
