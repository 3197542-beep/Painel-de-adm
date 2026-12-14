import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CakeSlice,
  Camera,
  Car,
  CarFront,
  Flower2,
  SprayCan,
  Wrench,
  PawPrint,
  CheckCircle2,
  Dumbbell,
  FileEdit,
  Flame,
  Globe,
  Laptop,
  LayoutGrid,
  Rocket,
  Scissors,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Stethoscope,
  TrendingUp,
  Upload,
  Users,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { useClientes } from '../../contexts/ClientesContext';
import { useSites } from '../../contexts/SitesContext';
import {
  TEMPLATES_LISTA,
  detectarTemplatePorIdeia,
  type TemplateRegistro,
} from '../../sites/templates';
import type { TemplateId } from '../../sites/types';

function IconeTemplate({ id }: { id: TemplateId }) {
  switch (id) {
    case 'barbearia':
      return <Scissors className="h-4 w-4 text-amber-400" />;
    case 'salao':
      return <Sparkles className="h-4 w-4 text-pink-400" />;
    case 'academia':
      return <Dumbbell className="h-4 w-4 text-rose-400" />;
    case 'loja-virtual':
      return <ShoppingBag className="h-4 w-4 text-indigo-400" />;
    case 'restaurante':
      return <UtensilsCrossed className="h-4 w-4 text-orange-400" />;
    case 'imobiliaria':
      return <Building2 className="h-4 w-4 text-emerald-400" />;
    case 'clinica':
      return <Stethoscope className="h-4 w-4 text-sky-400" />;
    case 'petshop':
      return <PawPrint className="h-4 w-4 text-teal-400" />;
    case 'oficina':
      return <Car className="h-4 w-4 text-amber-500" />;
    case 'confeitaria':
      return <CakeSlice className="h-4 w-4 text-rose-400" />;
    case 'floricultura':
      return <Flower2 className="h-4 w-4 text-rose-300" />;
    case 'estetica-automotiva':
      return <CarFront className="h-4 w-4 text-red-400" />;
    case 'servicos-residenciais':
      return <Wrench className="h-4 w-4 text-sky-400" />;
    case 'limpeza':
      return <SprayCan className="h-4 w-4 text-cyan-400" />;
    case 'fotografo':
      return <Camera className="h-4 w-4 text-amber-300" />;
  }
}

export function GeradorInicioPage() {
  const { sites, templateMaisUsado } = useSites();
  const { clientes } = useClientes();
  const [ideia, setIdeia] = useState('');
  const navigate = useNavigate();

  const resumo = useMemo(() => {
    const total = sites.length;
    const publicados = sites.filter((s) => s.publicado).length;
    const rascunhos = total - publicados;
    const clienteIdsComSite = new Set(
      sites
        .map((s) => s.cliente_id)
        .filter((cid) => clientes.some((c) => c.id === cid)),
    );
    return {
      total,
      publicados,
      rascunhos,
      clientesComSite: clienteIdsComSite.size,
    };
  }, [clientes, sites]);

  const handleGerar = (e: React.FormEvent) => {
    e.preventDefault();
    const texto = ideia.trim().slice(0, 200);
    const sugerido = detectarTemplatePorIdeia(texto);
    if (sugerido) {
      const qs = new URLSearchParams({ template: sugerido });
      if (texto) qs.set('idea', texto);
      navigate(`/gerador/criar?${qs.toString()}`);
      return;
    }
    const qs = new URLSearchParams();
    if (texto) qs.set('idea', texto);
    navigate(`/gerador/templates${qs.toString() ? `?${qs.toString()}` : ''}`);
  };

  const handleClickTemplate = (tpl: TemplateRegistro) => {
    const qs = new URLSearchParams({ template: tpl.id });
    if (ideia.trim()) qs.set('idea', ideia.trim().slice(0, 200));
    navigate(`/gerador/criar?${qs.toString()}`);
  };

  return (
    <div className="space-y-6">
      {/* Hero do Gerador (referência visual dark roxo/azul Visão Web) */}
      <section className="vw-gen-card relative overflow-hidden rounded-3xl p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <h2 className="text-balance text-2xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]">
              Transforme sua ideia em um site profissional{' '}
              <span className="bg-gradient-to-r from-violet-400 to-sky-400 bg-clip-text text-transparent">
                em minutos!
              </span>
            </h2>

            <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Descreva o negócio do seu cliente, escolha um modelo pronto e personalize cores, serviços, horários e WhatsApp sem escrever código.
            </p>

            {/* Caixa de prompt por palavra-chave */}
            <form
              onSubmit={handleGerar}
              className="flex flex-col gap-2 rounded-2xl border border-violet-400/25 bg-slate-100/90 p-2 dark:bg-slate-950/75 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-violet-400" />
                <input
                  type="text"
                  maxLength={200}
                  value={ideia}
                  onChange={(e) => setIdeia(e.target.value)}
                  placeholder="Ex: Um site para minha barbearia, com agendamento..."
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                className="vw-gen-cta inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white transition-all"
              >
                <Zap className="h-4 w-4" />
                <span>Gerar Site</span>
              </button>
            </form>

            {/* Botões secundários abaixo da caixa */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/gerador/templates"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-violet-400" />
                <span>Ver Templates</span>
              </Link>

              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex min-h-[40px] cursor-not-allowed items-center gap-2 rounded-xl border border-slate-200 bg-slate-100/60 px-4 py-2 text-xs font-semibold text-slate-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-500"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Importar Projeto</span>
                <span className="text-[10px] text-violet-500 dark:text-violet-400">· Em breve</span>
              </button>

              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex min-h-[40px] cursor-not-allowed items-center gap-2 rounded-xl border border-slate-200 bg-slate-100/60 px-4 py-2 text-xs font-semibold text-slate-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-500"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Assistente IA</span>
                <span className="text-[10px] text-violet-500 dark:text-violet-400">· Em breve</span>
              </button>
            </div>
          </div>

          {/* Ilustração CSS/SVG do lado direito (zero imagens externas) */}
          <div className="relative flex flex-col items-center justify-center lg:col-span-5">
            <div className="relative w-full max-w-sm rounded-2xl border border-violet-400/25 bg-gradient-to-br from-violet-950/80 via-slate-950 to-indigo-950/80 p-5 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <div className="inline-flex items-center gap-2 rounded-xl border border-violet-400/25 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-violet-300" />
                  <span>100% Personalizável</span>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>SEO Otimizado</span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-slate-950/90 p-5">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-600 shadow-lg shadow-violet-500/30">
                  <Laptop className="h-7 w-7 text-white" />
                </div>
                <p className="mt-3 text-sm font-bold text-white">Visão Web Builder</p>
                <p className="mt-1 text-center text-[11px] text-slate-400">
                  Cada site gerado é publicado de forma isolada em <code className="text-violet-300">/s/slug</code>
                </p>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200">
                <Smartphone className="h-4 w-4 text-violet-300" />
                <span>Responsivo (Celular + Computador)</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Templates em Destaque */}
      <section className="vw-gen-card rounded-3xl p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Templates em Destaque
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Escolha um modelo pronto e personalize do seu jeito.
            </p>
          </div>

          <Link
            to="/gerador/templates"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <span>Ver todos os templates</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0 xl:grid-cols-7">
          {TEMPLATES_LISTA.map((tpl) => {
            const Thumb = tpl.Thumbnail;
            const ehMaisUsado = templateMaisUsado === tpl.id;

            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleClickTemplate(tpl)}
                className="group flex w-60 shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition-all hover:-translate-y-0.5 hover:border-violet-400/60 dark:border-white/10 dark:bg-slate-950/70 lg:w-auto"
              >
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-slate-200 dark:border-white/10">
                  <Thumb />
                </div>
                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                      <IconeTemplate id={tpl.id} />
                      <span>{tpl.nome}</span>
                    </span>
                    {ehMaisUsado && (
                      <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-300">
                        Mais usado
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {tpl.categoria}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Cards de resumo reais (começam em 0) + CTA Pronto para começar? */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="vw-gen-card rounded-2xl p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-500 dark:text-violet-300">
            <Rocket className="h-5 w-5" />
          </div>
          <p className="font-mono-tabular mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            {resumo.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Sites criados</p>
        </div>

        <div className="vw-gen-card rounded-2xl p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
            <Globe className="h-5 w-5" />
          </div>
          <p className="font-mono-tabular mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            {resumo.publicados}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Sites publicados</p>
        </div>

        <div className="vw-gen-card rounded-2xl p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-300">
            <FileEdit className="h-5 w-5" />
          </div>
          <p className="font-mono-tabular mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            {resumo.rascunhos}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Sites rascunho</p>
        </div>

        <div className="vw-gen-card rounded-2xl p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500 dark:text-sky-300">
            <Users className="h-5 w-5" />
          </div>
          <p className="font-mono-tabular mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            {resumo.clientesComSite}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Clientes com site</p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 p-5 text-white shadow-xl shadow-violet-900/30 sm:col-span-2 lg:col-span-1">
          <div>
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-300" />
              <h3 className="text-sm font-bold">Pronto para começar?</h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-violet-100">
              Crie seu site agora e publique para o cliente em minutos.
            </p>
          </div>
          <Link
            to="/gerador/criar"
            className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-violet-700 transition-colors hover:bg-violet-50"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Criar Meu Site</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
