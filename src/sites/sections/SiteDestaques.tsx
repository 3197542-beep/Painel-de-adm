import {
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Gem,
  Headphones,
  Heart,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import type { SiteConfig, SiteDestaqueCard } from '../types';

function IconeDestaque({ icone }: { icone?: SiteDestaqueCard['icone'] }) {
  const cls = 'vw-site-icon vw-site-accent-icon';
  switch (icone) {
    case 'crown':
      return <Crown className={cls} aria-hidden="true" />;
    case 'gem':
      return <Gem className={cls} aria-hidden="true" />;
    case 'zap':
      return <Zap className={cls} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'truck':
      return <Truck className={cls} aria-hidden="true" />;
    case 'star':
      return <Star className={cls} aria-hidden="true" />;
    case 'headphones':
      return <Headphones className={cls} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'heart':
      return <Heart className={cls} aria-hidden="true" />;
    case 'award':
      return <Award className={cls} aria-hidden="true" />;
    case 'clock':
      return <Clock className={cls} aria-hidden="true" />;
    default:
      return <CheckCircle2 className={cls} aria-hidden="true" />;
  }
}

export function SiteDestaques({ config }: { config: SiteConfig }) {
  if (config.secoes?.destaques === false) return null;
  const cards = (config.destaques ?? []).filter((c) => c.ativo !== false);
  if (cards.length === 0) return null;

  return (
    <section aria-label="Diferenciais" className="vw-site-section vw-site-section-tight">
      <div className="vw-site-container">
        <div className="vw-site-destaques-grid">
          {cards.map((card, idx) => (
            <article key={`${card.id || 'dest'}-${idx}`} className="vw-site-card vw-site-destaque-card">
              <span className="vw-site-destaque-ico">
                <IconeDestaque icone={card.icone} />
              </span>
              <div>
                <h3 className="vw-site-destaque-title">{card.titulo}</h3>
                {card.subtitulo && <p className="vw-site-destaque-sub">{card.subtitulo}</p>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
