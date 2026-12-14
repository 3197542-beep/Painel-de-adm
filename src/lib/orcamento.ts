/**
 * Lógica pura da solicitação de orçamento (seção SiteOrcamento).
 *
 * Genérica de propósito: serve para oficina mecânica hoje e para serviços
 * residenciais/limpeza depois — os campos específicos de cada nicho entram
 * como `camposExtras` (rótulo + valor) e só aparecem na mensagem se
 * preenchidos. Sem dependência de React/DOM para ser testável isolado.
 * O link wa.me é montado pela seção com `linkWhatsappSite` (sites/schema),
 * no mesmo padrão do carrinho (encodeURIComponent via schema).
 */

export interface OrcamentoCampoExtra {
  /** Rótulo exibido na mensagem, ex.: "Veículo", "Placa", "Endereço". */
  rotulo: string;
  valor?: string;
}

export interface OrcamentoDados {
  /** Nome de quem pede o orçamento (obrigatório). */
  nome: string;
  /** WhatsApp de quem pede, já formatado ou só dígitos (opcional). */
  whatsapp?: string;
  /**
   * Serviço/problema escolhido (obrigatório). Pode incluir a referência de
   * preço do site, ex.: "Troca de óleo e filtros (a partir de R$ 180,00)".
   */
  servico: string;
  /** Detalhe do sintoma/problema descrito pelo cliente (opcional). */
  detalhe?: string;
  /** Campos do nicho (veículo, placa, endereço...), na ordem exibida. */
  camposExtras?: OrcamentoCampoExtra[];
  /** Data preferida em ISO `yyyy-mm-dd` (input type=date) ou texto livre. */
  dataPreferencia?: string;
  observacao?: string;
}

export interface OrcamentoErros {
  nome?: string;
  servico?: string;
  whatsapp?: string;
}

function limpar(valor: string | undefined, max = 300): string {
  return String(valor ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Converte `yyyy-mm-dd` em `dd/mm/aaaa` sem passar por Date/fuso. Texto livre passa como está. */
export function formatarDataPreferencia(valor: string | undefined): string {
  const texto = limpar(valor, 40);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!m) return texto;
  const [, ano, mes, dia] = m;
  const mesNum = Number(mes);
  const diaNum = Number(dia);
  if (mesNum < 1 || mesNum > 12 || diaNum < 1 || diaNum > 31) return texto;
  return `${dia}/${mes}/${ano}`;
}

/**
 * Validação leve: nome e serviço/problema são obrigatórios; o WhatsApp do
 * cliente é opcional, mas se preenchido precisa ter DDD + número (10 ou 11
 * dígitos). Retorna objeto vazio quando está tudo certo.
 */
export function validarOrcamento(dados: OrcamentoDados): OrcamentoErros {
  const erros: OrcamentoErros = {};
  if (limpar(dados.nome, 80).length < 2) {
    erros.nome = 'Informe seu nome para a gente saber com quem falar.';
  }
  if (!limpar(dados.servico)) {
    erros.servico = 'Escolha o serviço ou o problema do veículo.';
  }
  const digitos = String(dados.whatsapp ?? '').replace(/\D/g, '');
  if (digitos.length > 0 && digitos.length !== 10 && digitos.length !== 11) {
    erros.whatsapp = 'Confira o WhatsApp: precisa do DDD + número.';
  }
  return erros;
}

/**
 * Monta a mensagem de WhatsApp da solicitação. Só entram linhas com valor
 * preenchido — nada de "Placa: " vazio. Mesmo estilo do pedido do carrinho
 * (cabeçalho + linhas "Rótulo: valor").
 */
export function montarMensagemOrcamento(params: {
  nomeNegocio: string;
  dados: OrcamentoDados;
}): string {
  const { dados } = params;
  const negocio = limpar(params.nomeNegocio, 80);
  const linhas: string[] = [
    negocio
      ? `Olá! Quero pedir um orçamento na ${negocio}.`
      : 'Olá! Quero pedir um orçamento.',
    '',
    `Nome: ${limpar(dados.nome, 80)}`,
  ];

  const whatsapp = limpar(dados.whatsapp, 30);
  if (whatsapp) linhas.push(`Meu WhatsApp: ${whatsapp}`);

  linhas.push(`Serviço/problema: ${limpar(dados.servico, 160)}`);

  const detalhe = limpar(dados.detalhe, 400);
  if (detalhe) linhas.push(`Detalhe: ${detalhe}`);

  for (const campo of dados.camposExtras ?? []) {
    const rotulo = limpar(campo.rotulo, 60);
    const valor = limpar(campo.valor, 160);
    if (rotulo && valor) linhas.push(`${rotulo}: ${valor}`);
  }

  const data = formatarDataPreferencia(dados.dataPreferencia);
  if (data) linhas.push(`Data de preferência: ${data}`);

  const observacao = limpar(dados.observacao, 400);
  if (observacao) linhas.push(`Observação: ${observacao}`);

  linhas.push('', 'Pode me passar o orçamento e o prazo? Obrigado!');
  return linhas.join('\n');
}
