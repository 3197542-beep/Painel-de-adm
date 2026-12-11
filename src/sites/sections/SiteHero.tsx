import { ArrowRight, MessageCircle, Play } from 'lucide-react';
import { resolverSrcImagemSite } from '../../lib/midia';
import type { SiteConfig } from '../types';
import { extrairIniciaisSite, obterLinksSeguros, resolverHorariosComHoje } from '../templates/shared';
import { BrandEmblemSvg } from './SiteHeader';

function renderTituloComDestaque(
  textoBase: string,
  palavraDestaque: string | undefined,
  modelo: 'barbearia' | 'restaurante' | 'clinica' | 'padrao',
) {
  const palavra = String(palavraDestaque ?? '').trim();
  if (!palavra) return textoBase;

  const idx = textoBase.toLowerCase().indexOf(palavra.toLowerCase());
  if (idx === -1) {
    return (
      <>
        {textoBase}{' '}
        <span className={`vw-site-hero-hl vw-site-hero-hl-${modelo}`}>{palavra}</span>
      </>
    );
  }

  const antes = textoBase.slice(0, idx);
  const trecho = textoBase.slice(idx, idx + palavra.length);
  const depois = textoBase.slice(idx + palavra.length);

  return (
    <>
      {antes}
      <span className={`vw-site-hero-hl vw-site-hero-hl-${modelo}`}>{trecho}</span>
      {depois}
    </>
  );
}

export function SiteHero({
  config,
  modelo,
  tituloPrincipal,
  ctaPrimarioLabel,
  ctaPrimarioHref,
  ctaSecundarioLabel,
  ctaSecundarioHref,
  modoPreview = false,
}: {
  config: SiteConfig;
  modelo: 'barbearia' | 'restaurante' | 'clinica' | 'padrao';
  tituloPrincipal: string;
  ctaPrimarioLabel: string;
  ctaPrimarioHref?: string;
  ctaSecundarioLabel: string;
  ctaSecundarioHref: string;
  modoPreview?: boolean;
}) {
  const links = obterLinksSeguros(config);
  const { resumoHoje } = resolverHorariosComHoje(config.horarios);
  const heroSrc = resolverSrcImagemSite(config.heroFoto?.url);
  const iniciais = extrairIniciaisSite(config.nomeNegocio);

  const destinoPrimario = ctaPrimarioHref ?? links.whatsapp ?? '#contato';
  const externoPrimario = destinoPrimario.startsWith('https://');

  const tituloConteudo = renderTituloComDestaque(
    tituloPrincipal,
    config.heroPalavraDestaque,
    modelo,
  );

  return (
    <section className="vw-site-hero">
      <div className="vw-site-container">
        <div className="vw-site-card vw-site-hero-box vw-site-hero-split-grid">
          <div className="vw-site-hero-col-copy">
            {config.heroSelo?.trim() && (
              <span className="vw-site-hero-badge">{config.heroSelo.trim()}</span>
            )}

            {modoPreview ? (
              <p className="vw-site-hero-title vw-site-hero-title-editorial">
                {tituloConteudo}
              </p>
            ) : (
              <h1 className="vw-site-hero-title vw-site-hero-title-editorial">
                {tituloConteudo}
              </h1>
            )}

            <p className="vw-site-hero-desc">{config.fraseDestaque}</p>

            <div className="vw-site-hero-actions">
              <a
                href={destinoPrimario}
                target={externoPrimario ? '_blank' : undefined}
                rel={externoPrimario ? 'noopener noreferrer' : undefined}
                className="vw-site-btn vw-site-btn-accent"
              >
                {externoPrimario && <MessageCircle className="vw-site-icon" aria-hidden="true" />}
                <span>{ctaPrimarioLabel}</span>
                {!externoPrimario && <ArrowRight className="vw-site-icon" aria-hidden="true" />}
              </a>

              <a href={ctaSecundarioHref} className="vw-site-btn vw-site-btn-secondary">
                {modelo === 'clinica' && <Play className="vw-site-icon" aria-hidden="true" />}
                <span>{ctaSecundarioLabel}</span>
              </a>
            </div>

            <p className="vw-site-hero-meta">{resumoHoje}</p>
          </div>

          <div className="vw-site-hero-col-media">
            {heroSrc ? (
              <div className="vw-site-hero-photo-wrap">
                <img
                  src={heroSrc}
                  alt={config.heroFoto?.alt || config.nomeNegocio}
                  width={720}
                  height={540}
                  decoding="async"
                  className="vw-site-hero-photo"
                />
              </div>
            ) : (
              <div
                className={`vw-site-hero-fallback vw-site-hero-fallback-${modelo}`}
                aria-hidden="true"
              >
                <div className="vw-site-hero-fallback-glow" />
                <div className="vw-site-hero-fallback-emblem">
                  <BrandEmblemSvg modelo={modelo} iniciais={iniciais} />
                </div>
                <p className="vw-site-hero-fallback-name">{config.nomeNegocio}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
