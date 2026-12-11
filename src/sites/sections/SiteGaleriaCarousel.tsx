import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { resolverSrcImagemSite } from '../../lib/midia';
import type { SiteConfig } from '../types';

export function SiteGaleriaCarousel({
  config,
  titulo = 'Galeria de Resultados',
  subtitulo = 'Confira alguns trabalhos e detalhes do nosso espaço.',
}: {
  config: SiteConfig;
  titulo?: string;
  subtitulo?: string;
}) {
  const [indiceAtivo, setIndiceAtivo] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);

  if (config.secoes?.galeria === false) return null;

  const itens = (config.galeria ?? [])
    .map((g) => ({ ...g, src: resolverSrcImagemSite(g.url) }))
    .filter((g): g is typeof g & { src: string } => Boolean(g.src))
    .slice(0, 12);

  if (itens.length === 0) return null;

  const irPara = (novoIndice: number) => {
    const limitado = Math.max(0, Math.min(itens.length - 1, novoIndice));
    setIndiceAtivo(limitado);
    const el = trackRef.current;
    if (el && el.children[limitado]) {
      const child = el.children[limitado] as HTMLElement;
      el.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
    }
  };

  return (
    <section id="galeria" className="vw-site-section">
      <div className="vw-site-container">
        <div className="vw-site-sec-head-split">
          <div>
            <h2 className="vw-site-sec-title">{titulo}</h2>
            <p className="vw-site-sec-sub">{subtitulo}</p>
          </div>
          {itens.length > 1 && (
            <div className="vw-site-galeria-controls">
              <button
                type="button"
                onClick={() => irPara(indiceAtivo - 1)}
                disabled={indiceAtivo === 0}
                aria-label="Foto anterior"
                className="vw-site-icon-btn"
              >
                <ChevronLeft className="vw-site-icon" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => irPara(indiceAtivo + 1)}
                disabled={indiceAtivo >= itens.length - 1}
                aria-label="Próxima foto"
                className="vw-site-icon-btn"
              >
                <ChevronRight className="vw-site-icon" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div ref={trackRef} className="vw-site-galeria-track">
          {itens.map((item, idx) => (
            <figure key={`${item.id}-${idx}`} className="vw-site-card vw-site-galeria-slide">
              <img
                src={item.src}
                alt={item.alt}
                width={480}
                height={320}
                loading="lazy"
                decoding="async"
                className="vw-site-galeria-img"
              />
              <figcaption className="vw-site-galeria-cap">{item.alt}</figcaption>
            </figure>
          ))}
        </div>

        {itens.length > 1 && (
          <div className="vw-site-galeria-dots" role="tablist" aria-label="Selecionar foto da galeria">
            {itens.map((item, idx) => (
              <button
                key={`dot-${item.id}-${idx}`}
                type="button"
                role="tab"
                aria-selected={indiceAtivo === idx}
                aria-label={`Ver foto ${idx + 1}: ${item.alt}`}
                onClick={() => irPara(idx)}
                className={`vw-site-galeria-dot ${indiceAtivo === idx ? 'vw-site-galeria-dot-active' : ''}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
