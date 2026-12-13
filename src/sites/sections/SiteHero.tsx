import { ArrowRight, MessageCircle, Play } from 'lucide-react';
import { resolverSrcImagemSite } from '../../lib/midia';
import type { SiteConfig } from '../types';
import { extrairIniciaisSite, obterLinksSeguros, resolverHorariosComHoje } from '../templates/shared';
import { BrandEmblemSvg, type SiteModeloVisual } from './SiteHeader';

function renderTituloComDestaque(
  textoBase: string,
  palavraDestaque: string | undefined,
  modelo: SiteModeloVisual,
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
  modelo: SiteModeloVisual;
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
          {modelo === 'salao' && (
            <div className="vw-site-salao-petals" aria-hidden="true">
              <svg viewBox="0 0 260 180" className="vw-site-salao-petals-svg">
                <path
                  d="M210 22 C226 18 238 30 228 46 C214 52 198 38 210 22 Z"
                  fill="currentColor"
                  opacity="0.16"
                />
                <path
                  d="M34 134 C48 122 64 134 54 150 C40 156 26 144 34 134 Z"
                  fill="currentColor"
                  opacity="0.12"
                />
                <path
                  d="M236 122 C248 118 256 128 248 140 C236 142 228 132 236 122 Z"
                  fill="currentColor"
                  opacity="0.14"
                />
              </svg>
            </div>
          )}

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
                {modelo === 'salao' && (
                  <span className="vw-site-hero-fallback-initials">{iniciais}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
