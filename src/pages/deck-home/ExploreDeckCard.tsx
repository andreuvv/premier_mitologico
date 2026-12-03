import type { PublicDeck } from '../../hooks/useUserDecks';
import { DeckCardBody } from './DeckCardParts';
import { deckDateLine, editionLabelForDeck } from './deckHomeUtils';
import styles from './DeckHome.module.css';

/** A public deck in "Explorar": author and a button to open it. */
export default function ExploreDeckCard({ deck, onView }: { deck: PublicDeck; onView: () => void }) {
  const edition = editionLabelForDeck(deck);
  const byline = (
    <>
      <span className={styles.author}>@{deck.authorName}</span>
      {edition && <> · {edition}</>}
      {' · '}
      {deckDateLine(deck.created_at, deck.updated_at)}
    </>
  );
  return (
    <li className={styles.card}>
      {deck.is_public ? (
        <button type="button" className={styles.cardOpen} onClick={onView} aria-label={`Ver mazo ${deck.name}`}>
          <DeckCardBody deck={deck} byline={byline} />
        </button>
      ) : (
        <div className={styles.cardOpen}>
          <DeckCardBody deck={deck} byline={byline} showPrivate />
        </div>
      )}
      <div className={styles.cardActions}>
        {deck.is_public ? (
          <button type="button" className={styles.editButton} onClick={onView}>
            Ver mazo
          </button>
        ) : (
          <span className={styles.privateNote}>Mazo privado</span>
        )}
      </div>
    </li>
  );
}
