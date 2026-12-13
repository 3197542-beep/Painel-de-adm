import { Clock, ExternalLink, Instagram, MapPin, MessageCircle, Quote } from 'lucide-react';
import { obterPartesSaoPaulo, resolverHorariosComHoje, resumirHorariosCompacto } from '../../lib/agenda';
import { resolverSrcImagemSite } from '../../lib/midia';
import type { ProfissionalPublico, SiteConfig } from '../types';
import {
  extrairIniciaisSite,
  formatarWhatsappSite,
  obterLinksSeguros,
  SecaoHorarios,
} from '../templates/shared';
import { BrandEmblemSvg, type SiteModeloVisual } from './SiteHeader';

export function SiteEspecialistas({
  config,
  profissionais,
  modelo = 'padrao',
  titulo = 'Nossos Especialistas',
  subtitulo = 'Profissionais dedicados ao seu atendimento.',
}: {
  config: SiteConfig;
  profissionais?: ProfissionalPublico[];
  modelo?: SiteModeloVisual;
  titulo?: string;
  subtitulo?: string;
}) {
  if (config.secoes?.especialistas === false) return null;
  const lista =
    profissionais !== undefined
      ? [...profissionais]
          .sort((a, b) => a.ordem - b.ordem)
          .map((p) => ({
            key: p.codigo,
            codigo: p.codigo,
            nome: p.nome,
            especialidade: p.especialidade,
            foto: p.foto,
            fotoAlt: p.fotoAlt,
          }))
      : (config.agenda?.profissionais ?? []).map((p, idx) => ({
          key: `${p.id}-${idx}`,
          codigo: p.id,
          nome: p.nome,
          especialidade: p.especialidade ?? '',
          foto: p.foto,
          fotoAlt: p.fotoAlt,
        }));

  if (lista.length === 0) return null;

  return (
    <section id="especialistas" className="vw-site-section">
      <div className="vw-site-container">
        <div className="vw-site-sec-head">
          <h2 className="vw-site-sec-title">{titulo}</h2>
          <p className="vw-site-sec-sub">{subtitulo}</p>
        </div>

        <div className="vw-site-team-grid">
          {lista.map((pr, idx) => {
            const src = resolverSrcImagemSite(pr.foto);
            const iniciais = extrairIniciaisSite(pr.nome);
            return (
              <article key={`${pr.key}-${idx}`} className="vw-site-card vw-site-team-card">
                <div className="vw-site-team-avatar-wrap">
                  {src ? (
                    <img
                      src={src}
                      alt={pr.fotoAlt || pr.nome}
                      width={320}
                      height={320}
                      loading="lazy"
                      decoding="async"
                      className="vw-site-team-avatar-img"
                    />
                  ) : (
                    <div
                      className={`vw-site-team-avatar-fallback ${
                        modelo === 'salao' ? 'vw-site-team-avatar-salao' : ''
                      }`}
                      aria-hidden="true"
                    >
                      {modelo === 'salao' ? (
                        <div className="vw-site-team-lotus-stack">
                          <BrandEmblemSvg modelo="salao" iniciais={iniciais} />
                          <span>{iniciais}</span>
                        </div>
                      ) : (
                        <span>{iniciais}</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="vw-site-team-body">
                  <h3 className="vw-site-service-title">{pr.nome}</h3>
                  {pr.especialidade && (
                    <p className="vw-site-team-spec">{pr.especialidade}</p>
                  )}
                  {config.agenda?.ativa && (
                    <a
                      href="#agendamento"
                      className="vw-site-inline-link"
                      onClick={() => {
                        window.dispatchEvent(
                          new CustomEvent('vw-agendar-profissional', {
                            detail: { codigo: pr.codigo },
                          }),
                        );
                      }}
                    >
                      Agendar com {pr.nome.split(' ')[0]}
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Faixa compacta de informações (Horário de Funcionamento, Nossa Localização e Fale Conosco).
 */
export function SiteFaixaInfoRapida({ config }: { config: SiteConfig }) {
  const mostrarHorarios = config.secoes?.horarios !== false;
  const mostrarLocal = config.secoes?.localizacao !== false;
  const mostrarContato = config.secoes?.contato !== false;

  if (!mostrarHorarios && !mostrarLocal && !mostrarContato) return null;

  const links = obterLinksSeguros(config);
  const foneFormatado = formatarWhatsappSite(config.whatsapp);
  const { abertoAgora } = resolverHorariosComHoje(config.horarios);
  const resumoHorarios = resumirHorariosCompacto(config.horarios);

  return (
    <section aria-label="Informações rápidas" className="vw-site-section vw-site-section-tight">
      <div className="vw-site-container">
        <div className="vw-site-card vw-site-info-strip">
          {mostrarHorarios && (
            <div className="vw-site-info-strip-item">
              <span className="vw-site-info-strip-ico" aria-hidden="true">
                <Clock className="vw-site-icon vw-site-accent-icon" />
              </span>
              <div>
                <p className="vw-site-info-strip-title">
                  Horário de Funcionamento{' '}
                  {abertoAgora && <span className="vw-site-info-open-tag">Aberto agora</span>}
                </p>
                <p className="vw-site-info-strip-sub vw-site-tabular">{resumoHorarios}</p>
              </div>
            </div>
          )}

          {mostrarLocal && (
            <div className="vw-site-info-strip-item">
              <span className="vw-site-info-strip-ico" aria-hidden="true">
                <MapPin className="vw-site-icon vw-site-accent-icon" />
              </span>
              <div>
                <p className="vw-site-info-strip-title">Nossa Localização</p>
                <p className="vw-site-info-strip-sub">{config.endereco}</p>
              </div>
            </div>
          )}

          {mostrarContato && (
            <div className="vw-site-info-strip-cta">
              {links.whatsapp ? (
                <a
                  href={links.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vw-site-btn vw-site-btn-accent vw-site-info-strip-btn"
                >
                  <MessageCircle className="vw-site-icon" aria-hidden="true" />
                  <span>
                    Fale Conosco{foneFormatado ? ` · ${foneFormatado}` : ''}
                  </span>
                </a>
              ) : (
                <a href="#contato" className="vw-site-btn vw-site-btn-accent vw-site-info-strip-btn">
                  <MessageCircle className="vw-site-icon" aria-hidden="true" />
                  <span>Fale Conosco</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Só renderiza quando explicitamente ativado (secoes.numeros === true) E com itens preenchidos.
 * Nunca exibe estatísticas inventadas por padrão.
 */
export function SiteNumeros({ config }: { config: SiteConfig }) {
  if (config.secoes?.numeros !== true) return null;
  const itens = config.numeros ?? [];
  if (itens.length === 0) return null;

  return (
    <section aria-label="Indicadores do negócio" className="vw-site-section vw-site-section-tight">
      <div className="vw-site-container">
        <div className="vw-site-stats-grid">
          {itens.map((item, idx) => (
            <div key={`${item.id}-${idx}`} className="vw-site-card vw-site-stat-card">
              <strong className="vw-site-stat-val vw-site-tabular">{item.valor}</strong>
              <span className="vw-site-stat-lbl">{item.rotulo}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Só renderiza quando explicitamente ativado (secoes.depoimentos === true) E com itens preenchidos.
 * Nunca exibe avaliações fictícias por padrão.
 */
export function SiteDepoimentos({ config }: { config: SiteConfig }) {
  if (config.secoes?.depoimentos !== true) return null;
  const itens = config.depoimentos ?? [];
  if (itens.length === 0) return null;

  return (
    <section id="avaliacoes" className="vw-site-section">
      <div className="vw-site-container">
        <div className="vw-site-sec-head">
          <h2 className="vw-site-sec-title">Avaliações</h2>
          <p className="vw-site-sec-sub">Relatos reais enviados por clientes.</p>
        </div>

        <div className="vw-site-depo-grid">
          {itens.map((item, idx) => (
            <blockquote key={`${item.id}-${idx}`} className="vw-site-card vw-site-depo-card">
              <Quote className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
              <p className="vw-site-depo-text">“{item.texto}”</p>
              <footer className="vw-site-depo-author">
                <strong>{item.autor}</strong>
                {item.detalhe && <span> · {item.detalhe}</span>}
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SiteSobreHorariosContatoRodape({
  config,
  tituloSobre = 'Sobre',
  tituloContato = 'Contato',
  subtituloContato = 'Fale diretamente pelo WhatsApp para tirar dúvidas ou solicitar atendimento.',
  modoPreview = false,
  mostrarBotaoFlutuante = true,
}: {
  config: SiteConfig;
  tituloSobre?: string;
  tituloContato?: string;
  subtituloContato?: string;
  modoPreview?: boolean;
  mostrarBotaoFlutuante?: boolean;
}) {
  const links = obterLinksSeguros(config);
  const foneFormatado = formatarWhatsappSite(config.whatsapp);
  const anoAtual = obterPartesSaoPaulo(new Date()).ano;
  const logoSrc = resolverSrcImagemSite(config.logo?.url);

  return (
    <>
      {config.secoes?.sobre !== false && (
        <section id="sobre" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">{tituloSobre}</h2>
            </div>
            <div className="vw-site-card vw-site-sobre-card">
              <p className="vw-site-sobre-text">{config.sobre}</p>
            </div>
          </div>
        </section>
      )}

      {config.secoes?.horarios !== false && <SecaoHorarios horarios={config.horarios} />}

      {config.secoes?.localizacao !== false && (
        <section id="localizacao" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Localização</h2>
            </div>

            <div className="vw-site-card vw-site-local-card">
              <div className="vw-site-local-addr">
                <MapPin className="vw-site-icon vw-site-accent-icon" aria-hidden="true" />
                <p>{config.endereco}</p>
              </div>
              {links.mapa && (
                <a
                  href={links.mapa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vw-site-btn vw-site-btn-secondary"
                >
                  <ExternalLink className="vw-site-icon" aria-hidden="true" />
                  <span>Ver no mapa</span>
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {config.secoes?.contato !== false && (
        <section id="contato" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-card vw-site-contact-card">
              <div className="vw-site-sec-head">
                <h2 className="vw-site-sec-title">{tituloContato}</h2>
                <p className="vw-site-sec-sub">{subtituloContato}</p>
              </div>

              <div className="vw-site-contact-actions">
                {links.whatsapp && (
                  <a
                    href={links.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vw-site-btn vw-site-btn-accent vw-site-btn-lg"
                  >
                    <MessageCircle className="vw-site-icon" aria-hidden="true" />
                    <span>Chamar no WhatsApp</span>
                  </a>
                )}
                {links.instagram && (
                  <a
                    href={links.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vw-site-btn vw-site-btn-secondary vw-site-btn-lg"
                  >
                    <Instagram className="vw-site-icon" aria-hidden="true" />
                    <span>Instagram</span>
                  </a>
                )}
              </div>

              {foneFormatado && (
                <p className="vw-site-contact-phone vw-site-tabular">
                  WhatsApp: {foneFormatado}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      <footer className="vw-site-footer">
        <div className="vw-site-container vw-site-footer-inner">
          <div className="vw-site-footer-brand">
            {logoSrc && (
              <img
                src={logoSrc}
                alt={config.logo?.alt || config.nomeNegocio}
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="vw-site-logo-img"
              />
            )}
            <p>
              © {anoAtual} {config.nomeNegocio}. Todos os direitos reservados.
            </p>
          </div>
          <p>{config.endereco}</p>
        </div>
      </footer>

      {mostrarBotaoFlutuante && !modoPreview && links.whatsapp && (
        <a
          href={links.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chamar no WhatsApp"
          className="vw-site-wa-float"
        >
          <MessageCircle className="vw-site-icon-lg" aria-hidden="true" />
        </a>
      )}
    </>
  );
}
