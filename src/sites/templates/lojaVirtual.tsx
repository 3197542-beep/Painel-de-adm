import { MessageCircle, ShoppingBag } from 'lucide-react';
import { AGENDA_CONFIG_PADRAO } from '../../lib/agenda';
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

export const LOJA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'TechPrime Store',
  fraseDestaque:
    'Tecnologia selecionada com garantia local, pronta entrega no bairro e atendimento rápido pelo WhatsApp.',
  sobre:
    'Selecionamos acessórios, áudio e eletrônicos testados para entregar desempenho real no dia a dia. Compre com retirada na loja ou receba no mesmo dia com pagamento facilitado.',
  corPrincipal: '#0F172A',
  corDestaque: '#4F46E5',
  tema: 'claro',
  servicos: [
    {
      id: 'loja-1',
      nome: 'Headphone Bluetooth ANC',
      descricao: 'Cancelamento ativo de ruído, bateria de 40h e carregamento rápido USB-C.',
      preco: 349.9,
      duracao_min: 30,
    },
    {
      id: 'loja-2',
      nome: 'Teclado Mecânico Compacto',
      descricao: 'Switches silenciosos, layout ABNT2 e estrutura reforçada em alumínio.',
      preco: 289,
      duracao_min: 30,
    },
    {
      id: 'loja-3',
      nome: 'Carregador Turbo GaN 65W',
      descricao: 'Duas portas USB-C compatíveis com notebooks, tablets e smartphones.',
      preco: 159,
      duracao_min: 30,
    },
    {
      id: 'loja-4',
      nome: 'Smartwatch Esportivo',
      descricao: 'Tela AMOLED, monitoramento cardíaco e resistência à água.',
      preco: 429,
      duracao_min: 30,
    },
    {
      id: 'loja-5',
      nome: 'Suporte Ergonômico Dobrável',
      descricao: 'Ajuste de altura em 6 níveis para notebooks de 11 a 17 polegadas.',
      preco: 89.9,
      duracao_min: 30,
    },
    {
      id: 'loja-6',
      nome: 'Mouse Sem Fio Silencioso',
      descricao: 'Sensor de alta precisão, recarregável e conexão dupla Bluetooth/USB.',
      preco: 119,
      duracao_min: 30,
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Terça-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Quarta-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Quinta-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Sexta-feira', aberto: true, abre: '09:00', fecha: '18:30' },
    { dia: 'Sábado', aberto: true, abre: '09:00', fecha: '14:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531977776666',
  mensagemWhatsapp: 'Olá! Vi o catálogo da loja e gostaria de consultar disponibilidade.',
  endereco: 'Av. Afonso Pena, 2150 — Centro, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Av.+Afonso+Pena,+2150,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/techprimestorebh',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
  },
};

export function LojaVirtualTemplate({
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
            <a href="#sobre">A Loja</a>
            <a href="#servicos">Catálogo</a>
            {agendaAtiva && <a href="#agendamento">Agendar</a>}
            <a href="#horarios">Horários</a>
            <a href="#localizacao">Retirada</a>
            <a href="#contato">Pedidos</a>
          </nav>

          {links.whatsapp && (
            <a
              href={links.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="vw-site-btn vw-site-btn-accent vw-site-btn-sm"
            >
              <ShoppingBag className="vw-site-icon" aria-hidden="true" />
              <span>Pedir agora</span>
            </a>
          )}
        </div>
      </header>

      <main id="topo">
        <section className="vw-site-hero">
          <div className="vw-site-container">
            <div className="vw-site-card vw-site-hero-box">
              <div className="vw-site-hero-monogram" aria-hidden="true">
                <ShoppingBag className="vw-site-icon" />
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
                    <span>Chamar no WhatsApp</span>
                  </a>
                )}
                <a href="#servicos" className="vw-site-btn vw-site-btn-secondary">
                  Explorar catálogo
                </a>
              </div>
              <p className="vw-site-hero-meta">{resumoHoje}</p>
            </div>
          </div>
        </section>

        <section id="sobre" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Sobre a loja</h2>
            </div>
            <div className="vw-site-card vw-site-sobre-card">
              <p className="vw-site-sobre-text">{config.sobre}</p>
            </div>
          </div>
        </section>

        <section id="servicos" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Produtos em destaque</h2>
              <p className="vw-site-sec-sub">Consulte disponibilidade e reserve pelo WhatsApp.</p>
            </div>

            {config.servicos.length === 0 ? (
              <div className="vw-site-card vw-site-empty-card">
                Nenhum produto em destaque no momento. Consulte nosso catálogo completo pelo WhatsApp.
              </div>
            ) : (
              <div className="vw-site-grid">
                {config.servicos.map((item, idx) => (
                  <article
                    key={`${item.id || 'loja'}-${idx}`}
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
                    <div className="vw-site-product-footer">
                      <p className="vw-site-product-price vw-site-tabular">
                        {formatarPrecoSite(item.preco)}
                      </p>
                      {links.whatsapp && (
                        <a
                          href={links.whatsapp}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="vw-site-inline-link"
                        >
                          Consultar →
                        </a>
                      )}
                    </div>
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
          tituloContato="Fazer pedido"
          subtituloContato="Envie o item escolhido pelo WhatsApp para combinar entrega ou retirada na loja."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function LojaVirtualThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <rect width="320" height="180" fill="#f8fafc" />
      <circle cx="255" cy="95" r="72" fill="#4f46e5" opacity="0.12" />
      <rect x="14" y="14" width="292" height="20" rx="5" fill="#ffffff" stroke="#e2e8f0" />
      <rect x="24" y="21" width="52" height="6" rx="3" fill="#0f172a" />
      <rect x="248" y="18" width="48" height="12" rx="4" fill="#4f46e5" />

      <rect x="22" y="54" width="126" height="12" rx="4" fill="#0f172a" />
      <rect x="22" y="72" width="102" height="10" rx="4" fill="#334155" />
      <rect x="22" y="92" width="132" height="6" rx="3" fill="#64748b" opacity="0.65" />
      <rect x="22" y="118" width="84" height="22" rx="6" fill="#4f46e5" />

      <g transform="translate(205, 56)">
        <rect x="0" y="18" width="76" height="68" rx="10" fill="#e2e8f0" />
        <path d="M18 22 C18 4, 58 4, 58 22" fill="none" stroke="#4f46e5" strokeWidth="4" />
        <circle cx="38" cy="52" r="14" fill="#4f46e5" opacity="0.22" />
        <rect x="26" y="48" width="24" height="8" rx="4" fill="#4f46e5" />
      </g>
    </svg>
  );
}
