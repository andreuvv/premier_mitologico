import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight, FaChevronLeft, FaChevronRight, FaPen, FaTimes } from 'react-icons/fa';
import { CollectionCard } from '../types/collection';
import CardDetailContent, { type CardDetailFormat } from './card-detail/CardDetailContent';
import styles from './CardDetailModal.module.css';

interface CardDetailModalProps {
  card: CollectionCard | null;
  onClose: () => void;
  cards?: CollectionCard[];
  onNavigate?: (card: CollectionCard) => void;
  /** Catalog the card belongs to: shows its chip and the link to the card's page. */
  format?: CardDetailFormat;
  /** The user's collection controls for this card. */
  actions?: ReactNode;
  /** Admin only: open the card editor. */
  onEdit?: () => void;
}

export default function CardDetailModal({ card, onClose, cards, onNavigate, format, actions, onEdit }: CardDetailModalProps) {
  // Escape closes; the arrow keys move through the list the modal was opened from.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (!card || !cards || !onNavigate) return;
      const index = cards.findIndex((item) => item.id === card.id);
      if (index < 0) return;
      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault();
        onNavigate(cards[index - 1]);
      }
      if (e.key === 'ArrowRight' && index < cards.length - 1) {
        e.preventDefault();
        onNavigate(cards[index + 1]);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [card, cards, onClose, onNavigate]);

  // The page behind doesn't scroll while the modal is open.
  useEffect(() => {
    document.body.style.overflow = card ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [card]);

  if (!card) return null;

  const currentIndex = cards?.findIndex((item) => item.id === card.id) ?? -1;
  const prev = cards && onNavigate && currentIndex > 0 ? cards[currentIndex - 1] : null;
  const next = cards && onNavigate && currentIndex >= 0 && currentIndex < cards.length - 1 ? cards[currentIndex + 1] : null;

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label={`Detalle de ${card.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Cerrar">
          <FaTimes aria-hidden="true" />
        </button>

        <div className={styles.body}>
          <div className={styles.media}>
            {card.imageUrl ? (
              <img src={card.imageUrl} alt={card.name} className={styles.image} />
            ) : (
              <div className={`${styles.image} ${styles.placeholder}`}>{card.name}</div>
            )}
            {format && (
              <Link to={`/coleccion/carta/${format}/${card.id}/${card.slug}`} className={styles.pageLink} onClick={onClose}>
                Abrir página de la carta <FaArrowRight aria-hidden="true" />
              </Link>
            )}
            {onEdit && (
              <button type="button" className={styles.editBtn} onClick={onEdit}>
                <FaPen aria-hidden="true" /> Editar carta
              </button>
            )}
          </div>
          <CardDetailContent card={card} format={format} titleLevel={2} actions={actions} />
        </div>

        {(prev || next) && (
          <div className={styles.nav}>
            <button
              type="button"
              className={styles.navBtn}
              disabled={!prev}
              onClick={() => prev && onNavigate?.(prev)}
              aria-label={prev ? `Carta anterior: ${prev.name}` : 'Carta anterior'}
            >
              <FaChevronLeft aria-hidden="true" /> Anterior
            </button>
            <button
              type="button"
              className={styles.navBtn}
              disabled={!next}
              onClick={() => next && onNavigate?.(next)}
              aria-label={next ? `Carta siguiente: ${next.name}` : 'Carta siguiente'}
            >
              Siguiente <FaChevronRight aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
