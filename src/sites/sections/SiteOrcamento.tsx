import { useId, useMemo, useRef, useState } from 'react';
import { ClipboardList, MessageCircle } from 'lucide-react';
import { aplicarMascaraWhatsApp, extrairDigitos } from '../../lib/metricas';
import { montarMensagemOrcamento, validarOrcamento } from '../../lib/orcamento';
import { linkWhatsappSite } from '../schema';
import type { SiteConfig } from '../types';
import { formatarPrecoServico } from './SiteServicosGrid';
import './SiteOrcamento.css';

/**
 * Seção reutilizável de solicitação de orçamento (fluxo "orçamento primeiro",
 * sem agenda): o visitante descreve o serviço/problema e envia tudo organizado
 * para o WhatsApp do negócio (config.whatsapp). Pensada para oficina mecânica,
 * mas genérica via props — serviços residenciais/limpeza reusam trocando
 * título, rótulos e `camposExtras` (ex.: endereço, tipo de imóvel) em vez de
 * veículo/placa. A mensagem é montada pela função pura em lib/orcamento.ts.
 *
 * Importar por caminho direto ('../sections/SiteOrcamento') até o coordenador
 * registrá-la no barrel de seções.
 */

export interface SiteOrcamentoCampoExtra {
  /** Identificador estável do campo (chave de estado). */
  id: string;
  /** Rótulo do campo e da linha na mensagem, ex.: "Veículo", "Placa". */
  rotulo: string;
  placeholder?: string;
  ajuda?: string;
  /** 'metade' ocupa meia linha no desktop; padrão 'metade'. */
  largura?: 'metade' | 'inteira';
  maxLength?: number;
  /** Deixa o texto em maiúsculas (ex.: placa). */
  maiusculas?: boolean;
}

export interface SiteOrcamentoProps {
  config: SiteConfig;
  titulo?: string;
  subtitulo?: string;
  /** Rótulo do select de serviço/problema. */
  rotuloServico?: string;
  /** Opção livre no fim do select (valor enviado na mensagem). */
  opcaoOutroLabel?: string;
  mostrarDetalhe?: boolean;
  rotuloDetalhe?: string;
  placeholderDetalhe?: string;
  /** Campos do nicho: veículo/placa (oficina), endereço (residencial)... */
  camposExtras?: SiteOrcamentoCampoExtra[];
  mostrarDataPreferencia?: boolean;
  rotuloData?: string;
  mostrarObservacao?: boolean;
  textoBotao?: string;
  /** Nota curta abaixo do botão (ex.: "Sem compromisso..."). */
  notaRodape?: string;
  sectionId?: string;
  modoPreview?: boolean;
}

const VALOR_OUTRO = '__outro__';

function hojeIsoLocal(): string {
  const agora = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
}

export function SiteOrcamento({
  config,
  titulo = 'Peça seu orçamento',
  subtitulo = 'Conte o que o carro precisa e receba o orçamento pelo WhatsApp, sem compromisso.',
  rotuloServico = 'Qual serviço ou problema?',
  opcaoOutroLabel = 'Outro problema / não sei o que é',
  mostrarDetalhe = true,
  rotuloDetalhe = 'Detalhe do sintoma (opcional)',
  placeholderDetalhe = 'Ex.: barulho ao frear, luz da injeção acesa, carro falhando na subida...',
  camposExtras = [],
  mostrarDataPreferencia = true,
  rotuloData = 'Data de preferência (opcional)',
  mostrarObservacao = true,
  textoBotao = 'Enviar e pedir orçamento no WhatsApp',
  notaRodape = 'Orçamento sem compromisso. Você só aprova o serviço depois de ver o preço.',
  sectionId = 'orcamento',
  modoPreview = false,
}: SiteOrcamentoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const idCampo = (nome: string) => `vw-orc-${nome}-${uid}`;

  const servicos = useMemo(
    () => config.servicos.filter((s) => !s.esgotado && s.nome.trim()),
    [config.servicos],
  );

  const [servicoId, setServicoId] = useState('');
  const [detalhe, setDetalhe] = useState('');
  const [extras, setExtras] = useState<Record<string, string>>({});
  const [nome, setNome] = useState('');
  const [whatsappCliente, setWhatsappCliente] = useState('');
  const [dataPreferencia, setDataPreferencia] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erros, setErros] = useState<{ nome?: string; servico?: string; whatsapp?: string }>({});
  const [aviso, setAviso] = useState<string | null>(null);

  const refServico = useRef<HTMLSelectElement | null>(null);
  const refNome = useRef<HTMLInputElement | null>(null);
  const refWhatsapp = useRef<HTMLInputElement | null>(null);

  const servicoTexto = useMemo(() => {
    if (servicoId === VALOR_OUTRO) return opcaoOutroLabel;
    const srv = servicos.find((s) => s.id === servicoId);
    if (!srv) return '';
    const preco = formatarPrecoServico(srv);
    return preco && preco !== 'Sob consulta' ? `${srv.nome} (${preco.toLowerCase()})` : srv.nome;
  }, [opcaoOutroLabel, servicoId, servicos]);

  const dados = useMemo(
    () => ({
      nome,
      whatsapp: whatsappCliente ? aplicarMascaraWhatsApp(whatsappCliente) : '',
      servico: servicoTexto,
      detalhe,
      camposExtras: camposExtras.map((campo) => ({
        rotulo: campo.rotulo,
        valor: extras[campo.id] ?? '',
      })),
      dataPreferencia,
      observacao,
    }),
    [camposExtras, dataPreferencia, detalhe, extras, nome, observacao, servicoTexto, whatsappCliente],
  );

  const mensagem = useMemo(
    () => montarMensagemOrcamento({ nomeNegocio: config.nomeNegocio, dados }),
    [config.nomeNegocio, dados],
  );

  const limparErro = (campo: 'nome' | 'servico' | 'whatsapp') =>
    setErros((prev) => (prev[campo] ? { ...prev, [campo]: undefined } : prev));

  const handleEnviar = (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(null);
    const novosErros = validarOrcamento(dados);
    setErros(novosErros);
    if (novosErros.servico) {
      refServico.current?.focus();
      return;
    }
    if (novosErros.nome) {
      refNome.current?.focus();
      return;
    }
    if (novosErros.whatsapp) {
      refWhatsapp.current?.focus();
      return;
    }
    if (modoPreview) {
      setAviso('Modo pré-visualização: no site publicado, este botão abre o WhatsApp com a mensagem pronta.');
      return;
    }
    const link = linkWhatsappSite(config.whatsapp, mensagem);
    if (!link) {
      setAviso('O WhatsApp do negócio não está configurado. Tente o botão de contato da página.');
      return;
    }
    window.open(link, '_blank', 'noopener,noreferrer');
  };

  return (
    <section id={sectionId} className="vw-site-section vw-orc-section">
      <div className="vw-site-container">
        <div className="vw-site-sec-head">
          <h2 className="vw-site-sec-title">{titulo}</h2>
          <p className="vw-site-sec-sub">{subtitulo}</p>
        </div>

        <form
          className="vw-site-card vw-orc-card"
          onSubmit={handleEnviar}
          noValidate
          aria-label={titulo}
        >
          <fieldset className="vw-orc-grupo">
            <legend className="vw-orc-legenda">
              <span className="vw-orc-passo" aria-hidden="true">1</span>
              O que você precisa?
            </legend>

            <div className="vw-orc-grid">
              <div className="vw-orc-campo vw-orc-campo-inteiro">
                <label className="vw-orc-label" htmlFor={idCampo('servico')}>
                  {rotuloServico} *
                </label>
                <select
                  id={idCampo('servico')}
                  ref={refServico}
                  className="vw-site-input vw-orc-input"
                  value={servicoId}
                  aria-required="true"
                  aria-invalid={erros.servico ? true : undefined}
                  aria-describedby={erros.servico ? idCampo('erro-servico') : undefined}
                  onChange={(e) => {
                    setServicoId(e.target.value);
                    limparErro('servico');
                  }}
                >
                  <option value="">Selecione...</option>
                  {servicos.map((srv, idx) => (
                    <option key={`${srv.id || 'srv'}-${idx}`} value={srv.id}>
                      {srv.nome}
                      {formatarPrecoServico(srv) !== 'Sob consulta'
                        ? ` — ${formatarPrecoServico(srv).toLowerCase()}`
                        : ''}
                    </option>
                  ))}
                  <option value={VALOR_OUTRO}>{opcaoOutroLabel}</option>
                </select>
                {erros.servico && (
                  <p className="vw-orc-erro" id={idCampo('erro-servico')} role="alert">
                    {erros.servico}
                  </p>
                )}
              </div>

              {mostrarDetalhe && (
                <div className="vw-orc-campo vw-orc-campo-inteiro">
                  <label className="vw-orc-label" htmlFor={idCampo('detalhe')}>
                    {rotuloDetalhe}
                  </label>
                  <textarea
                    id={idCampo('detalhe')}
                    className="vw-site-input vw-orc-input vw-orc-textarea"
                    rows={3}
                    maxLength={400}
                    value={detalhe}
                    placeholder={placeholderDetalhe}
                    onChange={(e) => setDetalhe(e.target.value)}
                  />
                </div>
              )}

              {camposExtras.map((campo) => (
                <div
                  key={campo.id}
                  className={`vw-orc-campo${campo.largura === 'inteira' ? ' vw-orc-campo-inteiro' : ''}`}
                >
                  <label className="vw-orc-label" htmlFor={idCampo(campo.id)}>
                    {campo.rotulo} <span className="vw-orc-opcional">(opcional)</span>
                  </label>
                  <input
                    id={idCampo(campo.id)}
                    type="text"
                    className="vw-site-input vw-orc-input"
                    maxLength={campo.maxLength ?? 120}
                    value={extras[campo.id] ?? ''}
                    placeholder={campo.placeholder}
                    autoComplete="off"
                    aria-describedby={campo.ajuda ? idCampo(`ajuda-${campo.id}`) : undefined}
                    onChange={(e) =>
                      setExtras((prev) => ({
                        ...prev,
                        [campo.id]: campo.maiusculas
                          ? e.target.value.toUpperCase()
                          : e.target.value,
                      }))
                    }
                  />
                  {campo.ajuda && (
                    <p className="vw-orc-ajuda" id={idCampo(`ajuda-${campo.id}`)}>
                      {campo.ajuda}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset className="vw-orc-grupo">
            <legend className="vw-orc-legenda">
              <span className="vw-orc-passo" aria-hidden="true">2</span>
              Seus dados
            </legend>

            <div className="vw-orc-grid">
              <div className="vw-orc-campo">
                <label className="vw-orc-label" htmlFor={idCampo('nome')}>
                  Seu nome *
                </label>
                <input
                  id={idCampo('nome')}
                  ref={refNome}
                  type="text"
                  className="vw-site-input vw-orc-input"
                  maxLength={80}
                  autoComplete="name"
                  value={nome}
                  placeholder="Ex.: Lucas Almeida"
                  aria-required="true"
                  aria-invalid={erros.nome ? true : undefined}
                  aria-describedby={erros.nome ? idCampo('erro-nome') : undefined}
                  onChange={(e) => {
                    setNome(e.target.value);
                    limparErro('nome');
                  }}
                />
                {erros.nome && (
                  <p className="vw-orc-erro" id={idCampo('erro-nome')} role="alert">
                    {erros.nome}
                  </p>
                )}
              </div>

              <div className="vw-orc-campo">
                <label className="vw-orc-label" htmlFor={idCampo('whatsapp')}>
                  Seu WhatsApp <span className="vw-orc-opcional">(opcional)</span>
                </label>
                <input
                  id={idCampo('whatsapp')}
                  ref={refWhatsapp}
                  type="tel"
                  inputMode="tel"
                  className="vw-site-input vw-orc-input vw-site-tabular"
                  maxLength={16}
                  autoComplete="tel"
                  value={aplicarMascaraWhatsApp(whatsappCliente)}
                  placeholder="(31) 99999-9999"
                  aria-invalid={erros.whatsapp ? true : undefined}
                  aria-describedby={erros.whatsapp ? idCampo('erro-whatsapp') : undefined}
                  onChange={(e) => {
                    setWhatsappCliente(extrairDigitos(e.target.value).slice(0, 11));
                    limparErro('whatsapp');
                  }}
                />
                {erros.whatsapp && (
                  <p className="vw-orc-erro" id={idCampo('erro-whatsapp')} role="alert">
                    {erros.whatsapp}
                  </p>
                )}
              </div>

              {mostrarDataPreferencia && (
                <div className="vw-orc-campo">
                  <label className="vw-orc-label" htmlFor={idCampo('data')}>
                    {rotuloData}
                  </label>
                  <input
                    id={idCampo('data')}
                    type="date"
                    className="vw-site-input vw-orc-input vw-site-tabular"
                    min={hojeIsoLocal()}
                    value={dataPreferencia}
                    onChange={(e) => setDataPreferencia(e.target.value)}
                  />
                </div>
              )}

              {mostrarObservacao && (
                <div
                  className={`vw-orc-campo${mostrarDataPreferencia ? '' : ' vw-orc-campo-inteiro'}`}
                >
                  <label className="vw-orc-label" htmlFor={idCampo('observacao')}>
                    Observação <span className="vw-orc-opcional">(opcional)</span>
                  </label>
                  <input
                    id={idCampo('observacao')}
                    type="text"
                    className="vw-site-input vw-orc-input"
                    maxLength={200}
                    value={observacao}
                    placeholder="Algum detalhe a mais?"
                    onChange={(e) => setObservacao(e.target.value)}
                  />
                </div>
              )}
            </div>
          </fieldset>

          <details className="vw-orc-resumo">
            <summary>
              <ClipboardList className="vw-site-icon" aria-hidden="true" />
              Ver a mensagem que será enviada
            </summary>
            <pre className="vw-orc-resumo-texto">{mensagem}</pre>
          </details>

          {aviso && (
            <p className="vw-orc-aviso" role="status">
              {aviso}
            </p>
          )}

          <button type="submit" className="vw-site-btn vw-site-btn-accent vw-site-btn-lg vw-orc-botao">
            <MessageCircle className="vw-site-icon" aria-hidden="true" />
            <span>{textoBotao}</span>
          </button>
          {notaRodape && <p className="vw-orc-nota">{notaRodape}</p>}
        </form>
      </div>
    </section>
  );
}
