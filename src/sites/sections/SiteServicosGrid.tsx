import { ArrowRight, Scissors, Sparkles, Stethoscope, UtensilsCrossed } from 'lucide-react';
import { clampDuracaoMin } from '../../lib/agenda';
import { resolverSrcImagemSite } from '../../lib/midia';
import type { SiteConfig, SiteServicoItem } from '../types';
import { formatarPrecoSite } from '../templates/shared';

function FallbackIconeServico({
  modelo,
}: {
  modelo: 'barbearia' | 'restaurante' | 'clinica' | 'padrao';
}) {
  const cls = 'vw-site-icon-lg vw-site-accent-icon';
  if (modelo === 'barbearia') return <Scissors className={cls} aria-hidden="true" />;
  if (modelo === 'restaurante') return <UtensilsCrossed className={cls} aria-hidden="true" />;
  if (modelo === 'clinica') return <Stethoscope className={cls} aria-hidden="true" />;
  return <Sparkles className={cls} aria-hidden="true" />;
}

export function SiteServicosGrid({
  config,
  modelo,
  titulo,
  subtitulo,
  apenasDestaques = false,
  acaoHref = '#agendamento',
  acaoLabel,
  sectionId = 'servicos',
}: {
  config: SiteConfig;
  modelo: 'barbearia' | 'restaurante' | 'clinica' | 'padrao';
  titulo: string;
  subtitulo: string;
  apenasDestaques?: boolean;
  acaoHref?: string;
  acaoLabel?: string;
  sectionId?: string;
}) {
  if (config.secoes?.servicos === false) return null;

  const agendaAtiva = config.agenda?.ativa === true;
  let itens: SiteServicoItem[] = config.servicos;
  if (apenasDestaques) {
    const marcados = config.servicos.filter((s) => s.destaque && !s.esgotado);
    itens = marcados.length > 0 ? marcados.slice(0, 4) : config.servicos.filter((s) => !s.esgotado).slice(0, 4);
  }

  return (
    <section id={sectionId} className="vw-site-section">
      <div className="vw-site-container">
        <div className="vw-site-sec-head-split">
          <div>
            <h2 className="vw-site-sec-title">{titulo}</h2>
            <p className="vw-site-sec-sub">{subtitulo}</p>
          </div>
          {acaoLabel && (
            <a href={acaoHref} className="vw-site-btn vw-site-btn-secondary vw-site-btn-sm">
              <span>{acaoLabel}</span>
              <ArrowRight className="vw-site-icon" aria-hidden="true" />
            </a>
          )}
        </div>

        {itens.length === 0 ? (
          <div className="vw-site-card vw-site-empty-card">
            Nenhum item cadastrado no momento. Entre em contato para mais informações.
          </div>
        ) : (
          <div className={`vw-site-grid ${apenasDestaques ? 'vw-site-grid-4' : ''}`}>
            {itens.map((item, idx) => {
              const fotoSrc = resolverSrcImagemSite(item.foto);
              return (
                <article
                  key={`${item.id || 'srv'}-${idx}`}
                  className="vw-site-card vw-site-service-card vw-site-service-media-card"
                >
                  <div>
                    <div className="vw-site-srv-media">
                      {fotoSrc ? (
                        <img
                          src={fotoSrc}
                          alt={item.fotoAlt || item.nome}
                          width={400}
                          height={250}
                          loading="lazy"
                          decoding="async"
                          className="vw-site-srv-img"
                        />
                      ) : (
                        <div className="vw-site-srv-fallback" aria-hidden="true">
                          <FallbackIconeServico modelo={modelo} />
                        </div>
                      )}
                      {item.categoria && (
                        <span className="vw-site-srv-cat-tag">{item.categoria}</span>
                      )}
                    </div>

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
                      {agendaAtiva && modelo !== 'restaurante'
                        ? ` · ${clampDuracaoMin(item.duracao_min, 30)} min`
                        : ''}
                    </p>
                    <a
                      href={acaoHref}
                      aria-label={`${item.nome} — ir para ${acaoLabel || 'detalhes'}`}
                      className="vw-site-srv-action-circle"
                    >
                      <ArrowRight className="vw-site-icon" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
