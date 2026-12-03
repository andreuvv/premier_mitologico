import { CollectionCard } from '../../types/collection';
import { cardKindLabel } from '../../utils/cardLabels';
import { DeckTarget } from './deckEditorUtils';
import styles from './DeckEditor.module.css';

interface BrowserCardItemProps {
  card: CollectionCard;
  target: DeckTarget;
  mainCount: number;
  sideCount: number;
  groupCount: number;
  hardMax: number;
  canAddMore: boolean;
  isInCollection: boolean;
  onSelect: (card: CollectionCard) => void;
  onAdd: (card: CollectionCard) => void;
  onRemove: (cardId: number) => void;
}

export default function BrowserCardItem({
  card, target, mainCount, sideCount, groupCount, hardMax, canAddMore, isInCollection,
  onSelect, onAdd, onRemove,
}: BrowserCardItemProps) {
  const targetCount = target === 'side' ? sideCount : mainCount;
  const isBanned = hardMax === 0;
  const isUnique = card.unique === true;
  const maxLabel = hardMax === Infinity ? '∞' : String(hardMax);
  const isAlly = (card.type ?? '').toUpperCase() === 'ALIADO';
  const where = target === 'side' ? 'al sidedeck' : 'al mazo';
  const from = target === 'side' ? 'del sidedeck' : 'del mazo';
  const inDeck = mainCount > 0 || sideCount > 0;

  return (
    <li className={`${styles.browserCard} ${inDeck ? styles.browserCardIn : ''} ${isBanned ? styles.browserCardBanned : ''}`}>
      <button type="button" className={styles.browserImage} onClick={() => onSelect(card)} aria-label={`Ver detalle de ${card.name}`}>
        {card.imageUrl ? (
          <img src={card.imageUrl} alt="" loading="lazy" />
        ) : (
          <span className={styles.browserPlaceholder}>{card.name}</span>
        )}
        <span className={styles.browserBadges}>
          {mainCount > 0 && <span className={styles.countBadge} title={`${mainCount} en el mazo`}>×{mainCount}</span>}
          {sideCount > 0 && <span className={styles.sideBadge} title={`${sideCount} en el sidedeck`}>S{sideCount}</span>}
        </span>
        <span className={styles.browserTags}>
          {isBanned && <span className={styles.tagBanned}>Prohibida</span>}
          {isUnique && <span className={styles.tagUnique}>Única</span>}
          {isInCollection && <span className={styles.tagOwned}>En tu carpeta</span>}
        </span>
      </button>
      <div className={styles.browserInfo}>
        <div className={styles.browserTitleRow}>
          <span className={styles.browserName}>{card.name}</span>
          <span className={styles.browserStats}>
            {isAlly && card.attack != null && (
              <span className={styles.force} role="img" aria-label={`Fuerza ${card.attack}`}>{card.attack}</span>
            )}
            {card.cost != null && (
              <span className={styles.cost} role="img" aria-label={`Coste ${card.cost}`}>{card.cost}</span>
            )}
          </span>
        </div>
        <span className={styles.browserKind}>{cardKindLabel(card.type, card.race)}</span>
      </div>
      <div className={styles.stepper}>
        <button
          type="button"
          className={styles.stepMinus}
          onClick={() => onRemove(card.id)}
          disabled={targetCount === 0}
          aria-label={`Quitar una ${card.name} ${from}`}
        >
          −
        </button>
        <span className={styles.stepValue} title="Copias en mazo y sidedeck / máximo">
          <b>{groupCount}</b> / {maxLabel}
        </span>
        <button
          type="button"
          className={styles.stepPlus}
          onClick={() => onAdd(card)}
          disabled={!canAddMore}
          aria-label={`Agregar una ${card.name} ${where}`}
        >
          +
        </button>
      </div>
    </li>
  );
}
