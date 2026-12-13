import { Dumbbell, MessageCircle } from 'lucide-react';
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

export const ACADEMIA_DEFAULT_CONFIG: SiteConfig = {
  nomeNegocio: 'Academia Força Bruta',
  fraseDestaque:
    'Supere seus limites com treinos personalizados, equipamentos modernos e acompanhamento profissional.',
  sobre:
    'Estrutura completa para musculação, treinamento funcional e condicionamento físico. Professores presentes no salão o tempo todo para corrigir postura, evoluir cargas com segurança e montar sua ficha de treino.',
  corPrincipal: '#18181B',
  corDestaque: '#E11D48',
  tema: 'escuro',
  servicos: [
    {
      id: 'acad-1',
      nome: 'Plano Mensal Musculação',
      descricao: 'Acesso livre a toda área de peso livre e máquinas em qualquer horário.',
      preco: 129.9,
      duracao_min: 30,
    },
    {
      id: 'acad-2',
      nome: 'Plano Completo + Aulas Coletivas',
      descricao: 'Musculação, funcional, spinning e alongamento incluídos na mensalidade.',
      preco: 169.9,
      duracao_min: 45,
    },
    {
      id: 'acad-3',
      nome: 'Avaliação Física Completa',
      descricao: 'Bioimpedância, medidas corporais e planejamento individualizado de metas.',
      preco: 80,
      duracao_min: 40,
    },
    {
      id: 'acad-4',
      nome: 'Consultoria Personal (4x/mês)',
      descricao: 'Acompanhamento semanal com ajuste de série e foco em resultados.',
      preco: 280,
      duracao_min: 60,
    },
    {
      id: 'acad-5',
      nome: 'Aula Experimental',
      descricao: 'Conheça o espaço e treine um dia inteiro com orientação da equipe.',
      preco: 0,
      duracao_min: 50,
    },
    {
      id: 'acad-6',
      nome: 'Plano Trimestral',
      descricao: 'Compromisso de 90 dias com desconto especial e reavaliação inclusa.',
      preco: 349,
      duracao_min: 30,
    },
  ],
  horarios: [
    { dia: 'Segunda-feira', aberto: true, abre: '06:00', fecha: '22:00' },
    { dia: 'Terça-feira', aberto: true, abre: '06:00', fecha: '22:00' },
    { dia: 'Quarta-feira', aberto: true, abre: '06:00', fecha: '22:00' },
    { dia: 'Quinta-feira', aberto: true, abre: '06:00', fecha: '22:00' },
    { dia: 'Sexta-feira', aberto: true, abre: '06:00', fecha: '21:30' },
    { dia: 'Sábado', aberto: true, abre: '08:00', fecha: '14:00' },
    { dia: 'Domingo', aberto: false, abre: '', fecha: '' },
  ],
  whatsapp: '5531988887777',
  mensagemWhatsapp: 'Olá! Quero conhecer os planos e agendar minha aula experimental.',
  endereco: 'Rua Pernambuco, 890 — Funcionários, Belo Horizonte - MG',
  linkMapa: 'https://maps.google.com/?q=Rua+Pernambuco,+890,+Belo+Horizonte+-+MG',
  instagram: 'https://instagram.com/academiaforcabruta',
  agenda: {
    ...AGENDA_CONFIG_PADRAO,
    ativa: false,
  },
};

export function AcademiaTemplate({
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
            <a href="#sobre">Estrutura</a>
            <a href="#servicos">Planos</a>
            {agendaAtiva && <a href="#agendamento">Agendar</a>}
            <a href="#horarios">Horários</a>
            <a href="#localizacao">Localização</a>
            <a href="#contato">Matrícula</a>
          </nav>

          {links.whatsapp && (
            <a
              href={links.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="vw-site-btn vw-site-btn-accent vw-site-btn-sm"
            >
              <MessageCircle className="vw-site-icon" aria-hidden="true" />
              <span>Matricular</span>
            </a>
          )}
        </div>
      </header>

      <main id="topo">
        <section className="vw-site-hero">
          <div className="vw-site-container">
            <div className="vw-site-card vw-site-hero-box vw-site-hero-split">
              <div>
                <div className="vw-site-hero-monogram" aria-hidden="true">
                  <Dumbbell className="vw-site-icon" />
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
                    Ver planos e modalidades
                  </a>
                </div>
                <p className="vw-site-hero-meta">{resumoHoje}</p>
              </div>
            </div>
          </div>
        </section>

        <section id="sobre" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Sobre a academia</h2>
            </div>
            <div className="vw-site-card vw-site-sobre-card">
              <p className="vw-site-sobre-text">{config.sobre}</p>
            </div>
          </div>
        </section>

        <section id="servicos" className="vw-site-section">
          <div className="vw-site-container">
            <div className="vw-site-sec-head">
              <h2 className="vw-site-sec-title">Planos e modalidades</h2>
              <p className="vw-site-sec-sub">Escolha o plano ideal para sua rotina de treino.</p>
            </div>

            {config.servicos.length === 0 ? (
              <div className="vw-site-card vw-site-empty-card">
                Nenhum plano cadastrado no momento. Fale conosco pelo WhatsApp para valores atualizados.
              </div>
            ) : (
              <div className="vw-site-grid">
                {config.servicos.map((item, idx) => (
                  <article
                    key={`${item.id || 'acad'}-${idx}`}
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
          tituloContato="Comece hoje"
          subtituloContato="Agende sua aula experimental ou tire dúvidas sobre planos direto no WhatsApp."
          modoPreview={modoPreview}
        />
      </main>
    </div>
  );
}

export function AcademiaThumbnail() {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="thumbAcadBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#09090b" />
          <stop offset="100%" stopColor="#1f1218" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#thumbAcadBg)" />
      <circle cx="255" cy="95" r="70" fill="#e11d48" opacity="0.18" />
      <rect x="14" y="14" width="292" height="20" rx="5" fill="#000000" opacity="0.55" />
      <rect x="24" y="21" width="44" height="6" rx="3" fill="#f43f5e" />
      <rect x="248" y="18" width="48" height="12" rx="4" fill="#e11d48" />

      <rect x="22" y="54" width="120" height="13" rx="4" fill="#ffffff" />
      <rect x="22" y="73" width="90" height="11" rx="4" fill="#f43f5e" />
      <rect x="22" y="94" width="132" height="6" rx="3" fill="#a1a1aa" opacity="0.7" />
      <rect x="22" y="120" width="84" height="22" rx="6" fill="#e11d48" />

      <g transform="translate(198, 72)" fill="#f43f5e">
        <rect x="0" y="12" width="10" height="32" rx="3" />
        <rect x="12" y="4" width="10" height="48" rx="3" />
        <rect x="24" y="22" width="48" height="12" rx="3" fill="#e4e4e7" />
        <rect x="74" y="4" width="10" height="48" rx="3" />
        <rect x="86" y="12" width="10" height="32" rx="3" />
      </g>
    </svg>
  );
}
