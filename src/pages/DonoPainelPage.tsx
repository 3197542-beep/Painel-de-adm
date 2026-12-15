import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Ban,
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatarDataIsoSP,
  formatarDataSP,
  formatarHoraSP,
  obterPartesSaoPaulo,
  somarDiasIso,
  spParaUtcDate,
} from '../lib/agenda';
import {
  agruparPorDia,
  linkSitePublico,
  linkWhatsAppCliente,
  sessaoDonoValida,
  validarSenhaDono,
} from '../lib/dono';
import { formatarReais } from '../lib/metricas';
import {
  donoAlterarStatus,
  donoCriarBloqueio,
  donoLogin,
  donoLogout,
  donoObterPainel,
  donoRemarcar,
  donoRemoverBloqueio,
  donoTrocarSenha,
  type DonoAgendamento,
  type DonoPainel,
} from '../data/donoRepo';
import { obterSitePublico } from '../data/sitesRepo';
import type { AgendamentoStatus, SiteImagem } from '../sites/types';

type AbaDono = 'agenda' | 'financeiro' | 'site';
type VisaoAgenda = 'hoje' | 'proximos' | 'dia';

interface SessaoLocal {
  token: string;
  expira_em: string;
}

function chaveSessao(slug: string): string {
  return `visaoweb:dono:${slug}`;
}

// Token do dono em sessionStorage (não localStorage): some ao fechar a
// aba/navegador, reduzindo a janela de um token vazado em aparelho
// compartilhado. A sessão no servidor continua valendo 12h; fechar a aba
// só exige digitar a senha de novo ao voltar.
function lerSessao(slug: string): SessaoLocal | null {
  try {
    // Limpa resíduo do modelo antigo (localStorage) se existir.
    window.localStorage.removeItem(chaveSessao(slug));
    const raw = window.sessionStorage.getItem(chaveSessao(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessaoLocal>;
    if (!sessaoDonoValida(parsed.token, parsed.expira_em)) {
      window.sessionStorage.removeItem(chaveSessao(slug));
      return null;
    }
    return { token: parsed.token as string, expira_em: parsed.expira_em as string };
  } catch {
    return null;
  }
}

function salvarSessao(slug: string, sessao: SessaoLocal): void {
  try {
    window.sessionStorage.setItem(chaveSessao(slug), JSON.stringify(sessao));
  } catch {
    // Sem armazenamento, a sessão vale só nesta aba.
  }
}

function apagarSessao(slug: string): void {
  try {
    window.sessionStorage.removeItem(chaveSessao(slug));
    window.localStorage.removeItem(chaveSessao(slug));
  } catch {
    // ignora
  }
}

function logoSegura(logo: SiteImagem | null | undefined): string | null {
  const url = logo?.url?.trim() ?? '';
  if (/^(https:\/\/|data:image\/|\/)/.test(url)) return url;
  return null;
}

function corSegura(cor: string | null | undefined): string {
  return cor && /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : '#0f172a';
}

const ROTULO_STATUS: Record<AgendamentoStatus, string> = {
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  faltou: 'Faltou',
  cancelado: 'Cancelado',
};

const CLASSE_STATUS: Record<AgendamentoStatus, string> = {
  confirmado: 'bg-sky-100 text-sky-800',
  concluido: 'bg-emerald-100 text-emerald-800',
  faltou: 'bg-amber-100 text-amber-800',
  cancelado: 'bg-rose-100 text-rose-700',
};

function rotuloDia(dataIso: string): string {
  const hoje = obterPartesSaoPaulo().dataIso;
  if (dataIso === hoje) return 'Hoje';
  if (dataIso === somarDiasIso(hoje, 1)) return 'Amanhã';
  const [ano, mes, dia] = dataIso.split('-');
  return `${dia}/${mes}/${ano}`;
}

export function DonoPainelPage() {
  const params = useParams();
  const slug = (params.slug ?? '').trim().toLowerCase();

  const [nomeEntrada, setNomeEntrada] = useState<string | null>(null);
  const [logoEntrada, setLogoEntrada] = useState<SiteImagem | null>(null);
  const [suspenso, setSuspenso] = useState(false);
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [sessao, setSessao] = useState<SessaoLocal | null>(null);
  const [painel, setPainel] = useState<DonoPainel | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [aba, setAba] = useState<AbaDono>('agenda');
  const [visao, setVisao] = useState<VisaoAgenda>('hoje');
  const [diaSelecionado, setDiaSelecionado] = useState(() => obterPartesSaoPaulo().dataIso);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [remarcarAlvo, setRemarcarAlvo] = useState<DonoAgendamento | null>(null);
  const [remarcarData, setRemarcarData] = useState('');
  const [remarcarHora, setRemarcarHora] = useState('');
  const [remarcarProf, setRemarcarProf] = useState('');

  const [bloqueioData, setBloqueioData] = useState(() => obterPartesSaoPaulo().dataIso);
  const [bloqueioDiaInteiro, setBloqueioDiaInteiro] = useState(true);
  const [bloqueioInicio, setBloqueioInicio] = useState('09:00');
  const [bloqueioFim, setBloqueioFim] = useState('18:00');
  const [bloqueioProf, setBloqueioProf] = useState('');
  const [bloqueioMotivo, setBloqueioMotivo] = useState('');

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [novaSenha2, setNovaSenha2] = useState('');
  const [copiado, setCopiado] = useState<string | null>(null);

  const encerrarSessaoLocal = useCallback(
    (mensagem?: string) => {
      apagarSessao(slug);
      setSessao(null);
      setPainel(null);
      if (mensagem) setErro(mensagem);
    },
    [slug],
  );

  const carregarPainel = useCallback(
    async (token: string) => {
      setCarregando(true);
      try {
        const dados = await donoObterPainel(slug, token);
        setPainel(dados);
        setErro(null);
      } catch (err) {
        const mensagem = err instanceof Error ? err.message : 'Erro ao carregar o painel.';
        if (/sessão expirada/i.test(mensagem)) {
          encerrarSessaoLocal(mensagem);
        } else {
          setErro(mensagem);
        }
      } finally {
        setCarregando(false);
      }
    },
    [encerrarSessaoLocal, slug],
  );

  useEffect(() => {
    let ativo = true;
    void (async () => {
      const publico = await obterSitePublico(slug);
      if (!ativo) return;
      if (publico.suspenso) {
        setSuspenso(true);
        return;
      }
      if (publico.encontrado && publico.config) {
        setNomeEntrada(publico.config.nomeNegocio);
        setLogoEntrada(publico.config.logo ?? null);
      }
    })();

    const sessaoSalva = lerSessao(slug);
    if (sessaoSalva) {
      setSessao(sessaoSalva);
      void carregarPainel(sessaoSalva.token);
    }
    return () => {
      ativo = false;
    };
  }, [carregarPainel, slug]);

  const handleEntrar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    setErro(null);
    setAviso(null);
    if (!senha) {
      setErro('Digite a senha do painel.');
      return;
    }
    setEntrando(true);
    try {
      const resultado = await donoLogin(slug, senha);
      const novaSessao = { token: resultado.token, expira_em: resultado.expira_em };
      salvarSessao(slug, novaSessao);
      setSessao(novaSessao);
      setSenha('');
      await carregarPainel(resultado.token);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Senha incorreta ou acesso não liberado.');
    } finally {
      setEntrando(false);
    }
  };

  const handleSair = async () => {
    if (sessao) await donoLogout(slug, sessao.token);
    encerrarSessaoLocal();
    setAviso('Você saiu do painel.');
  };

  const executar = async (id: string, acao: () => Promise<void>, sucesso: string) => {
    if (!sessao) return;
    setBusyId(id);
    setErro(null);
    setAviso(null);
    try {
      await acao();
      await carregarPainel(sessao.token);
      setAviso(sucesso);
    } catch (err) {
      const mensagem = err instanceof Error ? err.message : 'Não foi possível concluir.';
      if (/sessão expirada/i.test(mensagem)) encerrarSessaoLocal(mensagem);
      else setErro(mensagem);
    } finally {
      setBusyId(null);
    }
  };

  const alterarStatus = (ag: DonoAgendamento, status: AgendamentoStatus) => {
    if (status === 'cancelado' && !window.confirm(`Cancelar o horário de ${ag.nome_cliente}?`)) {
      return;
    }
    void executar(
      ag.id,
      async () => {
        if (!sessao) return;
        await donoAlterarStatus({
          slug,
          token: sessao.token,
          agendamentoId: ag.id,
          status,
        });
      },
      status === 'concluido'
        ? 'Atendimento marcado como concluído.'
        : status === 'faltou'
          ? 'Marcado como falta.'
          : status === 'cancelado'
            ? 'Horário cancelado e liberado.'
            : 'Horário confirmado de novo.',
    );
  };

  const abrirRemarcar = (ag: DonoAgendamento) => {
    setRemarcarAlvo(ag);
    setRemarcarData(formatarDataIsoSP(ag.inicio));
    setRemarcarHora(formatarHoraSP(ag.inicio));
    setRemarcarProf('');
  };

  const confirmarRemarcar = () => {
    if (!remarcarAlvo || !sessao) return;
    let novoInicio: Date;
    try {
      novoInicio = spParaUtcDate(remarcarData, remarcarHora);
    } catch {
      setErro('Escolha uma data e um horário válidos para remarcar.');
      return;
    }
    const alvo = remarcarAlvo;
    void executar(
      alvo.id,
      async () => {
        await donoRemarcar({
          slug,
          token: sessao.token,
          agendamentoId: alvo.id,
          novoInicioIso: novoInicio.toISOString(),
          profissionalCodigo: remarcarProf === 'qualquer' ? null : remarcarProf || null,
          alterarProfissional: remarcarProf !== '',
        });
        setRemarcarAlvo(null);
      },
      'Horário remarcado.',
    );
  };

  const criarBloqueio = () => {
    if (!sessao) return;
    let inicio: Date;
    let fim: Date;
    try {
      if (bloqueioDiaInteiro) {
        inicio = spParaUtcDate(bloqueioData, '00:00');
        fim = spParaUtcDate(somarDiasIso(bloqueioData, 1), '00:00');
      } else {
        inicio = spParaUtcDate(bloqueioData, bloqueioInicio);
        fim = spParaUtcDate(bloqueioData, bloqueioFim);
      }
    } catch {
      setErro('Escolha uma data e horários válidos para bloquear.');
      return;
    }
    if (fim <= inicio) {
      setErro('O fim do bloqueio precisa ser depois do início.');
      return;
    }
    void executar(
      'bloqueio',
      async () => {
        await donoCriarBloqueio({
          slug,
          token: sessao.token,
          inicioIso: inicio.toISOString(),
          fimIso: fim.toISOString(),
          profissionalCodigo: bloqueioProf || null,
          motivo: bloqueioMotivo,
        });
        setBloqueioMotivo('');
      },
      'Horário bloqueado. Ninguém consegue agendar nesse período.',
    );
  };

  const trocarSenha = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!sessao) return;
    const erroSenha = validarSenhaDono(novaSenha);
    if (erroSenha) {
      setErro(erroSenha);
      return;
    }
    if (novaSenha !== novaSenha2) {
      setErro('A nova senha não confere. Digite a mesma senha duas vezes.');
      return;
    }
    void executar(
      'senha',
      async () => {
        await donoTrocarSenha({
          slug,
          token: sessao.token,
          senhaAtual,
          novaSenha,
        });
        setSenhaAtual('');
        setNovaSenha('');
        setNovaSenha2('');
      },
      'Senha trocada. Use a nova senha na próxima entrada.',
    );
  };

  const copiar = async (texto: string, rotulo: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(rotulo);
      window.setTimeout(() => setCopiado(null), 2500);
    } catch {
      setErro('Não foi possível copiar. Segure o link e copie manualmente.');
    }
  };

  const hojeIso = obterPartesSaoPaulo().dataIso;
  const agendamentosVisiveis = useMemo(() => {
    if (!painel) return [];
    const ordenados = [...painel.agendamentos].sort(
      (a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime(),
    );
    if (visao === 'hoje') {
      return ordenados.filter((ag) => formatarDataIsoSP(ag.inicio) === hojeIso);
    }
    if (visao === 'dia') {
      return ordenados.filter((ag) => formatarDataIsoSP(ag.inicio) === diaSelecionado);
    }
    return ordenados.filter((ag) => formatarDataIsoSP(ag.inicio) >= hojeIso);
  }, [diaSelecionado, hojeIso, painel, visao]);

  const grupos = useMemo(() => agruparPorDia(agendamentosVisiveis), [agendamentosVisiveis]);
  const bloqueiosFuturos = useMemo(() => {
    if (!painel) return [];
    const agora = Date.now();
    return painel.bloqueios
      .filter((b) => {
        const fim = new Date(b.fim).getTime();
        return Number.isFinite(fim) && fim > agora;
      })
      .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  }, [painel]);

  const nomeNegocio = painel?.nome_negocio ?? nomeEntrada ?? 'Painel do dono';
  const logoUrl = logoSegura(painel?.logo ?? logoEntrada);
  const acento = corSegura(painel?.cor_destaque ?? painel?.cor_principal);
  const linkPublico = linkSitePublico(window.location.origin, slug);

  if (!sessao || !painel) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900">
        <div className="mx-auto w-full max-w-md">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col items-center text-center">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={nomeNegocio}
                  className="h-16 w-16 rounded-2xl object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 text-white">
                  <Lock className="h-7 w-7" />
                </div>
              )}
              <h1 className="mt-4 text-xl font-bold">{nomeNegocio}</h1>
              <p className="mt-1 text-sm text-slate-500">Painel do dono</p>
            </div>

            {suspenso ? (
              <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                Este site está suspenso no momento. Fale com o administrador para reativar.
              </div>
            ) : carregando && sessao ? (
              <div className="mt-8 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin" />
                Abrindo seu painel...
              </div>
            ) : (
              <form onSubmit={handleEntrar} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="dono-senha" className="text-sm font-semibold">
                    Senha do painel
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="dono-senha"
                      type={mostrarSenha ? 'text' : 'password'}
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Digite sua senha"
                      className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3.5 pr-12 text-base outline-none focus:border-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha((v) => !v)}
                      aria-label={mostrarSenha ? 'Esconder senha' : 'Mostrar senha'}
                      className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                    >
                      {mostrarSenha ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                {erro && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    {erro}
                  </div>
                )}
                {aviso && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {aviso}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={entrando}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-base font-bold text-white disabled:opacity-60"
                >
                  {entrando && <Loader2 className="h-5 w-5 animate-spin" />}
                  Entrar
                </button>
                <p className="text-center text-xs leading-relaxed text-slate-500">
                  Esqueceu a senha? Peça uma nova para quem fez seu site.
                </p>
              </form>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            <Link to={`/s/${encodeURIComponent(slug)}`} className="font-semibold underline">
              Ver o site público
            </Link>
          </p>
        </div>
      </main>
    );
  }

  const financeiro = painel.financeiro;
  const agendamentosHoje = painel.agendamentos.filter(
    (ag) => formatarDataIsoSP(ag.inicio) === hojeIso && ag.status !== 'cancelado',
  ).length;

  return (
    <main className="min-h-screen bg-slate-100 pb-24 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3">
          {logoUrl ? (
            <img src={logoUrl} alt="" className="h-11 w-11 rounded-xl object-cover" />
          ) : (
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: acento }}
            >
              <CalendarDays className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold">{painel.nome_negocio}</h1>
            <p className="text-xs text-slate-500">
              Painel do dono · {painel.publicado ? 'site no ar' : 'site em rascunho'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void carregarPainel(sessao.token)}
            aria-label="Atualizar"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600"
          >
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => void handleSair()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        {erro && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {erro}
          </div>
        )}
        {aviso && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {aviso}
          </div>
        )}

        <section className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Hoje
            </p>
            <p className="mt-1 text-lg font-bold sm:text-xl">{agendamentosHoje}</p>
            <p className="text-xs text-slate-500">agendamentos</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Recebido hoje
            </p>
            <p className="mt-1 truncate text-lg font-bold sm:text-xl">
              {formatarReais(financeiro.hoje.recebido)}
            </p>
            <p className="text-xs text-slate-500">{financeiro.hoje.concluidos} concluídos</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Previsto hoje
            </p>
            <p className="mt-1 truncate text-lg font-bold sm:text-xl">
              {formatarReais(financeiro.hoje.previsto)}
            </p>
            <p className="text-xs text-slate-500">{financeiro.hoje.confirmados} confirmados</p>
          </div>
        </section>

        {aba === 'agenda' && (
          <>
            <section className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Agenda</h2>
                {!painel.agenda_ativa && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                    Agendamento online desligado
                  </span>
                )}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
                {(
                  [
                    ['hoje', 'Hoje'],
                    ['proximos', 'Próximos'],
                    ['dia', 'Um dia'],
                  ] as Array<[VisaoAgenda, string]>
                ).map(([valor, rotulo]) => (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setVisao(valor)}
                    className={`min-h-[42px] rounded-xl px-2 text-sm font-semibold ${
                      visao === valor ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    {rotulo}
                  </button>
                ))}
              </div>

              {visao === 'dia' && (
                <input
                  type="date"
                  value={diaSelecionado}
                  onChange={(e) => setDiaSelecionado(e.target.value)}
                  className="mt-3 w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
                />
              )}

              {grupos.length === 0 ? (
                <div className="py-10 text-center">
                  <CalendarDays className="mx-auto h-9 w-9 text-slate-300" />
                  <p className="mt-3 font-semibold">Nenhum agendamento aqui</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Quando um cliente agendar pelo site, ele aparece nesta lista.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-6">
                  {grupos.map((grupo) => (
                    <div key={grupo.dataIso}>
                      <h3 className="text-sm font-bold text-slate-700">
                        {rotuloDia(grupo.dataIso)}
                        <span className="ml-2 font-normal text-slate-400">
                          {grupo.dataIso.split('-').reverse().join('/')}
                        </span>
                      </h3>
                      <div className="mt-2 space-y-3">
                        {grupo.itens.map((ag) => {
                          const whats = linkWhatsAppCliente(
                            ag.telefone,
                            `Olá, ${ag.nome_cliente}! Aqui é da ${painel.nome_negocio}.`,
                          );
                          const ocupado = busyId === ag.id;
                          return (
                            <article
                              key={ag.id}
                              className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-lg font-bold leading-tight">
                                    {formatarHoraSP(ag.inicio)}
                                    <span className="text-sm font-semibold text-slate-500">
                                      {' '}
                                      às {formatarHoraSP(ag.fim)}
                                    </span>
                                  </p>
                                  <p className="mt-1 font-semibold">{ag.nome_cliente}</p>
                                  <p className="text-sm text-slate-600">
                                    {ag.servicos.map((s) => s.nome).join(' + ') || 'Serviço'}
                                  </p>
                                  <p className="text-sm text-slate-500">
                                    {ag.profissional_nome
                                      ? `Com ${ag.profissional_nome}`
                                      : 'Qualquer profissional'}
                                    {' · '}
                                    {formatarReais(ag.valor_servico ?? ag.preco_total)}
                                  </p>
                                  {ag.observacao && (
                                    <p className="mt-1 text-sm text-slate-500">
                                      Obs.: {ag.observacao}
                                    </p>
                                  )}
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${CLASSE_STATUS[ag.status]}`}
                                >
                                  {ROTULO_STATUS[ag.status]}
                                </span>
                              </div>

                              <div className="mt-3 flex flex-wrap gap-2">
                                {whats && (
                                  <a
                                    href={whats}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-sm font-bold text-white"
                                  >
                                    <MessageCircle className="h-4 w-4" />
                                    WhatsApp
                                  </a>
                                )}
                                {ag.status === 'confirmado' ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={ocupado}
                                      onClick={() => alterarStatus(ag, 'concluido')}
                                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-sm font-bold text-white disabled:opacity-60"
                                    >
                                      <Check className="h-4 w-4" />
                                      Concluído
                                    </button>
                                    <button
                                      type="button"
                                      disabled={ocupado}
                                      onClick={() => alterarStatus(ag, 'faltou')}
                                      className="min-h-[42px] rounded-xl border border-amber-300 bg-amber-50 px-3 text-sm font-bold text-amber-800 disabled:opacity-60"
                                    >
                                      Faltou
                                    </button>
                                    <button
                                      type="button"
                                      disabled={ocupado}
                                      onClick={() => abrirRemarcar(ag)}
                                      className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 disabled:opacity-60"
                                    >
                                      Remarcar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={ocupado}
                                      onClick={() => alterarStatus(ag, 'cancelado')}
                                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-sm font-bold text-rose-700 disabled:opacity-60"
                                    >
                                      <X className="h-4 w-4" />
                                      Cancelar
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={ocupado}
                                    onClick={() => alterarStatus(ag, 'confirmado')}
                                    className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 disabled:opacity-60"
                                  >
                                    Confirmar de novo
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Ban className="h-5 w-5 text-slate-700" />
                <h2 className="text-lg font-bold">Folga / bloquear horário</h2>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Nesse período ninguém consegue agendar pelo site. Bloquear não cancela
                agendamentos que já existem.
              </p>

              <div className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-sm font-semibold">Data</span>
                    <input
                      type="date"
                      value={bloqueioData}
                      min={hojeIso}
                      onChange={(e) => setBloqueioData(e.target.value)}
                      className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm font-semibold">Quem vai folgar?</span>
                    <select
                      value={bloqueioProf}
                      onChange={(e) => setBloqueioProf(e.target.value)}
                      className="mt-1 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-slate-900"
                    >
                      <option value="">Estabelecimento inteiro</option>
                      {painel.profissionais
                        .filter((p) => p.ativo)
                        .map((p) => (
                          <option key={p.codigo} value={p.codigo}>
                            {p.nome}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>

                <label className="flex min-h-[48px] items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3">
                  <span className="text-sm font-semibold">Dia inteiro</span>
                  <input
                    type="checkbox"
                    checked={bloqueioDiaInteiro}
                    onChange={(e) => setBloqueioDiaInteiro(e.target.checked)}
                    className="h-6 w-6 accent-slate-900"
                  />
                </label>

                {!bloqueioDiaInteiro && (
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-sm font-semibold">Das</span>
                      <input
                        type="time"
                        value={bloqueioInicio}
                        onChange={(e) => setBloqueioInicio(e.target.value)}
                        className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
                      />
                    </label>
                    <label className="block">
                      <span className="text-sm font-semibold">Até</span>
                      <input
                        type="time"
                        value={bloqueioFim}
                        onChange={(e) => setBloqueioFim(e.target.value)}
                        className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
                      />
                    </label>
                  </div>
                )}

                <input
                  type="text"
                  value={bloqueioMotivo}
                  maxLength={120}
                  onChange={(e) => setBloqueioMotivo(e.target.value)}
                  placeholder="Motivo (opcional): folga, médico, feriado..."
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
                />

                <button
                  type="button"
                  disabled={busyId === 'bloqueio'}
                  onClick={criarBloqueio}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 text-base font-bold text-white disabled:opacity-60"
                >
                  {busyId === 'bloqueio' && <Loader2 className="h-5 w-5 animate-spin" />}
                  Bloquear
                </button>
              </div>

              {bloqueiosFuturos.length > 0 && (
                <div className="mt-5 space-y-2">
                  <h3 className="text-sm font-bold text-slate-700">Bloqueios marcados</h3>
                  {bloqueiosFuturos.map((bloqueio) => {
                    const profissional = painel.profissionais.find(
                      (p) => p.codigo === bloqueio.profissional_codigo,
                    );
                    const diaInteiro =
                      formatarHoraSP(bloqueio.inicio) === '00:00' &&
                      formatarHoraSP(bloqueio.fim) === '00:00';
                    return (
                      <div
                        key={bloqueio.id}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {formatarDataSP(bloqueio.inicio)}
                            {diaInteiro
                              ? ' · dia inteiro'
                              : ` · ${formatarHoraSP(bloqueio.inicio)} às ${formatarHoraSP(bloqueio.fim)}`}
                          </p>
                          <p className="truncate text-sm text-slate-500">
                            {profissional ? profissional.nome : 'Estabelecimento inteiro'}
                            {bloqueio.motivo ? ` · ${bloqueio.motivo}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === bloqueio.id}
                          onClick={() =>
                            void executar(
                              bloqueio.id,
                              async () => {
                                await donoRemoverBloqueio({
                                  slug,
                                  token: sessao.token,
                                  bloqueioId: bloqueio.id,
                                });
                              },
                              'Bloqueio removido. O horário voltou a ficar livre.',
                            )
                          }
                          className="min-h-[42px] shrink-0 rounded-xl border border-rose-200 bg-white px-3 text-sm font-bold text-rose-700 disabled:opacity-60"
                        >
                          Remover
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {aba === 'financeiro' && (
          <section className="space-y-3">
            {(
              [
                ['Hoje', financeiro.hoje],
                ['Esta semana', financeiro.semana],
                ['Este mês', financeiro.mes],
              ] as const
            ).map(([rotulo, periodo]) => (
              <article
                key={rotulo}
                className="rounded-3xl border border-slate-200 bg-white p-5"
              >
                <h2 className="text-lg font-bold">{rotulo}</h2>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-emerald-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                      Recebido
                    </p>
                    <p className="mt-1 text-xl font-bold text-emerald-900">
                      {formatarReais(periodo.recebido)}
                    </p>
                    <p className="text-xs text-emerald-700">
                      {periodo.concluidos} atendimentos concluídos
                    </p>
                  </div>
                  <div className="rounded-2xl bg-sky-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                      Previsto
                    </p>
                    <p className="mt-1 text-xl font-bold text-sky-900">
                      {formatarReais(periodo.previsto)}
                    </p>
                    <p className="text-xs text-sky-700">
                      {periodo.confirmados} horários confirmados
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-600">
                  Ticket médio dos concluídos:{' '}
                  <strong className="text-slate-900">
                    {formatarReais(periodo.ticket_medio)}
                  </strong>
                </p>
              </article>
            ))}
            <p className="px-1 text-xs leading-relaxed text-slate-500">
              Recebido conta só atendimento marcado como Concluído. Previsto conta os
              horários Confirmados do período.
            </p>
          </section>
        )}

        {aba === 'site' && (
          <div className="space-y-4">
            <section className="rounded-3xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-slate-700" />
                <h2 className="text-lg font-bold">Meu site</h2>
              </div>
              <p className="mt-2 break-all rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                {linkPublico}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void copiar(linkPublico, 'site')}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-900 px-3 font-bold text-white"
                >
                  <Copy className="h-4 w-4" />
                  {copiado === 'site' ? 'Copiado!' : 'Copiar link'}
                </button>
                <a
                  href={linkPublico}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-3 font-bold text-slate-800"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir site
                </a>
              </div>
              {(painel.endereco || painel.whatsapp) && (
                <div className="mt-4 space-y-1 text-sm text-slate-600">
                  {painel.endereco && <p>{painel.endereco}</p>}
                  {painel.whatsapp && <p>WhatsApp do negócio: {painel.whatsapp}</p>}
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold">Serviços e preços</h2>
              {painel.servicos.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Nenhum serviço cadastrado.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {painel.servicos.map((servico) => (
                    <li key={servico.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{servico.nome}</p>
                        <p className="text-sm text-slate-500">
                          {servico.duracao_min ? `${servico.duracao_min} min` : ''}
                          {servico.esgotado ? ' · indisponível' : ''}
                        </p>
                      </div>
                      <p className="shrink-0 font-bold">
                        {servico.preco === null || servico.preco === undefined
                          ? 'Sob consulta'
                          : `${servico.preco_a_partir ? 'a partir de ' : ''}${formatarReais(servico.preco)}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-slate-500">
                Para mudar serviço ou preço, peça para quem fez seu site.
              </p>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold">Horários de funcionamento</h2>
              <ul className="mt-3 divide-y divide-slate-100">
                {painel.horarios.map((horario) => (
                  <li
                    key={horario.dia}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="font-semibold">{horario.dia}</span>
                    <span className={horario.aberto ? 'text-slate-700' : 'text-slate-400'}>
                      {horario.aberto ? `${horario.abre} às ${horario.fecha}` : 'Fechado'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-slate-700" />
                <h2 className="text-lg font-bold">Trocar minha senha</h2>
              </div>
              <form onSubmit={trocarSenha} className="mt-4 space-y-3">
                <input
                  type="password"
                  value={senhaAtual}
                  onChange={(e) => setSenhaAtual(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Senha atual"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3.5 text-base outline-none focus:border-slate-900"
                />
                <input
                  type="password"
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Nova senha (mínimo 10 caracteres)"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3.5 text-base outline-none focus:border-slate-900"
                />
                <input
                  type="password"
                  value={novaSenha2}
                  onChange={(e) => setNovaSenha2(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Repita a nova senha"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3.5 text-base outline-none focus:border-slate-900"
                />
                <button
                  type="submit"
                  disabled={busyId === 'senha'}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 font-bold text-white disabled:opacity-60"
                >
                  {busyId === 'senha' && <Loader2 className="h-5 w-5 animate-spin" />}
                  Trocar senha
                </button>
              </form>
            </section>
          </div>
        )}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto grid w-full max-w-3xl grid-cols-3 px-4 py-2">
          {(
            [
              ['agenda', 'Agenda', CalendarDays],
              ['financeiro', 'Financeiro', Wallet],
              ['site', 'Meu site', Globe],
            ] as const
          ).map(([valor, rotulo, Icone]) => (
            <button
              key={valor}
              type="button"
              onClick={() => setAba(valor)}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold ${
                aba === valor ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              <Icone className="h-5 w-5" />
              {rotulo}
            </button>
          ))}
        </div>
      </nav>

      {remarcarAlvo && (
        <div className="fixed inset-0 z-30 flex items-end bg-slate-950/50 p-3 sm:items-center sm:justify-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Remarcar horário</h2>
                <p className="text-sm text-slate-500">
                  {remarcarAlvo.nome_cliente} ·{' '}
                  {remarcarAlvo.servicos.map((s) => s.nome).join(' + ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRemarcarAlvo(null)}
                aria-label="Fechar"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm font-semibold">Nova data</span>
                  <input
                    type="date"
                    value={remarcarData}
                    min={hojeIso}
                    onChange={(e) => setRemarcarData(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-slate-300 px-3 py-3 text-base outline-none focus:border-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold">Novo horário</span>
                  <input
                    type="time"
                    value={remarcarHora}
                    onChange={(e) => setRemarcarHora(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-slate-300 px-3 py-3 text-base outline-none focus:border-slate-900"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-sm font-semibold">Profissional</span>
                <select
                  value={remarcarProf}
                  onChange={(e) => setRemarcarProf(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-slate-900"
                >
                  <option value="">
                    Manter atual
                    {remarcarAlvo.profissional_nome
                      ? ` (${remarcarAlvo.profissional_nome})`
                      : ''}
                  </option>
                  <option value="qualquer">Qualquer profissional</option>
                  {painel.profissionais
                    .filter((p) => p.ativo)
                    .map((p) => (
                      <option key={p.codigo} value={p.codigo}>
                        {p.nome}
                      </option>
                    ))}
                </select>
              </label>
              <p className="text-xs text-slate-500">
                Se o novo horário estiver ocupado ou fora do expediente, nada é alterado.
              </p>
              <button
                type="button"
                disabled={busyId === remarcarAlvo.id}
                onClick={confirmarRemarcar}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 font-bold text-white disabled:opacity-60"
              >
                {busyId === remarcarAlvo.id && <Loader2 className="h-5 w-5 animate-spin" />}
                Confirmar remarcação
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
