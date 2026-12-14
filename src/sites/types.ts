export type TemplateId =
  | 'barbearia'
  | 'salao'
  | 'academia'
  | 'loja-virtual'
  | 'restaurante'
  | 'imobiliaria'
  | 'clinica'
  | 'petshop'
  | 'oficina'
  | 'confeitaria'
  | 'floricultura'
  | 'estetica-automotiva'
  | 'servicos-residenciais'
  | 'limpeza'
  | 'fotografo';

export type SiteTema = 'escuro' | 'claro';

export type PassoGradeMin = 5 | 10 | 15 | 30;

export type AgendamentoStatus = 'confirmado' | 'cancelado' | 'concluido' | 'faltou';

export interface SiteImagem {
  url: string;
  alt: string;
}

export interface SiteGaleriaItem {
  id: string;
  url: string;
  alt: string;
}

export interface SiteDestaqueCard {
  id: string;
  ativo: boolean;
  titulo: string;
  subtitulo: string;
  icone?: 'crown' | 'gem' | 'zap' | 'shield' | 'truck' | 'star' | 'headphones' | 'sparkles' | 'heart' | 'award' | 'clock' | 'check';
}

export interface SiteNumeroItem {
  id: string;
  valor: string;
  rotulo: string;
}

export interface SiteDepoimentoItem {
  id: string;
  autor: string;
  texto: string;
  detalhe?: string;
}

export interface SiteSecoesVisibilidade {
  sobre?: boolean;
  destaques?: boolean;
  servicos?: boolean;
  agendamento?: boolean;
  cardapio?: boolean;
  galeria?: boolean;
  depoimentos?: boolean;
  numeros?: boolean;
  especialistas?: boolean;
  horarios?: boolean;
  localizacao?: boolean;
  contato?: boolean;
}

export interface SiteRestauranteConfig {
  taxaEntrega: number;
  categorias: string[];
  formasPagamento: string[];
  /** Tempo médio de entrega exibido no topo do cardápio (ex.: "30 a 50 min"). */
  tempoEstimado: string;
  permitirReservaMesa: boolean;
  /** Pedido mínimo (subtotal) para entrega; 0/ausente = sem mínimo. */
  pedidoMinimo?: number;
}

export interface SiteAdicionalItem {
  id: string;
  nome: string;
  preco: number;
  /** Quantidade máxima deste adicional por item (contador - / +). Padrão: 10. */
  maxQuantidade?: number;
}

export interface SiteGrupoEscolhaOpcao {
  id: string;
  nome: string;
  /** Valor somado ao item quando a opção é escolhida. Padrão: 0 (inclusa). */
  precoExtra?: number;
}

/**
 * Grupo de escolha do item (ex.: tamanho, batata do combo, bebida).
 * Obrigatório = precisa escolher pelo menos `minEscolhas` (padrão 1)
 * antes de adicionar ao pedido. `maxEscolhas` 1 = escolha única (radio).
 */
export interface SiteGrupoEscolha {
  id: string;
  titulo: string;
  obrigatorio?: boolean;
  minEscolhas?: number;
  maxEscolhas?: number;
  opcoes: SiteGrupoEscolhaOpcao[];
}

export interface SiteServicoItem {
  id: string;
  nome: string;
  descricao: string;
  preco: number | null;
  preco_a_partir?: boolean;
  duracao_min?: number;
  intervalo_min?: number;
  categoria?: string;
  esgotado?: boolean;
  destaque?: boolean;
  foto?: string;
  fotoAlt?: string;
  /**
   * Preço promocional cobrado no pedido. Quando válido e menor que
   * `preco`, o cardápio mostra `preco` riscado e o badge de desconto.
   */
  precoPromocional?: number | null;
  /** Complementos pagos do item, com contador de quantidade. */
  adicionais?: SiteAdicionalItem[];
  /** Limite total de unidades de adicionais por item. Ausente = sem limite. */
  adicionaisLimite?: number;
  /** Grupos de escolha (obrigatórios ou opcionais) do item. */
  gruposEscolha?: SiteGrupoEscolha[];
}

export interface SiteHorarioItem {
  dia: string;
  aberto: boolean;
  abre: string;
  fecha: string;
}

export interface SitePausaAgenda {
  inicio: string;
  fim: string;
}

export interface SiteProfissionalAgenda {
  id: string;
  nome: string;
  especialidade?: string;
  foto?: string;
  fotoAlt?: string;
}

export interface ProfissionalTurno {
  inicio: string;
  fim: string;
}

export interface ProfissionalHorarioDia {
  dia: string;
  aberto: boolean;
  turnos: ProfissionalTurno[];
}

export interface ProfissionalHorariosConfig {
  usar_horario_salao: boolean;
  dias: ProfissionalHorarioDia[];
  pausas: SitePausaAgenda[];
  dias_bloqueados: string[];
}

export interface ProfissionalServicoVinculo {
  servico_id: string;
  duracao_min: number | null;
  preco: number | null;
  comissao_percent: number | null;
}

export interface Profissional {
  id: string;
  site_id: string;
  codigo_publico: string;
  nome: string;
  especialidade: string;
  foto_path: string;
  foto_alt: string;
  ativo: boolean;
  ordem: number;
  horarios: ProfissionalHorariosConfig;
  comissao_percent: number;
  servicos: ProfissionalServicoVinculo[];
  excluido_em: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfissionalInput {
  site_id: string;
  nome: string;
  especialidade?: string;
  foto_path?: string;
  foto_alt?: string;
  ativo?: boolean;
  ordem?: number;
  horarios?: ProfissionalHorariosConfig;
  comissao_percent?: number;
  servicos?: ProfissionalServicoVinculo[];
}

export interface ProfissionalPublicoServicoOverride {
  duracao_min?: number | null;
  preco?: number | null;
}

export interface ProfissionalPublico {
  codigo: string;
  nome: string;
  especialidade: string;
  foto?: string;
  fotoAlt?: string;
  ordem: number;
  servicos_ids: string[];
  servicos_override?: Record<string, ProfissionalPublicoServicoOverride>;
}

export interface SiteBloqueioIntervalo {
  id: string;
  /** Instante inicial em ISO 8601 (UTC). */
  inicio: string;
  /** Instante final em ISO 8601 (UTC), exclusivo. */
  fim: string;
  /** Código público do profissional; null/ausente bloqueia o estabelecimento inteiro. */
  profissional_codigo?: string | null;
  motivo?: string;
}

export interface SiteAgendaConfig {
  ativa: boolean;
  passo_min: PassoGradeMin;
  intervalo_entre_min: number;
  antecedencia_min: number;
  limite_dias: number;
  pausas: SitePausaAgenda[];
  dias_bloqueados: string[];
  /** Bloqueios pontuais criados no painel do dono (folga/horário indisponível). */
  bloqueios_intervalos?: SiteBloqueioIntervalo[];
  profissionais: SiteProfissionalAgenda[];
}

export interface SiteConfig {
  nomeNegocio: string;
  slogan?: string;
  fraseDestaque: string;
  heroSelo?: string;
  heroPalavraDestaque?: string;
  sobre: string;
  corPrincipal: string;
  corDestaque: string;
  tema: SiteTema;
  logo?: SiteImagem | null;
  heroFoto?: SiteImagem | null;
  galeria?: SiteGaleriaItem[];
  secoes?: SiteSecoesVisibilidade;
  destaques?: SiteDestaqueCard[];
  numeros?: SiteNumeroItem[];
  depoimentos?: SiteDepoimentoItem[];
  restaurante?: SiteRestauranteConfig;
  servicos: SiteServicoItem[];
  horarios: SiteHorarioItem[];
  whatsapp: string;
  mensagemWhatsapp: string;
  endereco: string;
  linkMapa: string;
  instagram: string;
  agenda?: SiteAgendaConfig;
}

export interface SiteGerado {
  id: string;
  cliente_id: string;
  user_id: string | null;
  slug: string;
  template_id: TemplateId;
  template_version: number;
  config: SiteConfig;
  publicado: boolean;
  dominio_proprio: string | null;
  created_at: string;
  updated_at: string;
}

export interface SiteGeradoInput {
  cliente_id: string;
  slug: string;
  template_id: TemplateId;
  template_version: number;
  config: SiteConfig;
  publicado: boolean;
}

export interface SitePublicoResultado {
  encontrado: boolean;
  suspenso: boolean;
  site_id?: string;
  template_id?: TemplateId;
  template_version?: number;
  config?: SiteConfig;
  profissionais?: ProfissionalPublico[];
}

export interface AgendamentoServicoSnapshot {
  id: string;
  nome: string;
  duracao_min: number;
  intervalo_min?: number;
  preco: number | null;
}

export interface Agendamento {
  id: string;
  site_id: string;
  profissional_id: string | null;
  profissional_nome?: string | null;
  nome_cliente: string;
  telefone: string;
  servicos: AgendamentoServicoSnapshot[];
  duracao_total_min: number;
  preco_total: number;
  valor_servico?: number | null;
  comissao_percent?: number | null;
  comissao_valor?: number | null;
  comissao_paga?: boolean;
  inicio: string;
  fim: string;
  status: AgendamentoStatus;
  observacao: string;
  token_hash?: string | null;
  created_at: string;
}

export interface HorarioLivreSlot {
  hora: string;
  inicioIso: string;
  fimIso: string;
}

export interface CarrinhoItemArmazenado {
  id: string;
  quantidade: number;
  /** Legado: ids dos adicionais escolhidos (1 unidade cada). */
  adicionais?: string[];
  /** Adicionais escolhidos com quantidade: adicionalId -> unidades. */
  adicionaisQtd?: Record<string, number>;
  /** Escolhas dos grupos: grupoId -> ids das opções escolhidas. */
  escolhas?: Record<string, string[]>;
  /** Observação livre do item (ex.: "sem cebola"). */
  observacao?: string;
}
