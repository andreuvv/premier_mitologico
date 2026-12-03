import { useEffect, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import type { CollectionCard, CollectionFormat } from '../../types/collection';
import { getHiddenCards, setCardHidden } from '../../services/collectionService';
import styles from './CardEditor.module.css';

interface HiddenCardsDialogProps {
  format: CollectionFormat;
  formatName: string;
  onClose: () => void;
  onChanged: (card: CollectionCard) => void;
}

/** Admin: the cards hidden from the catalog, with a way to show them again. */
export default function HiddenCardsDialog({ format, formatName, onClose, onChanged }: HiddenCardsDialogProps) {
  const [cards, setCards] = useState(() => getHiddenCards(format));
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const show = async (card: CollectionCard) => {
    setBusyId(card.id);
    setError(null);
    try {
      await setCardHidden(format, card, false);
      setCards(getHiddenCards(format));
      onChanged(card);
    } catch (err) {
      console.error('Could not show card:', err);
      setError(`No se pudo volver a mostrar «${card.name}».`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={`${styles.dialog} ${styles.dialogNarrow}`} role="dialog" aria-modal="true" aria-labelledby="hidden-cards-title" onClick={(event) => event.stopPropagation()}>
        <div className={styles.head}>
          <div>
            <h2 id="hidden-cards-title" className={styles.title}>Cartas ocultas</h2>
            <p className={styles.subtitle}>{formatName} · no aparecen en Cartas, mazos ni Reworks.</p>
          </div>
          <button type="button" className={styles.close} aria-label="Cerrar" onClick={onClose}>
            <FaTimes aria-hidden="true" />
          </button>
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {cards.length === 0 ? (
          <p className={styles.note}>No hay cartas ocultas en {formatName}.</p>
        ) : (
          <ul className={styles.hiddenList}>
            {cards.map((card) => (
              <li key={card.id} className={styles.hiddenRow}>
                {card.imageUrl ? <img src={card.imageUrl} alt="" className={styles.hiddenThumb} /> : <span className={styles.hiddenThumb} aria-hidden="true" />}
                <span className={styles.hiddenText}>
                  <b>{card.name}</b>
                  <span>{card.collectorCode || 'Sin código'} · {card.edition?.name || 'Sin edición'}</span>
                </span>
                <button type="button" className={styles.button} onClick={() => show(card)} disabled={busyId === card.id}>
                  {busyId === card.id ? 'Mostrando…' : 'Volver a mostrar'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
