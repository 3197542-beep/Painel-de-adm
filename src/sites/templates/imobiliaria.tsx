import { Building2, MessageCircle } from 'lucide-react';
import { AGENDA_CONFIG_PADRAO, clampDuracaoMin } from '../../lib/agenda';
import type { SiteConfig } from '../types';
import {
  SecaoAgendamentoSite,
  SecaoHorarios,
  SecaoLocalizacaoEContato,
  SiteTituloHero,
  construirVariaveisSite,
  extrairIniciaisSite,
  formatarPrecoSite,
  obterLinksSeguros,
  resolverHorariosComHoje,
  type SiteTemplateProps,
} from './shared';

export const IMOBILIARIA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Horizonte Imóveis',
  fraseDestaque:
    'Encontre o imóvel ideal com consultoria transparente, visitas agendadas e suporte completo na documentação.',
  sobre:
    'Atuamos na compra, venda e locação de imóveis residenciais e comerciais selecionados. Acompanhamos todas as etapas da negociação com avaliação justa, clareza jurídica e atendimento direto.',
  corPrincipal: '#0F172A',
  corDestaque: '#059669',
  tema: 'claro',
  servicos: [
    {
      id: 'imob-1',
      nome: 'Apartamento 3 Quartos — Savassi',
      descricao: '112m², suíte, varanda gourmet, 2 vagas cobertas e lazer completo.',
      preco: 980000,
      duracao_min: 45,
    },
    {
      id: 'imob-2',
      nome: 'Casa Contemporânea — Pampulha',
      descricao: '240m² construídos, 4 quartos, área externa com jardim e garagem.',
      preco: 1450000,
      duracao_min: 60,
    },
    {
      id: 'imob-3',
      nome: 'Sala Comercial — Centro',
      descricao: '54m², recepção montada, ar-condicionado e portaria 24h.',
      preco: 3200,
      duracao_min: 30,
    },
    {
      id: 'imob-4',
      nome: 'Cobertura Duplex — Funcionários',
      descricao: '185m², vista definitiva, 3 suítes e espaço gourmet privativo.',
      preco: 1790000,
      duracao_min: 60,
    },
    {
      id: 'imob-5',
      nome: 'Studio Mobiliado — Locação',
      descricao: '38m², pronto para morar próximo a comércios e transporte.',
      preco: 2650,
      duracao_min: 30,
    },
    {
      id: 'imob-6',
      nome: 'Avaliação e Regularização Imobiliária',
      descricao: 'Laudo de mercado, revisão contratual e assessoria para financiamento.',
      preco: null,
      duracao_min: 45,
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '08:30', fecha: '18:30' },
    { dia: 'Terça-feira', aberto: true, abre: '08:30', fecha: '18:30' },
    { dia: 'Quarta-feira', aberto: true, abre: '08:30', fecha: '18:30' },
    { dia: 'Quinta-feira', aberto: true, abre: '08:30', fecha: '18:30' },
    { dia: 'Sexta-feira', aberto: true, abre: '08:30', fecha: '18:00' },
    { dia: 'Sábado', aberto: true, abre: '09:00', fecha: '13:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531955554444',
  mensagemWhatsapp: 'Olá! Gostaria de agendar uma visita ou saber mais sobre um imóvel.',
  endereco: 'Av. do Contorno, 6480 — Savassi, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Av.+do+Contorno,+6480,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/horizonteimoveisbh',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
  },
};

export function ImobiliariaTemplate({
  siteId,
  siteSlug,
  config,
  profissionais,
  modoPreview = false,
}: SiteTemplateProps) {
  const iniciais = extrairIniciaisSite(config.nomeNegocio);
  const links = obterLinksSeguros(config);
  const { resumoHoje } = resolverHorariosComHoje(config.horarios);
  const agendaAtiva = config.agenda?.ativa === true;

  return (
    <div
      data-site={siteId}
      data-site-tema={config.tema}
      className="vw-site-root"
      style={construirVariaveisSite(config)}
    >
      <header className="vw-site-header">
        <div className="vw-site-container vw-site-header-inner">
          <a href="#topo" className="vw-site-brand">
            <span className="vw-site-monogram" aria-hidden="true">
              {iniciais}
            </span>
            <span className="vw-site-brand-name">{config.nomeNegocio}</span>
          </a>

          <nav className="vw-site-nav" aria-label="Navegação do site">
            <a href="#sobre">Sobre</a>
            <a href="#servicos">Imóveis</a>
            {agendaAtiva && <a href="#agendamento">Agendar visita</a>}
            <a href="#horarios">Atendimento</a>
            <a href="#localizacao">Escritório</a>
            <a href="#contato">Visitas</a>
          </nav>

          {links.whatsapp && (
            <a
              href={links.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="vw-site-btn vw-site-btn-accent vw-site-btn-sm"
            >
              <Building2 className="vw-site-icon" aria-hidden="true" />
              <span>Agendar visita</span>
            </a>
          )}
        </div>
      </header>

      <main id="topo">
        <section className="vw-site-hero">
          <div className="vw-site-container">
            <div className="vw-site-card vw-site-hero-box">
              <div className="vw-site-hero-monogram" aria-hidden="true">
                <Building2 className="vw-site-icon" />
              </div>
              <SiteTituloHero nome={config.nomeNegocio} modoPreview={modoPreview} />
              <p className="vw-site-hero-desc">{config.fraseDestaque}</p>

              <div className="vw-site-hero-actions">
                {links.whatsapp && (
                  <a
                    href={links.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vw-site-btn vw-site-btn-accent"
                  >
                    <MessageCircle className="vw-site-icon" aria-hidden="true" />
                    <span>Falar com consultor</span>
                  </a>
                )}
                <a href="#servicos" className="vw-site-btn vw-site-btn-secondary">
                  Ver imóveis e serviços
                </a>
              </div>
              <p className="vw-site-hero-meta">{resumoHoje}</p>
            </div>
          </div>
        </section>

        <section id="sobre" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Sobre a imobiliária</h2>
            </div>
            <div className="vw-site-card vw-site-sobre-card">
              <p className="vw-site-sobre-text">{config.sobre}</p>
            </div>
          </div>
        </section>

        <section id="servicos" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Imóveis e consultoria</h2>
              <p className="vw-site-sec-sub">Oportunidades selecionadas e atendimento especializado.</p>
            </div>

            {config.servicos.length === 0 ? (
              <div className="vw-site-card vw-site-empty-card">
                Nenhum imóvel listado no momento. Fale com nossa equipe pelo WhatsApp para receber opções exclusivas.
              </div>
            ) : (
              <div className="vw-site-grid">
                {config.servicos.map((item, idx) => (
                  <article
                    key={`${item.id || 'imob'}-${idx}`}
                    className="vw-site-card vw-site-service-card"
                  >
                    <div>
                      <div className="vw-site-service-head">
                        <h3 className="vw-site-service-title">{item.nome}</h3>
                        <span className="vw-site-service-idx vw-site-tabular">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>
                      {item.descricao && <p className="vw-site-service-desc">{item.descricao}</p>}
                    </div>
                    <p className="vw-site-service-price vw-site-tabular">
                      {formatarPrecoSite(item.preco)}
                      {agendaAtiva ? ` · ${clampDuracaoMin(item.duracao_min, 30)} min` : ''}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <SecaoAgendamentoSite
          siteId={siteId}
          siteSlug={siteSlug}
          config={config}
          profissionais={profissionais}
          modoPreview={modoPreview}
        />
        <SecaoHorarios horarios={config.horarios} />
        <SecaoLocalizacaoEContato
          config={config}
          tituloContato="Agende uma visita"
          subtituloContato="Fale com nossa equipe pelo WhatsApp para receber fotos, detalhes e agendar visita presencial."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function ImobiliariaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbImobBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e3a5f" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#thumbImobBg)" />
      <circle cx="255" cy="70" r="62" fill="#10b981" opacity="0.16" />
      <rect x="14" y="14" width="292" height="20" rx="5" fill="#020617" opacity="0.55" />
      <rect x="24" y="21" width="52" height="6" rx="3" fill="#e2e8f0" />
      <rect x="248" y="18" width="48" height="12" rx="4" fill="#059669" />

      <rect x="22" y="54" width="124" height="12" rx="4" fill="#ffffff" />
      <rect x="22" y="72" width="102" height="10" rx="4" fill="#34d399" />
      <rect x="22" y="92" width="130" height="6" rx="3" fill="#cbd5e1" opacity="0.7" />
      <rect x="22" y="118" width="84" height="22" rx="6" fill="#059669" />

      <g transform="translate(206, 54)" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinejoin="round">
        <path d="M44 10 L82 40 L82 86 L6 86 L6 40 Z" fill="#0f172a" opacity="0.85" />
        <rect x="34" y="56" width="20" height="30" fill="#059669" stroke="none" />
        <rect x="18" y="42" width="14" height="14" rx="2" stroke="#94a3b8" />
        <rect x="56" y="42" width="14" height="14" rx="2" stroke="#94a3b8" />
      </g>
    </svg>
  );
}
