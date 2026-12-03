import type { ReactNode } from 'react';
import { FaLock } from 'react-icons/fa';
import type { UserDeck } from '../../hooks/useUserDecks';
import { SIDEDECK_SIZE } from '../../config/deckFormats';
import { getSubformatLabel } from '../../utils/deckSubformatLabel';
import { getCoverImageStyle } from '../deck-editor/deckEditorUtils';
import { deckDateLine } from './deckHomeUtils';
import styles from './DeckHome.module.css';

const total = (cards: Record<number, number> | undefined) =>
  Object.values(cards ?? {}).reduce((sum, count) => sum + count, 0);

/** Cover with the format chip (and a lock when private), the name and a summary line. */
export function DeckCardBody({ deck, byline, showPrivate }: { deck: UserDeck; byline?: ReactNode; showPrivate?: boolean }) {
  const main = total(deck.cards);
  const side = total(deck.sideDeck);
  const sideMax = SIDEDECK_SIZE[deck.format] ?? 15;
  const isFx = deck.format === 'fx';
  return (
    <>
      <div className={`${styles.cover} ${isFx ? styles.coverFx : styles.coverPb}`}>
        {deck.headerImageUrl && (
          <div
            className={styles.coverImg}
            style={{
              backgroundImage: `url(${deck.headerImageUrl})`,
              ...getCoverImageStyle(deck.headerZoom, deck.headerPosX, deck.headerPosY),
            }}
            aria-hidden="true"
          />
        )}
        <span className={`${styles.formatChip} ${isFx ? styles.formatChipFx : styles.formatChipPb}`}>
          {isFx ? 'FX' : 'PB'} · {getSubformatLabel(deck.subformat)}
        </span>
        <span className={styles.coverRight}>
          {deck.is_draft && <span className={styles.stateChip}>Borrador</span>}
          {showPrivate && !deck.is_public && (
            <span className={styles.stateChip}><FaLock aria-hidden="true" /> Privado</span>
          )}
        </span>
      </div>
      <div className={styles.cardText}>
        <h3 className={styles.deckName}>{deck.name}</h3>
        <span className={styles.deckLine}>
          {deck.race && <>{deck.race} · </>}
          <span className={main === 50 ? styles.countFull : styles.countPartial}>{main}/50</span>
          {' · '}side {side}/{sideMax}
        </span>
        <span className={styles.deckDate}>{byline ?? deckDateLine(deck.created_at, deck.updated_at)}</span>
      </div>
    </>
  );
}
