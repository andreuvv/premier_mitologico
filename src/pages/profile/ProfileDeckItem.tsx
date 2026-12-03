import { Link } from 'react-router-dom';
import { FaLock } from 'react-icons/fa';
import type { UserDeck } from '../../hooks/useUserDecks';
import { getSubformatLabel } from './profileUtils';
import styles from './ProfileDecks.module.css';

interface ProfileDeckItemProps {
  deck: UserDeck;
  onOpen: () => void;
}

/** A deck in the profile's deck list: a link to the viewer, or a locked row if private. */
export default function ProfileDeckItem({ deck, onOpen }: ProfileDeckItemProps) {
  const isPb = deck.format === 'pb';
  const body = (
    <>
      <span className={styles.name}>{deck.name}</span>
      <span className={styles.meta}>
        <span className={isPb ? styles.chipPb : styles.chipFx}>{isPb ? 'PB' : 'FX'}</span>
        {getSubformatLabel(deck.subformat)}{deck.race ? ` · ${deck.race}` : ''}
      </span>
      {!deck.is_public && (
        <span className={styles.private}><FaLock aria-hidden="true" /> Privado</span>
      )}
    </>
  );

  return (
    <li className={`${styles.item} ${isPb ? styles.itemPb : styles.itemFx}`}>
      {deck.is_public ? (
        <Link to={`/deck-builder/viewer?deckId=${deck.id}`} className={styles.link} onClick={onOpen}>
          {body}
        </Link>
      ) : (
        <div className={styles.link} title="Mazo privado">{body}</div>
      )}
    </li>
  );
}
