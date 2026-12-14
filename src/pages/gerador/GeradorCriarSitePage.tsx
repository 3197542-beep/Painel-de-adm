import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  ImagePlus,
  LayoutGrid,
  Monitor,
  Palette,
  Plus,
  Rocket,
  Save,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  UserPlus,
  UtensilsCrossed,
} from 'lucide-react';
import { ImagemSiteField } from '../../components/ImagemSiteField';
import { SitePreviewModal } from '../../components/SitePreviewModal';
import { useClientes } from '../../contexts/ClientesContext';
import { useSites } from '../../contexts/SitesContext';
import { verificarSlugDisponivel } from '../../data/sitesRepo';
import { AGENDA_CONFIG_PADRAO, clampDuracaoMin } from '../../lib/agenda';
import { aplicarMascaraWhatsApp, extrairDigitos } from '../../lib/metricas';
import {
  MAX_TOTAL_SITE_IMAGENS_BYTES,
  calcularBytesTotaisImagensSite,
  enviarImagemParaStorage,
  processarArquivoImagemNavegador,
  resolverSrcImagemSite,
  validarLimiteTotalSiteImagens,
} from '../../lib/midia';
import { appMode } from '../../lib/supabase';
import {
  HEX_COR_REGEX,
  SiteConfigSchema,
  TEMPLATE_IDS,
  clonarConfig,
  linkHttpsSeguro,
  normalizarSlug,
  validarLinkHttps,
  validarSlug,
} from '../../sites/schema';
import { SiteRenderer } from '../../sites/SiteRenderer';
import { TEMPLATES_LISTA, clonarDefaultConfig, obterTemplate } from '../../sites/templates';
import type {
  PassoGradeMin,
  SiteAgendaConfig,
  SiteConfig,
  SiteDestaqueCard,
  SiteGerado,
  SiteHorarioItem,
  SiteSecoesVisibilidade,
  SiteServicoItem,
  TemplateId,
} from '../../sites/types';

interface GeradorCriarSitePageProps {
  onAddCliente: () => void;
}

const PASSOS = [
  { numero: 1, titulo: 'Cliente' },
  { numero: 2, titulo: 'Modelo' },
  { numero: 3, titulo: 'Personalização' },
  { numero: 4, titulo: 'Revisão e Publicação' },
] as const;

function isTemplateIdValido(valor: string | null): valor is TemplateId {
  return Boolean(valor && (TEMPLATE_IDS as readonly string[]).includes(valor));
}

/** Preserva os adicionais do cardápio (liga/desliga) ao reconstruir os itens. */
function sanitizarAdicionais(
  adicionais: SiteServicoItem['adicionais'],
): SiteServicoItem['adicionais'] {
  if (!adicionais || adicionais.length === 0) return undefined;
  const limpos = adicionais
    .filter((a) => a && a.id?.trim() && a.nome?.trim() && Number.isFinite(a.preco) && a.preco >= 0)
    .slice(0, 12)
    .map((a) => ({
      id: a.id.trim().slice(0, 60),
      nome: a.nome.trim().slice(0, 60),
      preco: Math.round(a.preco * 100) / 100,
      ...(typeof a.maxQuantidade === 'number' && a.maxQuantidade >= 1
        ? { maxQuantidade: Math.min(20, Math.trunc(a.maxQuantidade)) }
        : {}),
    }));
  return limpos.length > 0 ? limpos : undefined;
}

/** Preserva os grupos de escolha (obrigatórios/opcionais) ao reconstruir os itens. */
function sanitizarGruposEscolha(
  grupos: SiteServicoItem['gruposEscolha'],
): SiteServicoItem['gruposEscolha'] {
  if (!grupos || grupos.length === 0) return undefined;
  const limpos = grupos
    .filter((g) => g && g.id?.trim() && g.titulo?.trim() && Array.isArray(g.opcoes))
    .slice(0, 6)
    .map((g) => ({
      id: g.id.trim().slice(0, 60),
      titulo: g.titulo.trim().slice(0, 80),
      obrigatorio: Boolean(g.obrigatorio),
      ...(typeof g.minEscolhas === 'number'
        ? { minEscolhas: Math.max(0, Math.min(12, Math.trunc(g.minEscolhas))) }
        : {}),
      ...(typeof g.maxEscolhas === 'number'
        ? { maxEscolhas: Math.max(1, Math.min(12, Math.trunc(g.maxEscolhas))) }
        : {}),
      opcoes: g.opcoes
        .filter((o) => o && o.id?.trim() && o.nome?.trim())
        .slice(0, 12)
        .map((o) => ({
          id: o.id.trim().slice(0, 60),
          nome: o.nome.trim().slice(0, 80),
          precoExtra:
            typeof o.precoExtra === 'number' && Number.isFinite(o.precoExtra) && o.precoExtra > 0
              ? Math.round(o.precoExtra * 100) / 100
              : 0,
        })),
    }))
    .filter((g) => g.opcoes.length > 0);
  return limpos.length > 0 ? limpos : undefined;
}

/** Preço promocional válido (menor que o preço cheio) ou undefined. */
function sanitizarPrecoPromocional(s: SiteServicoItem): number | undefined {
  const promo = s.precoPromocional;
  if (
    typeof promo === 'number' &&
    Number.isFinite(promo) &&
    promo >= 0 &&
    typeof s.preco === 'number' &&
    promo < s.preco
  ) {
    return Math.round(promo * 100) / 100;
  }
  return undefined;
}

function formatarTelefoneMask(valor: string): string {
  const digits = extrairDigitos(valor).slice(0, 13);
  if (digits.length === 10 || digits.length === 11) {
    return aplicarMascaraWhatsApp(digits);
  }
  return digits;
}

function construirConfigParaPreview(draft: SiteConfig, fallbackTemplate: TemplateId): SiteConfig {
  const base = clonarDefaultConfig(fallbackTemplate);
  const nome = draft.nomeNegocio.trim() || base.nomeNegocio;
  const frase = draft.fraseDestaque.trim() || base.fraseDestaque;
  const sobre = draft.sobre.trim() || base.sobre;
  const corPrincipal = HEX_COR_REGEX.test(draft.corPrincipal)
    ? draft.corPrincipal
    : base.corPrincipal;
  const corDestaque = HEX_COR_REGEX.test(draft.corDestaque)
    ? draft.corDestaque
    : base.corDestaque;
  const endereco = draft.endereco.trim() || base.endereco;
  const waDigitos = extrairDigitos(draft.whatsapp);
  const whatsapp =
    waDigitos.length >= 10 && waDigitos.length <= 15 ? draft.whatsapp : base.whatsapp;

  const servicosLimpos: SiteServicoItem[] = draft.servicos
    .filter((s) => s.nome.trim().length > 0)
    .slice(0, 24)
    .map((s, idx) => ({
      id: s.id || `item-${idx + 1}`,
      nome: s.nome.trim().slice(0, 100),
      descricao: s.descricao.trim().slice(0, 260),
      preco: typeof s.preco === 'number' && Number.isFinite(s.preco) && s.preco >= 0 ? s.preco : null,
      duracao_min: clampDuracaoMin(s.duracao_min, 30),
      intervalo_min:
        typeof s.intervalo_min === 'number' && s.intervalo_min >= 0 && s.intervalo_min <= 30
          ? Math.round(s.intervalo_min)
          : 0,
      preco_a_partir: Boolean(s.preco_a_partir),
      categoria: s.categoria?.trim().slice(0, 40) || undefined,
      esgotado: Boolean(s.esgotado),
      destaque: Boolean(s.destaque),
      foto: s.foto || undefined,
      fotoAlt: s.foto ? (s.fotoAlt?.trim() || s.nome.trim() || 'Foto do item').slice(0, 140) : undefined,
      precoPromocional: sanitizarPrecoPromocional(s),
      adicionais: sanitizarAdicionais(s.adicionais),
      ...(typeof s.adicionaisLimite === 'number' && s.adicionaisLimite >= 1
        ? { adicionaisLimite: Math.min(50, Math.trunc(s.adicionaisLimite)) }
        : {}),
      gruposEscolha: sanitizarGruposEscolha(s.gruposEscolha),
    }));

  const candidato: SiteConfig = {
    nomeNegocio: nome.slice(0, 120),
    slogan: draft.slogan?.trim().slice(0, 80) || undefined,
    heroSelo: draft.heroSelo?.trim().slice(0, 80) || undefined,
    heroPalavraDestaque: draft.heroPalavraDestaque?.trim().slice(0, 60) || undefined,
    fraseDestaque: frase.slice(0, 220),
    sobre: sobre.slice(0, 1200),
    corPrincipal,
    corDestaque,
    tema: draft.tema === 'claro' ? 'claro' : 'escuro',
    logo: draft.logo?.url
      ? { url: draft.logo.url, alt: (draft.logo.alt || nome).slice(0, 140) }
      : null,
    heroFoto: draft.heroFoto?.url
      ? { url: draft.heroFoto.url, alt: (draft.heroFoto.alt || nome).slice(0, 140) }
      : null,
    galeria: (draft.galeria ?? []).filter((g) => g.url && g.alt.trim()).slice(0, 12),
    secoes: draft.secoes ?? base.secoes,
    destaques: (draft.destaques ?? base.destaques)?.filter((d) => d.titulo.trim().length > 0),
    numeros: (draft.numeros ?? []).filter((n) => n.valor.trim() && n.rotulo.trim()),
    depoimentos: (draft.depoimentos ?? []).filter((d) => d.autor.trim() && d.texto.trim()),
    restaurante: draft.restaurante ?? base.restaurante,
    servicos: draft.servicos.length === 0 ? [] : servicosLimpos.length > 0 ? servicosLimpos : base.servicos,
    horarios: draft.horarios.length === 7 ? draft.horarios : base.horarios,
    whatsapp,
    mensagemWhatsapp: draft.mensagemWhatsapp.trim().slice(0, 250),
    endereco: endereco.slice(0, 255),
    linkMapa: validarLinkHttps(draft.linkMapa) ? draft.linkMapa.trim() : '',
    instagram: validarLinkHttps(draft.instagram) ? draft.instagram.trim() : '',
    agenda: draft.agenda ?? base.agenda,
  };

  const parsed = SiteConfigSchema.safeParse(candidato);
  return parsed.success ? parsed.data : base;
}

export function GeradorCriarSitePage({ onAddCliente }: GeradorCriarSitePageProps) {
  const { id: editingId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const { clientes } = useClientes();
  const { sites, loading: loadingSites, criarSite, editarSite } = useSites();

  const isEditMode = Boolean(editingId);
  const siteExistente = useMemo(
    () => (editingId ? sites.find((s) => s.id === editingId) ?? null : null),
    [editingId, sites],
  );

  const templateQuery = searchParams.get('template');
  const ideaQuery = (searchParams.get('idea') ?? '').trim().slice(0, 220);

  const initialTemplate: TemplateId = isTemplateIdValido(templateQuery)
    ? templateQuery
    : 'barbearia';

  const [passo, setPasso] = useState<number>(1);
  const [inicializado, setInicializado] = useState<boolean>(false);
  const [clienteId, setClienteId] = useState<string>('');
  const [templateId, setTemplateId] = useState<TemplateId>(initialTemplate);
  const [slug, setSlug] = useState<string>('');
  const [slugEditadoManualmente, setSlugEditadoManualmente] = useState<boolean>(false);
  const [config, setConfig] = useState<SiteConfig>(() => {
    const base = clonarDefaultConfig(initialTemplate);
    if (ideaQuery) {
      base.fraseDestaque = ideaQuery;
    }
    return base;
  });

  const [slugStatus, setSlugStatus] = useState<{
    checking: boolean;
    disponivel: boolean;
    erro?: string;
  }>({ checking: false, disponivel: true });

  const [mobileTab, setMobileTab] = useState<'editar' | 'preview'>('editar');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [templateModalId, setTemplateModalId] = useState<TemplateId | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedSite, setSavedSite] = useState<SiteGerado | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [galeriaErro, setGaleriaErro] = useState<string | null>(null);
  const galeriaInputRef = useRef<HTMLInputElement | null>(null);
  const pendingBlobsRef = useRef<Map<string, Blob>>(new Map());

  // Inicializa em modo edição quando o site for carregado
  useEffect(() => {
    if (isEditMode && siteExistente && !inicializado) {
      setClienteId(siteExistente.cliente_id);
      setTemplateId(siteExistente.template_id);
      setSlug(siteExistente.slug);
      setSlugEditadoManualmente(true);
      setConfig(clonarConfig(siteExistente.config));
      setPasso(3);
      setInicializado(true);
    }
  }, [inicializado, isEditMode, siteExistente]);

  // Se em modo criação e já houver um único cliente selecionado ou primeiro cliente
  useEffect(() => {
    if (!isEditMode && !clienteId && clientes.length > 0) {
      const primeiro = clientes[0];
      setClienteId(primeiro.id);
      const slugSugerido = normalizarSlug(primeiro.nome) || 'meu-site';
      setSlug(slugSugerido);
      setConfig((prev) => ({
        ...prev,
        nomeNegocio: primeiro.nome,
        whatsapp: extrairDigitos(primeiro.whatsapp) || prev.whatsapp,
        endereco: primeiro.endereco || prev.endereco,
      }));
    }
  }, [clienteId, clientes, isEditMode]);

  // Verificação assíncrona de slug (unicidade + formato + reservados)
  useEffect(() => {
    const limpo = normalizarSlug(slug);
    if (!limpo) {
      setSlugStatus({ checking: false, disponivel: false, erro: 'Informe um slug para a URL pública.' });
      return;
    }

    const validacao = validarSlug(limpo);
    if (!validacao.valido) {
      setSlugStatus({ checking: false, disponivel: false, erro: validacao.erro });
      return;
    }

    let cancelado = false;
    setSlugStatus((prev) => ({ ...prev, checking: true, erro: undefined }));

    const timer = window.setTimeout(() => {
      void verificarSlugDisponivel(limpo, editingId).then((res) => {
        if (!cancelado) {
          setSlugStatus({ checking: false, disponivel: res.disponivel, erro: res.erro });
        }
      });
    }, 200);

    return () => {
      cancelado = true;
      window.clearTimeout(timer);
    };
  }, [editingId, slug]);

  const clienteSelecionado = useMemo(
    () => clientes.find((c) => c.id === clienteId) ?? null,
    [clienteId, clientes],
  );

  const templateAtual = useMemo(() => obterTemplate(templateId), [templateId]);

  const configPreview = useMemo(
    () => construirConfigParaPreview(config, templateId),
    [config, templateId],
  );

  const handleSelectCliente = (idSelecionado: string) => {
    setClienteId(idSelecionado);
    setFormError(null);
    const cli = clientes.find((c) => c.id === idSelecionado);
    if (!cli || isEditMode) return;

    const candidatoSlug = normalizarSlug(cli.nome);
    if (!slugEditadoManualmente && candidatoSlug.length >= 3) {
      setSlug(candidatoSlug);
    }

    setConfig((prev) => ({
      ...prev,
      nomeNegocio: cli.nome,
      whatsapp: extrairDigitos(cli.whatsapp) || prev.whatsapp,
      endereco: cli.endereco || prev.endereco,
    }));
  };

  const handleSelectTemplate = (novoTemplate: TemplateId) => {
    setTemplateId(novoTemplate);
    setFormError(null);

    if (!isEditMode) {
      const novoBase = clonarDefaultConfig(novoTemplate);
      setConfig((prev) => ({
        ...novoBase,
        nomeNegocio: clienteSelecionado?.nome || prev.nomeNegocio || novoBase.nomeNegocio,
        whatsapp: extrairDigitos(clienteSelecionado?.whatsapp || prev.whatsapp) || novoBase.whatsapp,
        endereco: clienteSelecionado?.endereco || prev.endereco || novoBase.endereco,
        fraseDestaque: ideaQuery ? ideaQuery : novoBase.fraseDestaque,
      }));
    }
  };

  const updateConfigField = <K extends keyof SiteConfig>(campo: K, valor: SiteConfig[K]) => {
    setConfig((prev) => ({ ...prev, [campo]: valor }));
  };

  const updateServico = (index: number, patch: Partial<SiteServicoItem>) => {
    setConfig((prev) => {
      const copia = [...prev.servicos];
      copia[index] = { ...copia[index], ...patch };
      return { ...prev, servicos: copia };
    });
  };

  const addServico = () => {
    setConfig((prev) => {
      if (prev.servicos.length >= 24) return prev;
      return {
        ...prev,
        servicos: [
          ...prev.servicos,
          {
            id: `srv-${Date.now()}-${prev.servicos.length + 1}`,
            nome: '',
            descricao: '',
            preco: null,
            duracao_min: 30,
          },
        ],
      };
    });
  };

  const removeServico = (index: number) => {
    setConfig((prev) => ({
      ...prev,
      servicos: prev.servicos.filter((_, i) => i !== index),
    }));
  };

  const moveServico = (index: number, delta: -1 | 1) => {
    setConfig((prev) => {
      const destino = index + delta;
      if (destino < 0 || destino >= prev.servicos.length) return prev;
      const copia = [...prev.servicos];
      const [item] = copia.splice(index, 1);
      copia.splice(destino, 0, item);
      return { ...prev, servicos: copia };
    });
  };

  const updateHorario = (index: number, patch: Partial<SiteHorarioItem>) => {
    setConfig((prev) => {
      const copia = [...prev.horarios];
      copia[index] = { ...copia[index], ...patch };
      return { ...prev, horarios: copia };
    });
  };

  const updateAgenda = (patch: Partial<SiteAgendaConfig>) => {
    setConfig((prev) => ({
      ...prev,
      agenda: {
        ...AGENDA_CONFIG_PADRAO,
        ...(prev.agenda ?? {}),
        ...patch,
      },
    }));
  };

  const [novoBloqueioData, setNovoBloqueioData] = useState('');
  const [novoProfNome, setNovoProfNome] = useState('');
  const [novoProfEsp, setNovoProfEsp] = useState('');

  const registrarBlobPendente = (dataUrl: string, blob?: Blob) => {
    if (blob && dataUrl.startsWith('data:image/')) {
      pendingBlobsRef.current.set(dataUrl, blob);
    }
  };

  const toggleSecao = (chave: keyof SiteSecoesVisibilidade) => {
    setConfig((prev) => ({
      ...prev,
      secoes: {
        ...(prev.secoes ?? {}),
        [chave]: prev.secoes?.[chave] === false ? true : !(prev.secoes?.[chave] ?? false),
      },
    }));
  };

  const handleUploadGaleria = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setGaleriaErro(null);

    if ((config.galeria?.length ?? 0) >= 12) {
      setGaleriaErro('Limite máximo de 12 fotos na galeria atingido.');
      return;
    }

    try {
      const proc = await processarArquivoImagemNavegador(file, 'padrao');
      const limiteCheck = validarLimiteTotalSiteImagens(config, proc.bytes, null);
      if (!limiteCheck.valido) {
        setGaleriaErro(limiteCheck.erro || 'Limite total de 2 MB atingido.');
        return;
      }

      const siteIdAtivo = editingId ?? savedSite?.id;
      let urlFinal = proc.dataUrl;
      if (appMode === 'supabase' && siteIdAtivo) {
        urlFinal = await enviarImagemParaStorage({ siteId: siteIdAtivo, processada: proc });
      } else {
        registrarBlobPendente(proc.dataUrl, proc.blob);
      }

      const novoItem = {
        id: `gal-${Date.now()}`,
        url: urlFinal,
        alt: `Foto ${(config.galeria?.length ?? 0) + 1} — ${config.nomeNegocio}`.slice(0, 140),
      };
      updateConfigField('galeria', [...(config.galeria ?? []), novoItem]);
    } catch (err) {
      setGaleriaErro(err instanceof Error ? err.message : 'Erro ao processar foto.');
    }
  };

  const bytesFotosSite = useMemo(() => calcularBytesTotaisImagensSite(config), [config]);

  const validarPasso3 = async (): Promise<SiteConfig | null> => {
    setFormError(null);

    const slugLimpo = normalizarSlug(slug);
    const slugCheck = validarSlug(slugLimpo);
    if (!slugCheck.valido) {
      setFormError(slugCheck.erro || 'Slug inválido.');
      return null;
    }

    const disp = await verificarSlugDisponivel(slugLimpo, editingId);
    if (!disp.disponivel) {
      setSlugStatus({ checking: false, disponivel: false, erro: disp.erro });
      setFormError(disp.erro || 'Este slug já está em uso.');
      return null;
    }

    const servicosNormalizados = config.servicos.map((s, idx) => ({
      id: s.id.trim() || `srv-${idx + 1}`,
      nome: s.nome.trim(),
      descricao: s.descricao.trim(),
      preco: s.preco === null || s.preco === undefined ? null : Math.round(s.preco * 100) / 100,
      duracao_min: clampDuracaoMin(s.duracao_min, 30),
      intervalo_min:
        typeof s.intervalo_min === 'number' && s.intervalo_min >= 0 && s.intervalo_min <= 30
          ? Math.round(s.intervalo_min)
          : 0,
      preco_a_partir: Boolean(s.preco_a_partir),
      categoria: s.categoria?.trim() || undefined,
      esgotado: Boolean(s.esgotado),
      destaque: Boolean(s.destaque),
      foto: s.foto || undefined,
      fotoAlt: s.foto ? (s.fotoAlt?.trim() || s.nome.trim() || 'Foto do item').slice(0, 140) : undefined,
      precoPromocional: sanitizarPrecoPromocional(s),
      adicionais: sanitizarAdicionais(s.adicionais),
      ...(typeof s.adicionaisLimite === 'number' && s.adicionaisLimite >= 1
        ? { adicionaisLimite: Math.min(50, Math.trunc(s.adicionaisLimite)) }
        : {}),
      gruposEscolha: sanitizarGruposEscolha(s.gruposEscolha),
    }));

    const candidato: SiteConfig = {
      ...config,
      nomeNegocio: config.nomeNegocio.trim(),
      slogan: config.slogan?.trim() || undefined,
      heroSelo: config.heroSelo?.trim() || undefined,
      heroPalavraDestaque: config.heroPalavraDestaque?.trim() || undefined,
      fraseDestaque: config.fraseDestaque.trim(),
      sobre: config.sobre.trim(),
      corPrincipal: config.corPrincipal.trim(),
      corDestaque: config.corDestaque.trim(),
      logo: config.logo?.url ? { url: config.logo.url, alt: config.logo.alt.trim() } : null,
      heroFoto: config.heroFoto?.url
        ? { url: config.heroFoto.url, alt: config.heroFoto.alt.trim() }
        : null,
      galeria: (config.galeria ?? []).map((g) => ({
        id: g.id,
        url: g.url,
        alt: g.alt.trim(),
      })),
      whatsapp: extrairDigitos(config.whatsapp),
      mensagemWhatsapp: config.mensagemWhatsapp.trim(),
      endereco: config.endereco.trim(),
      linkMapa: config.linkMapa.trim(),
      instagram: config.instagram.trim(),
      servicos: servicosNormalizados,
      horarios: config.horarios.map((h) => ({
        dia: h.dia.trim(),
        aberto: Boolean(h.aberto),
        abre: h.abre.trim(),
        fecha: h.fecha.trim(),
      })),
      agenda: {
        ...AGENDA_CONFIG_PADRAO,
        ...(config.agenda ?? {}),
      },
    };

    const parsed = SiteConfigSchema.safeParse(candidato);
    if (!parsed.success) {
      const primeiroErro = parsed.error.issues[0];
      setFormError(primeiroErro?.message || 'Verifique os campos obrigatórios do site.');
      return null;
    }

    setSlug(slugLimpo);
    setConfig(parsed.data);
    return parsed.data;
  };

  const avancarPasso = async () => {
    setFormError(null);
    if (passo === 1) {
      if (!clienteId) {
        setFormError('Selecione ou cadastre um cliente antes de continuar.');
        return;
      }
      setPasso(2);
      return;
    }

    if (passo === 2) {
      setPasso(3);
      return;
    }

    if (passo === 3) {
      const validado = await validarPasso3();
      if (validado) {
        setPasso(4);
      }
    }
  };

  const handleSalvar = async (publicar: boolean) => {
    setFormError(null);
    if (!clienteId) {
      setFormError('Selecione um cliente no Passo 1.');
      setPasso(1);
      return;
    }

    const configValidada = await validarPasso3();
    if (!configValidada) {
      setPasso(3);
      return;
    }

    const slugLimpo = normalizarSlug(slug);
    setSaving(true);
    try {
      const enviarBlobsPendentes = async (siteIdReal: string, cfgBase: SiteConfig): Promise<SiteConfig> => {
        if (appMode !== 'supabase' || pendingBlobsRef.current.size === 0) return cfgBase;
        const clone = clonarConfig(cfgBase);

        const resolverPendente = async (urlAtual: string | undefined | null): Promise<string | undefined> => {
          if (!urlAtual) return undefined;
          const blob = pendingBlobsRef.current.get(urlAtual);
          if (!blob) return urlAtual;
          const ehJpg = blob.type === 'image/jpeg';
          const caminho = await enviarImagemParaStorage({
            siteId: siteIdReal,
            processada: {
              blob,
              dataUrl: urlAtual,
              width: 900,
              height: 900,
              bytes: blob.size,
              extensao: ehJpg ? 'jpg' : 'webp',
              mime: ehJpg ? 'image/jpeg' : 'image/webp',
            },
          });
          pendingBlobsRef.current.delete(urlAtual);
          return caminho;
        };

        if (clone.logo?.url) {
          const u = await resolverPendente(clone.logo.url);
          if (u) clone.logo.url = u;
        }
        if (clone.heroFoto?.url) {
          const u = await resolverPendente(clone.heroFoto.url);
          if (u) clone.heroFoto.url = u;
        }
        for (const s of clone.servicos) {
          if (s.foto) s.foto = await resolverPendente(s.foto);
        }
        for (const pr of clone.agenda?.profissionais ?? []) {
          if (pr.foto) pr.foto = await resolverPendente(pr.foto);
        }
        for (const g of clone.galeria ?? []) {
          const u = await resolverPendente(g.url);
          if (u) g.url = u;
        }
        return clone;
      };

      let resultado: SiteGerado;
      if (isEditMode && editingId) {
        const cfgFinal = await enviarBlobsPendentes(editingId, configValidada);
        resultado = await editarSite(editingId, {
          cliente_id: clienteId,
          slug: slugLimpo,
          template_id: templateId,
          template_version: templateAtual.version,
          config: cfgFinal,
          publicado: publicar,
        });
      } else if (savedSite) {
        const cfgFinal = await enviarBlobsPendentes(savedSite.id, configValidada);
        resultado = await editarSite(savedSite.id, {
          cliente_id: clienteId,
          slug: slugLimpo,
          template_id: templateId,
          template_version: templateAtual.version,
          config: cfgFinal,
          publicado: publicar,
        });
      } else {
        resultado = await criarSite({
          cliente_id: clienteId,
          slug: slugLimpo,
          template_id: templateId,
          template_version: templateAtual.version,
          config: configValidada,
          publicado: publicar,
        });
        if (appMode === 'supabase' && pendingBlobsRef.current.size > 0) {
          const cfgFinal = await enviarBlobsPendentes(resultado.id, resultado.config);
          resultado = await editarSite(resultado.id, { config: cfgFinal });
        }
      }
      setConfig(clonarConfig(resultado.config));
      setSavedSite(resultado);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível salvar o site.');
    } finally {
      setSaving(false);
    }
  };

  const slugFinal = savedSite?.slug ?? normalizarSlug(slug);
  const urlPublicaRelativa = `/s/${encodeURIComponent(slugFinal)}`;
  const urlPublicaCompleta =
    typeof window !== 'undefined' ? `${window.location.origin}${urlPublicaRelativa}` : urlPublicaRelativa;

  const linkCompartilharWhatsapp = linkHttpsSeguro(
    `https://wa.me/?text=${encodeURIComponent(`Confira o site ${config.nomeNegocio}: ${urlPublicaCompleta}`)}`,
  );

  const handleCopiarLink = async () => {
    try {
      await navigator.clipboard.writeText(urlPublicaCompleta);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setFormError('Não foi possível copiar automaticamente. Copie o link exibido na tela.');
    }
  };

  if (isEditMode && loadingSites && !siteExistente) {
    return (
      <div className="vw-gen-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Carregando dados do site...
      </div>
    );
  }

  if (isEditMode && !loadingSites && !siteExistente) {
    return (
      <div className="vw-gen-card rounded-2xl p-10 text-center">
        <p className="text-base font-bold text-slate-900 dark:text-white">
          Site não encontrado
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          O site solicitado não existe ou foi removido.
        </p>
        <Link
          to="/gerador/meus-sites"
          className="vw-gen-cta mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
        >
          Voltar para Meus Sites
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Cabeçalho do Assistente */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEditMode ? 'Editar Site Gerado' : 'Criar Novo Site'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure em 4 passos simples. Cada site possui configuração e slug isolados.
          </p>
        </div>

        <Link
          to="/gerador/meus-sites"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Meus Sites</span>
        </Link>
      </div>

      {/* Stepper */}
      <nav aria-label="Etapas de criação" className="vw-gen-card rounded-2xl p-3 sm:p-4">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PASSOS.map((item) => {
            const ativo = passo === item.numero;
            const concluido = passo > item.numero;
            return (
              <li key={item.numero}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.numero <= passo || (clienteId && item.numero <= 3)) {
                      setFormError(null);
                      setPasso(item.numero);
                    }
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                    ativo
                      ? 'bg-violet-600 text-white shadow'
                      : concluido
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      ativo
                        ? 'bg-white/20 text-white'
                        : concluido
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                    }`}
                  >
                    {concluido ? <Check className="h-3.5 w-3.5" /> : item.numero}
                  </span>
                  <span className="truncate">{item.titulo}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {formError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-200">
          {formError}
        </div>
      )}

      {/* PASSO 1: CLIENTE */}
      {passo === 1 && (
        <section className="vw-gen-card space-y-5 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Passo 1 — Selecione o cliente
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                O site ficará vinculado ao cliente escolhido. Se ele for suspenso no painel, o site público pausa automaticamente.
              </p>
            </div>
            <button
              type="button"
              onClick={onAddCliente}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
            >
              <UserPlus className="h-4 w-4" />
              <span>Adicionar cliente</span>
            </button>
          </div>

          {clientes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
              <p className="text-sm font-semibold text-slate-800 dark:text-white">
                Você ainda não cadastrou nenhum cliente.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Cadastre o primeiro cliente agora mesmo para vincular o novo site.
              </p>
              <button
                type="button"
                onClick={onAddCliente}
                className="vw-btn-primary mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>Cadastrar primeiro cliente</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {clientes.map((cli) => {
                const selecionado = cli.id === clienteId;
                return (
                  <button
                    key={cli.id}
                    type="button"
                    onClick={() => handleSelectCliente(cli.id)}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                      selecionado
                        ? 'border-violet-500 bg-violet-500/10 ring-2 ring-violet-500/30'
                        : 'border-slate-200 bg-white hover:border-violet-400/50 dark:border-white/10 dark:bg-white/5'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {cli.nome}
                      </span>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          cli.status === 'ativo'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {cli.status === 'ativo' ? 'Ativo' : 'Suspenso'}
                      </span>
                    </div>
                    <div className="mt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <p className="truncate">WhatsApp: {aplicarMascaraWhatsApp(cli.whatsapp)}</p>
                      <p className="truncate">{cli.endereco || 'Endereço não informado'}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {clienteSelecionado?.status === 'suspenso' && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
              Atenção: este cliente está atualmente <strong>suspenso</strong>. Você pode montar o site e salvar, mas o endereço público exibirá a tela de suspensão até a reativação.
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => void avancarPasso()}
              disabled={!clienteId}
              className="vw-gen-cta inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <span>Próximo: Escolher Modelo</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* PASSO 2: MODELO */}
      {passo === 2 && (
        <section className="vw-gen-card space-y-5 rounded-2xl p-5 sm:p-6">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Passo 2 — Escolha o modelo visual
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Todos os modelos são responsivos (celular 360px e computador) e totalmente isolados por site.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES_LISTA.map((tpl) => {
              const Thumb = tpl.Thumbnail;
              const selecionado = templateId === tpl.id;
              return (
                <article
                  key={tpl.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border transition-all ${
                    selecionado
                      ? 'border-violet-500 bg-violet-500/10 ring-2 ring-violet-500/30'
                      : 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className="aspect-[16/10] w-full overflow-hidden border-b border-slate-200 text-left dark:border-white/10"
                  >
                    <Thumb />
                  </button>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {tpl.nome}
                        </h4>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {tpl.categoria}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {tpl.descricao}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectTemplate(tpl.id)}
                        className={`flex-1 min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                          selecionado
                            ? 'bg-violet-600 text-white'
                            : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200'
                        }`}
                      >
                        {selecionado ? 'Selecionado' : 'Escolher'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateModalId(tpl.id)}
                        aria-label={`Pré-visualizar modelo ${tpl.nome}`}
                        className="inline-flex min-h-[36px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPasso(1)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Anterior</span>
            </button>

            <button
              type="button"
              onClick={() => void avancarPasso()}
              className="vw-gen-cta inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold text-white"
            >
              <span>Próximo: Personalizar</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* PASSO 3: PERSONALIZAÇÃO + LIVE PREVIEW */}
      {passo === 3 && (
        <section className="space-y-4">
          {/* Alternador mobile Editar / Pré-visualizar */}
          <div className="vw-gen-card flex items-center gap-2 rounded-2xl p-2 xl:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('editar')}
              className={`flex-1 min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold ${
                mobileTab === 'editar'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Editar Conteúdo
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('preview')}
              className={`flex-1 min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold ${
                mobileTab === 'preview'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Pré-visualizar ao vivo
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Formulário */}
            <div
              className={`space-y-5 xl:col-span-6 ${
                mobileTab === 'preview' ? 'hidden xl:block' : 'block'
              }`}
            >
              {/* Bloco 1: Identidade & Slug */}
              <div className="vw-gen-card space-y-4 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Identidade e Endereço Público
                </h3>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nome do negócio *
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={config.nomeNegocio}
                    onChange={(e) => updateConfigField('nomeNegocio', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Slogan abaixo do nome (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={config.slogan ?? ''}
                    onChange={(e) => updateConfigField('slogan', e.target.value)}
                    placeholder="Ex.: Beleza · Autoestima · Você"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Slug público (/s/slug) *
                  </label>
                  <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-violet-400 dark:border-white/15 dark:bg-slate-950/70">
                    <span className="border-r border-slate-200 bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                      /s/
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      value={slug}
                      onChange={(e) => {
                        setSlugEditadoManualmente(true);
                        setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
                      }}
                      onBlur={() => setSlug((prev) => normalizarSlug(prev))}
                      placeholder="minha-barbearia"
                      className="font-mono-tabular w-full bg-transparent px-3 py-2.5 text-sm text-slate-900 focus:outline-none dark:text-white"
                    />
                  </div>
                  <p
                    className={`mt-1 text-[11px] ${
                      slugStatus.checking
                        ? 'text-slate-500 dark:text-slate-400'
                        : slugStatus.disponivel
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {slugStatus.checking
                      ? 'Verificando disponibilidade...'
                      : slugStatus.disponivel
                        ? `Slug disponível: /s/${normalizarSlug(slug)}`
                        : slugStatus.erro}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Selo do topo (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={config.heroSelo ?? ''}
                      onChange={(e) => updateConfigField('heroSelo', e.target.value)}
                      placeholder="Ex.: Atendimento Premium"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Palavra em destaque no título
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={config.heroPalavraDestaque ?? ''}
                      onChange={(e) => updateConfigField('heroPalavraDestaque', e.target.value)}
                      placeholder="Ex.: estilo"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Frase de destaque *
                  </label>
                  <input
                    type="text"
                    maxLength={220}
                    value={config.fraseDestaque}
                    onChange={(e) => updateConfigField('fraseDestaque', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Sobre o negócio *
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={config.sobre}
                    onChange={(e) => updateConfigField('sobre', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>
              </div>

              {/* Bloco 1.5: Fotos, Logo e Galeria (até 2 MB) */}
              <div className="vw-gen-card space-y-4 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ImagePlus className="h-4 w-4 text-violet-500" />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Fotos do Site (Logo, Capa e Galeria)
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        JPEG, PNG ou WebP legítimos · metadados/GPS removidos automaticamente.
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
                    {(bytesFotosSite / (1024 * 1024)).toFixed(2)} /{' '}
                    {(MAX_TOTAL_SITE_IMAGENS_BYTES / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ImagemSiteField
                    label="Logo do negócio (opcional)"
                    siteId={editingId ?? savedSite?.id}
                    configAtual={config}
                    url={config.logo?.url ?? ''}
                    alt={config.logo?.alt ?? ''}
                    sugestaoAlt={`Logo ${config.nomeNegocio}`}
                    onChange={(novoUrl, novoAlt, blob) => {
                      registrarBlobPendente(novoUrl, blob);
                      updateConfigField('logo', novoUrl ? { url: novoUrl, alt: novoAlt } : null);
                    }}
                  />

                  <ImagemSiteField
                    label="Foto principal do topo (Hero)"
                    papel="hero"
                    siteId={editingId ?? savedSite?.id}
                    configAtual={config}
                    url={config.heroFoto?.url ?? ''}
                    alt={config.heroFoto?.alt ?? ''}
                    sugestaoAlt={`Ambiente e atendimento ${config.nomeNegocio}`}
                    onChange={(novoUrl, novoAlt, blob) => {
                      registrarBlobPendente(novoUrl, blob);
                      updateConfigField(
                        'heroFoto',
                        novoUrl ? { url: novoUrl, alt: novoAlt } : null,
                      );
                    }}
                  />
                </div>

                {/* Galeria até 12 fotos */}
                <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Galeria de Fotos ({config.galeria?.length ?? 0}/12)
                    </span>
                    <div>
                      <input
                        ref={galeriaInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleUploadGaleria(e)}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={(config.galeria?.length ?? 0) >= 12}
                        onClick={() => galeriaInputRef.current?.click()}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-violet-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-violet-500 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Adicionar foto à galeria</span>
                      </button>
                    </div>
                  </div>

                  {galeriaErro && (
                    <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      {galeriaErro}
                    </p>
                  )}

                  {(config.galeria ?? []).length > 0 && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(config.galeria ?? []).map((item, gIdx) => {
                        const src = resolverSrcImagemSite(item.url) || item.url;
                        return (
                          <div
                            key={item.id}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2 dark:border-white/10 dark:bg-slate-950/50"
                          >
                            <img
                              src={src}
                              alt={item.alt}
                              width={56}
                              height={56}
                              className="h-12 w-12 shrink-0 rounded-lg object-cover"
                            />
                            <input
                              type="text"
                              maxLength={140}
                              value={item.alt}
                              onChange={(e) => {
                                const next = [...(config.galeria ?? [])];
                                next[gIdx] = { ...item, alt: e.target.value };
                                updateConfigField('galeria', next);
                              }}
                              placeholder="Descrição alt *"
                              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateConfigField(
                                  'galeria',
                                  (config.galeria ?? []).filter((g) => g.id !== item.id),
                                )
                              }
                              aria-label="Remover foto da galeria"
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Bloco 2: Cores e Tema */}
              <div className="vw-gen-card space-y-4 rounded-2xl p-5">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-violet-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Cores e Tema Isolado do Site
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Cor principal (#RRGGBB)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={HEX_COR_REGEX.test(config.corPrincipal) ? config.corPrincipal : '#1e3a5f'}
                        onChange={(e) => updateConfigField('corPrincipal', e.target.value)}
                        aria-label="Seletor de cor principal"
                        className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-0.5 dark:border-white/15"
                      />
                      <input
                        type="text"
                        maxLength={7}
                        value={config.corPrincipal}
                        onChange={(e) => updateConfigField('corPrincipal', e.target.value)}
                        className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Cor de destaque (#RRGGBB)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={HEX_COR_REGEX.test(config.corDestaque) ? config.corDestaque : '#d97706'}
                        onChange={(e) => updateConfigField('corDestaque', e.target.value)}
                        aria-label="Seletor de cor de destaque"
                        className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-0.5 dark:border-white/15"
                      />
                      <input
                        type="text"
                        maxLength={7}
                        value={config.corDestaque}
                        onChange={(e) => updateConfigField('corDestaque', e.target.value)}
                        className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tema do site público
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['escuro', 'claro'] as const).map((temaOpc) => (
                      <button
                        key={temaOpc}
                        type="button"
                        onClick={() => updateConfigField('tema', temaOpc)}
                        className={`min-h-[38px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          config.tema === temaOpc
                            ? 'border-violet-500 bg-violet-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-300'
                        }`}
                      >
                        {temaOpc === 'escuro' ? 'Escuro' : 'Claro'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bloco 2.5: Seções Visíveis, Cartões de Destaque, Números e Avaliações */}
              <div className="vw-gen-card space-y-4 rounded-2xl p-5">
                <div className="flex items-center gap-2">
                  <LayoutGrid className="h-4 w-4 text-violet-500" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Seções do Site e Cartões Editáveis
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Números e avaliações começam desativados — só aparecem se você preencher dados reais.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(
                    [
                      ['destaques', 'Diferenciais'],
                      ['servicos', 'Serviços / Destaques'],
                      ['cardapio', 'Cardápio e Pedido'],
                      ['agendamento', 'Agendamento'],
                      ['especialistas', 'Especialistas'],
                      ['galeria', 'Galeria'],
                      ['depoimentos', 'Avaliações'],
                      ['numeros', 'Números'],
                      ['sobre', 'Sobre'],
                      ['horarios', 'Horários'],
                      ['localizacao', 'Localização'],
                      ['contato', 'Contato'],
                    ] as Array<[keyof SiteSecoesVisibilidade, string]>
                  ).map(([chave, rotulo]) => {
                    const padraoAtivo = chave !== 'depoimentos' && chave !== 'numeros' && (chave !== 'cardapio' || templateId === 'restaurante' || templateId === 'confeitaria' || templateId === 'floricultura');
                    const ligado = config.secoes?.[chave] ?? padraoAtivo;
                    return (
                      <button
                        key={chave}
                        type="button"
                        role="switch"
                        aria-checked={ligado}
                        onClick={() => toggleSecao(chave)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                          ligado
                            ? 'border-violet-500/40 bg-violet-500/15 text-violet-800 dark:text-violet-200'
                            : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400'
                        }`}
                      >
                        <span className="truncate">{rotulo}</span>
                        <span>{ligado ? 'On' : 'Off'}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Editor dos cartões de diferenciais */}
                {config.secoes?.destaques !== false && (
                  <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Cartões de Destaque ({(config.destaques ?? []).length}/6)
                      </span>
                      <button
                        type="button"
                        disabled={(config.destaques ?? []).length >= 6}
                        onClick={() =>
                          updateConfigField('destaques', [
                            ...(config.destaques ?? []),
                            {
                              id: `dest-${Date.now()}`,
                              ativo: true,
                              titulo: 'Novo diferencial',
                              subtitulo: 'Descrição curta',
                              icone: 'star',
                            } satisfies SiteDestaqueCard,
                          ])
                        }
                        className="text-[11px] font-semibold text-violet-600 hover:underline disabled:opacity-40 dark:text-violet-300"
                      >
                        + Adicionar cartão
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(config.destaques ?? []).map((card, dIdx) => (
                        <div
                          key={card.id}
                          className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-white/10 dark:bg-slate-950/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                              <input
                                type="checkbox"
                                checked={card.ativo !== false}
                                onChange={(e) => {
                                  const next = [...(config.destaques ?? [])];
                                  next[dIdx] = { ...card, ativo: e.target.checked };
                                  updateConfigField('destaques', next);
                                }}
                              />
                              <span>Ativo</span>
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                updateConfigField(
                                  'destaques',
                                  (config.destaques ?? []).filter((_, i) => i !== dIdx),
                                )
                              }
                              aria-label="Remover cartão"
                              className="text-rose-500 hover:opacity-80"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            maxLength={60}
                            value={card.titulo}
                            onChange={(e) => {
                              const next = [...(config.destaques ?? [])];
                              next[dIdx] = { ...card, titulo: e.target.value };
                              updateConfigField('destaques', next);
                            }}
                            placeholder="Título do cartão"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            maxLength={110}
                            value={card.subtitulo}
                            onChange={(e) => {
                              const next = [...(config.destaques ?? [])];
                              next[dIdx] = { ...card, subtitulo: e.target.value };
                              updateConfigField('destaques', next);
                            }}
                            placeholder="Subtítulo curto"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Números reais (opcional) */}
                {config.secoes?.numeros === true && (
                  <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Números Reais do Negócio ({(config.numeros ?? []).length}/6)
                      </span>
                      <button
                        type="button"
                        disabled={(config.numeros ?? []).length >= 6}
                        onClick={() =>
                          updateConfigField('numeros', [
                            ...(config.numeros ?? []),
                            { id: `num-${Date.now()}`, valor: '', rotulo: '' },
                          ])
                        }
                        className="text-[11px] font-semibold text-violet-600 hover:underline dark:text-violet-300"
                      >
                        + Adicionar número
                      </button>
                    </div>
                    {(config.numeros ?? []).map((num, nIdx) => (
                      <div key={num.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={24}
                          value={num.valor}
                          onChange={(e) => {
                            const next = [...(config.numeros ?? [])];
                            next[nIdx] = { ...num, valor: e.target.value };
                            updateConfigField('numeros', next);
                          }}
                          placeholder="Ex.: 12 anos"
                          className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          maxLength={60}
                          value={num.rotulo}
                          onChange={(e) => {
                            const next = [...(config.numeros ?? [])];
                            next[nIdx] = { ...num, rotulo: e.target.value };
                            updateConfigField('numeros', next);
                          }}
                          placeholder="Ex.: De tradição no bairro"
                          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateConfigField(
                              'numeros',
                              (config.numeros ?? []).filter((x) => x.id !== num.id),
                            )
                          }
                          aria-label="Remover número"
                          className="p-1 text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Depoimentos reais (opcional) */}
                {config.secoes?.depoimentos === true && (
                  <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Avaliações Reais ({(config.depoimentos ?? []).length}/6)
                      </span>
                      <button
                        type="button"
                        disabled={(config.depoimentos ?? []).length >= 6}
                        onClick={() =>
                          updateConfigField('depoimentos', [
                            ...(config.depoimentos ?? []),
                            { id: `dep-${Date.now()}`, autor: '', texto: '', detalhe: '' },
                          ])
                        }
                        className="text-[11px] font-semibold text-violet-600 hover:underline dark:text-violet-300"
                      >
                        + Adicionar avaliação
                      </button>
                    </div>
                    {(config.depoimentos ?? []).map((dep, dIdx) => (
                      <div
                        key={dep.id}
                        className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-white/10 dark:bg-slate-950/50"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={80}
                            value={dep.autor}
                            onChange={(e) => {
                              const next = [...(config.depoimentos ?? [])];
                              next[dIdx] = { ...dep, autor: e.target.value };
                              updateConfigField('depoimentos', next);
                            }}
                            placeholder="Nome do cliente *"
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateConfigField(
                                'depoimentos',
                                (config.depoimentos ?? []).filter((x) => x.id !== dep.id),
                              )
                            }
                            aria-label="Remover avaliação"
                            className="p-1 text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          maxLength={280}
                          value={dep.texto}
                          onChange={(e) => {
                            const next = [...(config.depoimentos ?? [])];
                            next[dIdx] = { ...dep, texto: e.target.value };
                            updateConfigField('depoimentos', next);
                          }}
                          placeholder="Comentário real *"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bloco 3: Serviços / Itens */}
              <div className="vw-gen-card space-y-4 rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {templateAtual.labelItens} ({config.servicos.length}/24)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Deixe o preço em branco para exibir &ldquo;Sob consulta&rdquo;.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={config.servicos.length >= 24}
                    onClick={addServico}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Adicionar</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {config.servicos.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-slate-950/50"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-violet-600 dark:text-violet-300">
                          #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveServico(idx, -1)}
                            aria-label="Mover item para cima"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-white disabled:opacity-35 dark:border-white/10 dark:text-slate-300"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === config.servicos.length - 1}
                            onClick={() => moveServico(idx, 1)}
                            aria-label="Mover item para baixo"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-white disabled:opacity-35 dark:border-white/10 dark:text-slate-300"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeServico(idx)}
                            aria-label="Remover item"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-rose-500/25 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            maxLength={100}
                            value={item.nome}
                            onChange={(e) => updateServico(idx, { nome: e.target.value })}
                            placeholder="Nome do serviço / item"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <input
                            type="number"
                            min={0}
                            max={100000000}
                            step="0.01"
                            value={item.preco === null ? '' : item.preco}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                updateServico(idx, { preco: null });
                                return;
                              }
                              const num = Number(raw);
                              if (!Number.isNaN(num) && num >= 0 && num <= 100_000_000) {
                                updateServico(idx, { preco: num });
                              }
                            }}
                            placeholder="Preço (R$)"
                            aria-label="Preço em reais"
                            className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <input
                            type="number"
                            min={5}
                            max={480}
                            step={5}
                            value={item.duracao_min ?? 30}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              if (!Number.isNaN(num)) {
                                updateServico(idx, { duracao_min: num });
                              }
                            }}
                            placeholder="Min (5-480)"
                            aria-label="Duração em minutos"
                            className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                      <input
                        type="text"
                        maxLength={260}
                        value={item.descricao}
                        onChange={(e) => updateServico(idx, { descricao: e.target.value })}
                        placeholder="Descrição curta"
                        className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/10 dark:bg-slate-900 dark:text-white"
                      />

                      {(templateId === 'restaurante' || templateId === 'confeitaria' || templateId === 'floricultura') && (
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="text"
                            maxLength={40}
                            value={item.categoria ?? ''}
                            onChange={(e) => updateServico(idx, { categoria: e.target.value })}
                            placeholder="Categoria (ex.: Lanches)"
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200">
                            <input
                              type="checkbox"
                              checked={Boolean(item.destaque)}
                              onChange={(e) => updateServico(idx, { destaque: e.target.checked })}
                            />
                            <span>Prato em destaque</span>
                          </label>
                          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200">
                            <input
                              type="checkbox"
                              checked={Boolean(item.esgotado)}
                              onChange={(e) => updateServico(idx, { esgotado: e.target.checked })}
                            />
                            <span>Esgotado</span>
                          </label>
                        </div>
                      )}

                      {templateId === 'salao' && (
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            maxLength={40}
                            value={item.categoria ?? ''}
                            onChange={(e) => updateServico(idx, { categoria: e.target.value })}
                            placeholder="Categoria (ex.: Unhas, Sobrancelhas)"
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200">
                            <input
                              type="checkbox"
                              checked={Boolean(item.preco_a_partir)}
                              onChange={(e) => updateServico(idx, { preco_a_partir: e.target.checked })}
                            />
                            <span>Mostrar &ldquo;A partir de&rdquo;</span>
                          </label>
                        </div>
                      )}

                      <div className="mt-2">
                        <ImagemSiteField
                          label="Foto do item (opcional)"
                          compacto
                          siteId={editingId ?? savedSite?.id}
                          configAtual={config}
                          url={item.foto ?? ''}
                          alt={item.fotoAlt ?? ''}
                          sugestaoAlt={item.nome || `Item ${idx + 1}`}
                          onChange={(novoUrl, novoAlt, blob) => {
                            registrarBlobPendente(novoUrl, blob);
                            updateServico(idx, {
                              foto: novoUrl || undefined,
                              fotoAlt: novoUrl ? novoAlt : undefined,
                            });
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {(templateId === 'restaurante' || templateId === 'confeitaria' || templateId === 'floricultura') && (
                <div className="vw-gen-card space-y-4 rounded-2xl p-5">
                  <div className="flex items-center gap-2">
                    <UtensilsCrossed className="h-4 w-4 text-violet-500" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Configurações de Delivery, Cardápio e Mesa
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Taxa de entrega (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        step="0.5"
                        value={config.restaurante?.taxaEntrega ?? 0}
                        onChange={(e) =>
                          updateConfigField('restaurante', {
                            taxaEntrega: Math.max(0, Number(e.target.value) || 0),
                            categorias: config.restaurante?.categorias ?? [],
                            formasPagamento: config.restaurante?.formasPagamento ?? [],
                            tempoEstimado: config.restaurante?.tempoEstimado ?? '30 a 45 min',
                            permitirReservaMesa: config.restaurante?.permitirReservaMesa ?? true,
                          })
                        }
                        className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Tempo estimado
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={config.restaurante?.tempoEstimado ?? '30 a 45 min'}
                        onChange={(e) =>
                          updateConfigField('restaurante', {
                            taxaEntrega: config.restaurante?.taxaEntrega ?? 0,
                            categorias: config.restaurante?.categorias ?? [],
                            formasPagamento: config.restaurante?.formasPagamento ?? [],
                            tempoEstimado: e.target.value,
                            permitirReservaMesa: config.restaurante?.permitirReservaMesa ?? true,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                      />
                    </div>
                    <div className="flex items-end">
                      <label className="flex min-h-[38px] w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={config.restaurante?.permitirReservaMesa !== false}
                          onChange={(e) =>
                            updateConfigField('restaurante', {
                              taxaEntrega: config.restaurante?.taxaEntrega ?? 0,
                              categorias: config.restaurante?.categorias ?? [],
                              formasPagamento: config.restaurante?.formasPagamento ?? [],
                              tempoEstimado: config.restaurante?.tempoEstimado ?? '30 a 45 min',
                              permitirReservaMesa: e.target.checked,
                            })
                          }
                        />
                        <span>Formulário Reservar Mesa</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Abas de categorias (separadas por vírgula)
                      </label>
                      <input
                        type="text"
                        value={(config.restaurante?.categorias ?? []).join(', ')}
                        onChange={(e) =>
                          updateConfigField('restaurante', {
                            taxaEntrega: config.restaurante?.taxaEntrega ?? 0,
                            categorias: e.target.value
                              .split(',')
                              .map((x) => x.trim())
                              .filter(Boolean)
                              .slice(0, 10),
                            formasPagamento: config.restaurante?.formasPagamento ?? [],
                            tempoEstimado: config.restaurante?.tempoEstimado ?? '30 a 45 min',
                            permitirReservaMesa: config.restaurante?.permitirReservaMesa ?? true,
                          })
                        }
                        placeholder="Lanches, Pizzas, Porções, Bebidas"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Formas de pagamento (vírgula)
                      </label>
                      <input
                        type="text"
                        value={(config.restaurante?.formasPagamento ?? []).join(', ')}
                        onChange={(e) =>
                          updateConfigField('restaurante', {
                            taxaEntrega: config.restaurante?.taxaEntrega ?? 0,
                            categorias: config.restaurante?.categorias ?? [],
                            formasPagamento: e.target.value
                              .split(',')
                              .map((x) => x.trim())
                              .filter(Boolean)
                              .slice(0, 10),
                            tempoEstimado: config.restaurante?.tempoEstimado ?? '30 a 45 min',
                            permitirReservaMesa: config.restaurante?.permitirReservaMesa ?? true,
                          })
                        }
                        placeholder="Pix, Cartão na entrega, Dinheiro"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Bloco 3.5: Agendamento Online por Intervalos */}
              <div className="vw-gen-card space-y-4 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-violet-500" />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Agendamento Online por Intervalos
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Soma durações e bloqueia o intervalo exato [início, fim) sem sobreposição.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.agenda?.ativa === true}
                    onClick={() => updateAgenda({ ativa: !(config.agenda?.ativa === true) })}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      config.agenda?.ativa
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-300 bg-white text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-300'
                    }`}
                  >
                    {config.agenda?.ativa ? 'Ativo no site' : 'Desativado'}
                  </button>
                </div>

                {config.agenda?.ativa && (
                  <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-white/10">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Passo da grade
                        </label>
                        <select
                          value={config.agenda.passo_min ?? 10}
                          onChange={(e) =>
                            updateAgenda({ passo_min: Number(e.target.value) as PassoGradeMin })
                          }
                          className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        >
                          <option value={5}>5 min</option>
                          <option value={10}>10 min</option>
                          <option value={15}>15 min</option>
                          <option value={30}>30 min</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Limpeza entre (min)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={config.agenda.intervalo_entre_min ?? 0}
                          onChange={(e) =>
                            updateAgenda({
                              intervalo_entre_min: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                            })
                          }
                          className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Antecedência (min)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={1440}
                          value={config.agenda.antecedencia_min ?? 60}
                          onChange={(e) =>
                            updateAgenda({
                              antecedencia_min: Math.max(0, Math.min(1440, Number(e.target.value) || 0)),
                            })
                          }
                          className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Limite futuro (dias)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={config.agenda.limite_dias ?? 30}
                          onChange={(e) =>
                            updateAgenda({
                              limite_dias: Math.max(1, Math.min(90, Number(e.target.value) || 30)),
                            })
                          }
                          className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Pausa de almoço / intervalo fixo */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <Clock className="h-3.5 w-3.5 text-violet-400" />
                          <span>Pausas fixas (ex.: almoço 12:00–13:00)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateAgenda({
                              pausas: [
                                ...(config.agenda?.pausas ?? []),
                                { inicio: '12:00', fim: '13:00' },
                              ],
                            })
                          }
                          className="text-[11px] font-semibold text-violet-600 hover:underline dark:text-violet-300"
                        >
                          + Adicionar pausa
                        </button>
                      </div>
                      {(config.agenda.pausas ?? []).map((pausa, pIdx) => (
                        <div key={pIdx} className="mb-2 flex items-center gap-2">
                          <input
                            type="text"
                            value={pausa.inicio}
                            onChange={(e) => {
                              const next = [...(config.agenda?.pausas ?? [])];
                              next[pIdx] = { ...pausa, inicio: e.target.value };
                              updateAgenda({ pausas: next });
                            }}
                            placeholder="12:00"
                            className="font-mono-tabular w-24 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <span className="text-xs text-slate-400">até</span>
                          <input
                            type="text"
                            value={pausa.fim}
                            onChange={(e) => {
                              const next = [...(config.agenda?.pausas ?? [])];
                              next[pIdx] = { ...pausa, fim: e.target.value };
                              updateAgenda({ pausas: next });
                            }}
                            placeholder="13:00"
                            className="font-mono-tabular w-24 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateAgenda({
                                pausas: (config.agenda?.pausas ?? []).filter((_, i) => i !== pIdx),
                              })
                            }
                            aria-label="Remover pausa"
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Datas bloqueadas & Profissionais */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Datas bloqueadas (feriados/folgas)
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="date"
                            value={novoBloqueioData}
                            onChange={(e) => setNovoBloqueioData(e.target.value)}
                            className="font-mono-tabular flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!novoBloqueioData) return;
                              const atual = config.agenda?.dias_bloqueados ?? [];
                              if (!atual.includes(novoBloqueioData)) {
                                updateAgenda({ dias_bloqueados: [...atual, novoBloqueioData] });
                              }
                              setNovoBloqueioData('');
                            }}
                            className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Bloquear
                          </button>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(config.agenda.dias_bloqueados ?? []).map((dt) => (
                            <button
                              key={dt}
                              type="button"
                              onClick={() =>
                                updateAgenda({
                                  dias_bloqueados: (config.agenda?.dias_bloqueados ?? []).filter(
                                    (d) => d !== dt,
                                  ),
                                })
                              }
                              className="font-mono-tabular inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700 dark:text-rose-200"
                            >
                              <span>{dt}</span>
                              <span>×</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            Profissionais / Especialistas (agendas separadas)
                          </label>
                          {(editingId || savedSite?.id) && (
                            <Link
                              to={`/gerador/profissionais/${encodeURIComponent(editingId ?? savedSite?.id ?? '')}`}
                              className="text-[11px] font-semibold text-violet-600 hover:underline dark:text-violet-300"
                            >
                              Gerenciar turnos, serviços e comissões →
                            </Link>
                          )}
                        </div>
                        <div className="flex flex-col gap-1.5 sm:flex-row">
                          <input
                            type="text"
                            maxLength={60}
                            value={novoProfNome}
                            onChange={(e) => setNovoProfNome(e.target.value)}
                            placeholder="Nome (Ex.: Dr. Carlos)"
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            maxLength={60}
                            value={novoProfEsp}
                            onChange={(e) => setNovoProfEsp(e.target.value)}
                            placeholder="Especialidade"
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const limpo = novoProfNome.trim();
                              if (!limpo) return;
                              const atual = config.agenda?.profissionais ?? [];
                              updateAgenda({
                                profissionais: [
                                  ...atual,
                                  {
                                    id: `prof-${Date.now()}`,
                                    nome: limpo,
                                    especialidade: novoProfEsp.trim(),
                                  },
                                ],
                              });
                              setNovoProfNome('');
                              setNovoProfEsp('');
                            }}
                            className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Incluir
                          </button>
                        </div>

                        <div className="mt-2 space-y-2">
                          {(config.agenda.profissionais ?? []).map((pr, prIdx) => (
                            <div
                              key={pr.id}
                              className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2 dark:border-white/10 dark:bg-slate-900/60"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                  {pr.nome}
                                  {pr.especialidade ? ` — ${pr.especialidade}` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateAgenda({
                                      profissionais: (config.agenda?.profissionais ?? []).filter(
                                        (p) => p.id !== pr.id,
                                      ),
                                    })
                                  }
                                  aria-label={`Remover ${pr.nome}`}
                                  className="text-rose-500"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <ImagemSiteField
                                label={`Foto de ${pr.nome}`}
                                compacto
                                siteId={editingId ?? savedSite?.id}
                                configAtual={config}
                                url={pr.foto ?? ''}
                                alt={pr.fotoAlt ?? ''}
                                sugestaoAlt={pr.nome}
                                onChange={(novoUrl, novoAlt, blob) => {
                                  registrarBlobPendente(novoUrl, blob);
                                  const next = [...(config.agenda?.profissionais ?? [])];
                                  next[prIdx] = {
                                    ...pr,
                                    foto: novoUrl || undefined,
                                    fotoAlt: novoUrl ? novoAlt : undefined,
                                  };
                                  updateAgenda({ profissionais: next });
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bloco 4: Horários */}
              <div className="vw-gen-card space-y-3 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Horário de Funcionamento (7 dias)
                </h3>
                <div className="space-y-2">
                  {config.horarios.map((h, idx) => (
                    <div
                      key={h.dia}
                      className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-white/10 dark:bg-slate-950/50"
                    >
                      <span className="col-span-4 truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {h.dia}
                      </span>
                      <div className="col-span-3">
                        <button
                          type="button"
                          onClick={() => updateHorario(idx, { aberto: !h.aberto })}
                          className={`w-full rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            h.aberto
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                          }`}
                        >
                          {h.aberto ? 'Aberto' : 'Fechado'}
                        </button>
                      </div>
                      {h.aberto ? (
                        <>
                          <input
                            type="text"
                            maxLength={10}
                            value={h.abre}
                            onChange={(e) => updateHorario(idx, { abre: e.target.value })}
                            placeholder="09:00"
                            aria-label={`Abertura ${h.dia}`}
                            className="font-mono-tabular col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                          <span className="col-span-1 text-center text-xs text-slate-400">-</span>
                          <input
                            type="text"
                            maxLength={10}
                            value={h.fecha}
                            onChange={(e) => updateHorario(idx, { fecha: e.target.value })}
                            placeholder="19:00"
                            aria-label={`Fechamento ${h.dia}`}
                            className="font-mono-tabular col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-white"
                          />
                        </>
                      ) : (
                        <span className="col-span-5 text-right text-xs text-slate-400">
                          Sem atendimento
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Bloco 5: Contato & Links */}
              <div className="vw-gen-card space-y-4 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Contato, Localização e Links Seguros
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      WhatsApp *
                    </label>
                    <input
                      type="tel"
                      maxLength={20}
                      value={formatarTelefoneMask(config.whatsapp)}
                      onChange={(e) => updateConfigField('whatsapp', extrairDigitos(e.target.value))}
                      placeholder="(11) 99999-9999"
                      className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Endereço completo *
                    </label>
                    <input
                      type="text"
                      maxLength={255}
                      value={config.endereco}
                      onChange={(e) => updateConfigField('endereco', e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Mensagem inicial do WhatsApp
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={config.mensagemWhatsapp}
                    onChange={(e) => updateConfigField('mensagemWhatsapp', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Link do mapa (opcional, https://)
                    </label>
                    <input
                      type="url"
                      maxLength={255}
                      value={config.linkMapa}
                      onChange={(e) => updateConfigField('linkMapa', e.target.value)}
                      placeholder="https://maps.google.com/..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Instagram (opcional, https://)
                    </label>
                    <input
                      type="url"
                      maxLength={255}
                      value={config.instagram}
                      onChange={(e) => updateConfigField('instagram', e.target.value)}
                      placeholder="https://instagram.com/..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-white/15 dark:bg-slate-950/70 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Botões Passo 3 */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setPasso(2)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Anterior</span>
                </button>

                <button
                  type="button"
                  onClick={() => void avancarPasso()}
                  className="vw-gen-cta inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold text-white"
                >
                  <span>Próximo: Revisão</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Pré-visualização ao vivo (desktop lado a lado ou aba mobile) */}
            <div
              className={`xl:col-span-6 ${
                mobileTab === 'editar' ? 'hidden xl:block' : 'block'
              }`}
            >
              <div className="vw-gen-card sticky top-4 flex flex-col overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/10">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <Sparkles className="h-4 w-4 text-violet-500" />
                    <span>Pré-visualização isolada ao vivo</span>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-white/5">
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('mobile')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                        previewViewport === 'mobile'
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>360px</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('desktop')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                        previewViewport === 'desktop'
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      <span>Desktop</span>
                    </button>
                  </div>
                </div>

                <div className="flex max-h-[75vh] justify-center overflow-y-auto bg-slate-950/90 p-3">
                  <div
                    className={`w-full overflow-hidden rounded-xl border border-white/10 shadow-2xl transition-all ${
                      previewViewport === 'mobile' ? 'max-w-[360px]' : 'max-w-full'
                    }`}
                  >
                    <SiteRenderer
                      siteId={`wizard-${editingId ?? 'novo'}`}
                      templateId={templateId}
                      config={configPreview}
                      modoPreview
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* PASSO 4: REVISÃO E PUBLICAÇÃO */}
      {passo === 4 && (
        <section className="vw-gen-card space-y-6 rounded-2xl p-5 sm:p-6">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Passo 4 — Revisão e Publicação
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Confira os dados abaixo e escolha salvar como rascunho ou publicar imediatamente.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Cliente</span>
              <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                {clienteSelecionado?.nome ?? 'Não informado'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Modelo</span>
              <p className="mt-1 text-sm font-bold text-violet-600 dark:text-violet-300">
                {templateAtual.nome} (v{templateAtual.version})
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">URL Pública</span>
              <p className="font-mono-tabular mt-1 truncate text-sm font-bold text-sky-600 dark:text-sky-300">
                /s/{normalizarSlug(slug)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Itens / Serviços</span>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {config.servicos.length} configurados · Tema {config.tema}
              </p>
            </div>
          </div>

          {savedSite && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    {savedSite.publicado
                      ? 'Site publicado com sucesso!'
                      : 'Site salvo como rascunho!'}
                  </h4>
                  <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
                    {savedSite.publicado
                      ? `Disponível agora em ${urlPublicaRelativa}.`
                      : 'Rascunhos permanecem privados até que você clique em Publicar.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleCopiarLink()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-white/15 dark:bg-slate-900 dark:text-white"
                >
                  <Copy className="h-4 w-4" />
                  <span>{copiedLink ? 'Link copiado!' : 'Copiar link'}</span>
                </button>

                {savedSite.publicado && (
                  <Link
                    to={urlPublicaRelativa}
                    className="vw-gen-cta inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Globe className="h-4 w-4" />
                    <span>Abrir site público</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}

                {savedSite.publicado && linkCompartilharWhatsapp && (
                  <a
                    href={linkCompartilharWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Compartilhar no WhatsApp</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => navigate('/gerador/meus-sites')}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-500/20 dark:text-violet-300"
                >
                  <span>Ir para Meus Sites</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-white/10">
            <button
              type="button"
              onClick={() => setPasso(3)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Voltar e Editar</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSalvar(false)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-white"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'Salvando...' : 'Salvar Rascunho'}</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSalvar(true)}
                className="vw-gen-cta inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Rocket className="h-4 w-4" />
                <span>{saving ? 'Publicando...' : 'Publicar Site'}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {templateModalId && (
        <SitePreviewModal
          open={Boolean(templateModalId)}
          titulo={`Modelo: ${obterTemplate(templateModalId).nome}`}
          siteId={`wizard-modal-${templateModalId}`}
          templateId={templateModalId}
          config={clonarDefaultConfig(templateModalId)}
          onClose={() => setTemplateModalId(null)}
          onUsarModelo={() => {
            handleSelectTemplate(templateModalId);
            setTemplateModalId(null);
          }}
        />
      )}
    </div>
  );
}
