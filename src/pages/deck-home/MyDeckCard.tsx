import type { UserDeck } from '../../hooks/useUserDecks';
import { DeckCardBody } from './DeckCardParts';
import DeckMenu from './DeckMenu';
import styles from './DeckHome.module.css';

interface MyDeckCardProps {
  deck: UserDeck;
  deleting: boolean;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** A deck of the signed-in user: the card opens it, "Editar" opens the editor, ⋮ has the rest. */
export default function MyDeckCard({ deck, deleting, onView, onEdit, onDelete }: MyDeckCardProps) {
  return (
    <li className={styles.card}>
      <button type="button" className={styles.cardOpen} onClick={onView} aria-label={`Ver mazo ${deck.name}`}>
        <DeckCardBody deck={deck} showPrivate />
      </button>
      <div className={styles.cardActions}>
        <button type="button" className={styles.editButton} onClick={onEdit}>
          Editar
        </button>
        <DeckMenu
          label={`Más opciones: ${deck.name}`}
          items={[
            { label: 'Ver mazo', onSelect: onView },
            { label: deleting ? 'Eliminando…' : 'Eliminar mazo', onSelect: onDelete, danger: true, disabled: deleting },
          ]}
        />
      </div>
    </li>
  );
}
