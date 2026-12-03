import type { CollectionCard } from '../../types/collection';
import { COST_CHART_TYPES, DECK_SIZE, TYPE_DISPLAY, type CostBucket, type DeckEntry, type DeckGroups } from './deckViewerUtils';
import styles from './DeckViewer.module.css';
import { groupTotal, typeClass } from './viewerHelpers';

const TILE_LABEL: Record<string, string> = {
  Aliado: 'Aliado',
  Talisman: 'Talism.',
  Totem: 'Tótem',
  Oro: 'Oro',
  Arma: 'Arma',
};

export function GroupHeading({ type, total }: { type: string; total: number }) {
  return (
    <h2 className={styles.groupHeading}>
      <span className={`${styles.swatch} ${typeClass(type)}`} aria-hidden="true" />
      {TYPE_DISPLAY[type] ?? type}
      <span className={styles.groupTotal}>{total}</span>
    </h2>
  );
}

/** A card image with its copies as a small stack and a ×N badge. */
export function CardTile({ entry, onSelect }: { entry: DeckEntry; onSelect: (card: CollectionCard) => void }) {
  const { card, count } = entry;
  const layers = Math.min(count, 3) - 1;
  return (
    <li className={styles.tile}>
      <button type="button" className={styles.tileButton} onClick={() => onSelect(card)} aria-label={`Ver ${card.name} (${count} ${count === 1 ? 'copia' : 'copias'})`}>
        <span className={styles.tileStack} data-layers={layers}>
          {card.imageUrl ? (
            <img src={card.imageUrl} alt="" className={styles.tileImage} loading="lazy" />
          ) : (
            <span className={`${styles.tileImage} ${styles.tilePlaceholder}`}>{card.name}</span>
          )}
        </span>
        <span className={styles.tileBadge}>×{count}</span>
      </button>
    </li>
  );
}

/** One card as a list row: cost, name, strength and copies. */
export function CardRow({ type, entry, onSelect }: { type: string; entry: DeckEntry; onSelect: (card: CollectionCard) => void }) {
  const { card, count } = entry;
  const isAliado = card.type?.toUpperCase() === 'ALIADO';
  return (
    <li>
      <button type="button" className={`${styles.row} ${typeClass(type)}`} onClick={() => onSelect(card)}>
        {card.cost != null && type !== 'Oro' ? <span className={styles.cost} aria-label={`Coste ${card.cost}`}>{card.cost}</span> : <span className={styles.costEmpty} aria-hidden="true" />}
        <span className={styles.rowName}>{card.name}</span>
        {isAliado && <span className={styles.force} aria-label={`Fuerza ${card.attack}`}>{card.attack}</span>}
        <b className={styles.rowCount}>×{count}</b>
      </button>
    </li>
  );
}

export function TypeTiles({ groups }: { groups: DeckGroups }) {
  return (
    <div className={styles.typeTiles}>
      {['Aliado', 'Talisman', 'Totem', 'Oro', 'Arma'].map((type) => {
        const n = groups[type] ? groupTotal(groups[type]) : 0;
        return (
          <div key={type} className={`${styles.typeTile} ${typeClass(type)} ${n === 0 ? styles.typeTileEmpty : ''}`}>
            <b>{n}</b>
            <span>{TILE_LABEL[type]}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Copies per cost 0–5+, stacked by card type. */
export function CostCurve({ buckets }: { buckets: CostBucket[] }) {
  const columns = [0, 1, 2, 3, 4, 5].map((cost) => {
    const inColumn = buckets.filter((bucket) => (cost === 5 ? bucket.cost >= 5 : bucket.cost === cost));
    const byType = Object.fromEntries(COST_CHART_TYPES.map((type) => [type, inColumn.reduce((sum, bucket) => sum + bucket.byType[type], 0)]));
    const total = inColumn.reduce((sum, bucket) => sum + bucket.count, 0);
    return { cost, total, byType };
  });
  const max = Math.max(1, ...columns.map((column) => column.total));
  const label = columns.map((column) => `${column.total} de coste ${column.cost}${column.cost === 5 ? ' o más' : ''}`).join(', ');
  return (
    <div className={styles.curve} role="img" aria-label={`Curva de coste: ${label}`}>
      {columns.map((column) => (
        <div key={column.cost} className={styles.curveColumn}>
          <span className={`${styles.curveValue} ${column.total === 0 ? styles.curveZero : ''}`}>{column.total}</span>
          <div className={styles.curveTrack}>
            {COST_CHART_TYPES.filter((type) => column.byType[type] > 0).map((type) => (
              <div
                key={type}
                className={`${styles.curveSegment} ${typeClass(type)}`}
                style={{ height: `${(column.byType[type] / max) * 100}%` }}
                title={`${TYPE_DISPLAY[type] ?? type}: ${column.byType[type]}`}
              />
            ))}
          </div>
          <span className={styles.curveCost}>{column.cost}{column.cost === 5 ? '+' : ''}</span>
        </div>
      ))}
    </div>
  );
}

export function Validation({ total, errors, warnings }: { total: number; errors: string[]; warnings: string[] }) {
  if (errors.length === 0 && warnings.length === 0 && total === DECK_SIZE) return null;
  return (
    <ul className={styles.validation}>
      {total !== DECK_SIZE && (
        <li className={styles.validationError}>
          {total < DECK_SIZE ? `Faltan ${DECK_SIZE - total} cartas para completar el mazo` : `Sobran ${total - DECK_SIZE} cartas`}
        </li>
      )}
      {errors.map((error) => <li key={error} className={styles.validationError}>{error}</li>)}
      {warnings.map((warning) => <li key={warning} className={styles.validationWarning}>{warning}</li>)}
    </ul>
  );
}
