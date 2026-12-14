import { useState } from 'react';
import { Menu, MessageCircle, ShoppingBag, X } from 'lucide-react';
import { resolverSrcImagemSite } from '../../lib/midia';
import type { SiteConfig } from '../types';
import { extrairIniciaisSite, obterLinksSeguros } from '../templates/shared';

export interface SiteNavLink {
  href: string;
  label: string;
}

export type SiteModeloVisual =
  | 'barbearia'
  | 'salao'
  | 'restaurante'
  | 'clinica'
  | 'academia'
  | 'loja-virtual'
  | 'imobiliaria'
  | 'petshop'
  | 'oficina'
  | 'confeitaria'
  | 'floricultura'
  | 'estetica-automotiva'
  | 'servicos-residenciais'
  | 'limpeza'
  | 'fotografo'
  | 'padrao';

export function BrandEmblemSvg({
  modelo,
  iniciais,
}: {
  modelo: SiteModeloVisual;
  iniciais: string;
}) {
  if (modelo === 'barbearia') {
    return (
      <svg viewBox="0 0 40 40" className="vw-site-brand-svg" aria-hidden="true">
        <path
          d="M7 15 L12 8 L20 14 L28 8 L33 15 L30 22 H10 Z"
          fill="currentColor"
          opacity="0.92"
        />
        <rect x="10" y="24" width="20" height="3" rx="1.5" fill="currentColor" />
        <path
          d="M14 29 L26 35 M26 29 L14 35"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (modelo === 'salao') {
    return (
      <svg viewBox="0 0 40 40" className="vw-site-brand-svg vw-site-lotus-svg" aria-hidden="true">
        {/* Pétala central */}
        <path
          d="M20 7 C24.5 13 24.5 22 20 27 C15.5 22 15.5 13 20 7 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Pétalas internas */}
        <path
          d="M18.2 26.5 C12.5 23 10.5 16 12.5 10.5 C16.2 13 18.2 18.5 18.8 25.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M21.8 26.5 C27.5 23 29.5 16 27.5 10.5 C23.8 13 21.8 18.5 21.2 25.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Pétalas externas */}
        <path
          d="M17.5 28 C10.5 27.2 6.5 22 6 16.2 C10.5 17 14 20.8 16.8 26.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M22.5 28 C29.5 27.2 33.5 22 34 16.2 C29.5 17 26 20.8 23.2 26.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Base delicada */}
        <path
          d="M11 31.5 Q20 34 29 31.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (modelo === 'restaurante') {
    return (
      <svg viewBox="0 0 40 40" className="vw-site-brand-svg" aria-hidden="true">
        <path
          d="M11 20 C8 20 6 17 7 14 C8 11 11 10 13 11 C15 7 25 7 27 11 C29 10 32 11 33 14 C34 17 32 20 29 20 V26 H11 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <rect x="11" y="28" width="18" height="3.5" rx="1.5" fill="currentColor" />
      </svg>
    );
  }
  if (modelo === 'clinica') {
    return (
      <svg viewBox="0 0 40 40" className="vw-site-brand-svg" aria-hidden="true">
        <path
          d="M13 10 C10 10 8 13 9 18 C10 23 11 31 14 31 C16 31 17 24 20 24 C23 24 24 31 26 31 C29 31 30 23 31 18 C32 13 30 10 27 10 C24 10 22 12 20 12 C18 12 16 10 13 10 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M20 15 V21 M17 18 H23"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (modelo === 'academia') {
    return (
      <svg viewBox="0 0 40 40" className="vw-site-brand-svg" aria-hidden="true">
        <path
          d="M6 15 V25 M11 11 V29 M29 11 V29 M34 15 V25 M11 20 H29"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (modelo === 'loja-virtual') {
    return (
      <svg viewBox="0 0 40 40" className="vw-site-brand-svg" aria-hidden="true">
        <path
          d="M9 14 H31 L29.5 31 H10.5 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M15 17 V12 a5 5 0 0 1 10 0 v5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (modelo === 'imobiliaria') {
    return (
      <svg viewBox="0 0 40 40" className="vw-site-brand-svg" aria-hidden="true">
        <path
          d="M11 32 V9 H25 V32 M25 18 H31 V32 M7 32 H34"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15 14 H21 M15 19 H21 M15 24 H21"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return <span>{iniciais}</span>;
}

export function SiteHeader({
  config,
  modelo,
  navLinks,
  ctaLabel,
  ctaHref,
  cartCount,
  onCartClick,
}: {
  config: SiteConfig;
  modelo: SiteModeloVisual;
  navLinks: SiteNavLink[];
  ctaLabel: string;
  ctaHref?: string;
  cartCount?: number;
  onCartClick?: () => void;
}) {
  const [menuAberto, setMenuAberto] = useState(false);
  const iniciais = extrairIniciaisSite(config.nomeNegocio);
  const links = obterLinksSeguros(config);
  const logoSrc = resolverSrcImagemSite(config.logo?.url);

  const destinoCta = ctaHref ?? links.whatsapp ?? '#contato';
  const ehExterno = destinoCta.startsWith('https://');

  return (
    <header className="vw-site-header">
      <div className="vw-site-container vw-site-header-inner">
        <a href="#topo" className="vw-site-brand">
          {logoSrc ? (
            <img
              src={logoSrc}
              alt={config.logo?.alt || config.nomeNegocio}
              width={40}
              height={40}
              decoding="async"
              className="vw-site-logo-img"
            />
          ) : (
            <span className="vw-site-monogram" aria-hidden="true">
              <BrandEmblemSvg modelo={modelo} iniciais={iniciais} />
            </span>
          )}
          <span className="vw-site-brand-text">
            <span className="vw-site-brand-name">{config.nomeNegocio}</span>
            {config.slogan?.trim() && (
              <span className="vw-site-brand-sub">{config.slogan.trim()}</span>
            )}
          </span>
        </a>

        <nav className="vw-site-nav" aria-label="Navegação do site">
          {navLinks.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="vw-site-header-actions">
          {typeof cartCount === 'number' && (
            <a
              href="#seu-pedido"
              onClick={() => onCartClick?.()}
              className="vw-site-btn vw-site-btn-secondary vw-site-btn-sm vw-site-cart-pill"
              aria-label={`Ver pedido (${cartCount} itens)`}
            >
              <ShoppingBag className="vw-site-icon" aria-hidden="true" />
              <span className="vw-site-tabular">{cartCount}</span>
            </a>
          )}

          {destinoCta && (
            <a
              href={destinoCta}
              target={ehExterno ? '_blank' : undefined}
              rel={ehExterno ? 'noopener noreferrer' : undefined}
              className="vw-site-btn vw-site-btn-accent vw-site-btn-sm"
            >
              {ehExterno && <MessageCircle className="vw-site-icon" aria-hidden="true" />}
              <span>{ctaLabel}</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => setMenuAberto((prev) => !prev)}
            aria-expanded={menuAberto}
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
            className="vw-site-menu-toggle"
          >
            {menuAberto ? (
              <X className="vw-site-icon" aria-hidden="true" />
            ) : (
              <Menu className="vw-site-icon" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuAberto && (
        <nav className="vw-site-mobile-nav" aria-label="Menu rápido">
          <div className="vw-site-container vw-site-mobile-nav-inner">
            {navLinks.map((item) => (
              <a
                key={`mob-${item.href}`}
                href={item.href}
                onClick={() => setMenuAberto(false)}
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
