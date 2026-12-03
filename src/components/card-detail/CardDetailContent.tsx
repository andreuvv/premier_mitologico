import type { ReactNode } from 'react';
import type { CollectionCard } from '../../types/collection';
import { useCardBanStatus, type CardBanState } from '../../hooks/useCardBanStatus';
import styles from './CardDetail.module.css';

export type CardDetailFormat = 'pb' | 'fx';

interface CardDetailContentProps {
  card: CollectionCard;
  format?: CardDetailFormat;
  /** h1 on the card's own page, h2 inside the modal. */
  titleLevel?: 1 | 2;
  /** The user's collection controls (carpeta, favoritas, deseadas). */
  actions?: ReactNode;
}

const BAN_CLASS: Record<CardBanState, string> = {
  banned: styles.banBanned,
  limitedX1: styles.banX1,
  limitedX2: styles.banX2,
  legal: styles.banLegal,
  loading: styles.banPending,
  unavailable: styles.banPending,
};

function stripHtml(value: string | undefined): string {
  if (!value) return '';
  return value.replace(/<[^>]*>/g, '').trim();
}

function capitalize(value: string): string {
  const lower = value.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function cardKindLine(card: CollectionCard): string {
  const type = card.type ? capitalize(card.type).replace('Talisman', 'Talismán').replace('Totem', 'Tótem') : '';
  const races = card.type?.toUpperCase() === 'ALIADO' ? (card.race ?? []).filter(Boolean) : [];
  return [type, ...races].filter(Boolean).join(' · ');
}

export default function CardDetailContent({ card, format, titleLevel = 1, actions }: CardDetailContentProps) {
  const banRows = useCardBanStatus(card);
  const type = card.type?.toUpperCase();
  const isAliado = type === 'ALIADO';
  const isOro = type === 'ORO';
  const effect = stripHtml(card.effect);
  const flavor = stripHtml(card.flavor);
  const edition = card.product?.productName ?? card.edition?.name;
  const Title = titleLevel === 1 ? 'h1' : 'h2';

  const details: [string, string | undefined][] = [
    ['Código', card.collectorCode],
    ['Edición', edition],
    ['Artista', card.artist],
    ['Frecuencia', card.frequency ? capitalize(card.frequency) : undefined],
  ];

  return (
    <div className={styles.content}>
      <div className={styles.titleBlock}>
        <span className={styles.kicker}>{cardKindLine(card)}</span>
        <Title className={styles.title}>{card.name}</Title>
        <div className={styles.chips}>
          {format && (
            <span className={`${styles.chip} ${format === 'pb' ? styles.chipPb : styles.chipFx}`}>
              {format === 'pb' ? 'Primer Bloque' : 'Furia Extendido'}
            </span>
          )}
          {card.frequency && <span className={`${styles.chip} ${styles.chipAccent}`}>{capitalize(card.frequency)}</span>}
          {card.unique && <span className={styles.chip}>Única</span>}
          {(card.isRework || card.isReworked) && <span className={`${styles.chip} ${styles.chipPb}`}>{card.isRework ? 'Rework' : 'Tiene rework'}</span>}
        </div>
      </div>

      {!isOro && (
        <div className={styles.stats}>
          {isAliado && (
            <span className={styles.stat}>
              <span className={styles.force} role="img" aria-label={`Fuerza ${card.attack}`}>{card.attack}</span>
              Fuerza
            </span>
          )}
          <span className={styles.stat}>
            <span className={styles.cost} role="img" aria-label={`Coste ${card.cost}`}>{card.cost}</span>
            Coste
          </span>
        </div>
      )}

      {(effect || flavor) && (
        <section className={styles.ability} aria-label="Habilidad">
          {effect && <p className={styles.effect}>{effect}</p>}
          {flavor && <p className={styles.flavor}>{flavor}</p>}
        </section>
      )}

      {actions}

      <div className={styles.infoGrid}>
        {banRows.length > 0 && (
          <section className={styles.block} aria-labelledby={`ban-${card.id}`}>
            <h2 id={`ban-${card.id}`} className={styles.blockTitle}>En la Ban List</h2>
            <ul className={styles.banList}>
              {banRows.map((row) => (
                <li key={row.label} className={styles.banRow}>
                  <span>{row.label}</span>
                  <span className={`${styles.banStatus} ${BAN_CLASS[row.state]}`}>{row.text}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className={styles.block} aria-labelledby={`det-${card.id}`}>
          <h2 id={`det-${card.id}`} className={styles.blockTitle}>Detalles</h2>
          <dl className={styles.details}>
            {details.filter(([, value]) => value).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
