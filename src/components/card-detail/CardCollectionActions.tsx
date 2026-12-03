import { useEffect } from 'react';
import { BsBookmark, BsBookmarkFill } from 'react-icons/bs';
import { FaHeart, FaRegHeart } from 'react-icons/fa';
import { CollectionFormat, type CollectionCard } from '../../types/collection';
import { useAuth } from '../../hooks/useAuth';
import { useUserCollection } from '../../hooks/useUserCollection';
import { useUserCardList } from '../../hooks/useUserCardList';
import styles from './CardDetail.module.css';

interface CardCollectionActionsProps {
  card: CollectionCard;
  format: CollectionFormat;
}

/** "En tu carpeta" stepper plus the favorite and wishlist toggles for one card. */
export default function CardCollectionActions({ card, format }: CardCollectionActionsProps) {
  const { user } = useAuth();
  const collection = useUserCollection(format);
  const favorites = useUserCardList('user_favorites_v2', format);
  const wishlist = useUserCardList('user_wishlist_v2', format);
  const { loadCollection } = collection;
  const { loadList: loadFavorites } = favorites;
  const { loadList: loadWishlist } = wishlist;

  useEffect(() => {
    if (!user) return;
    loadCollection();
    loadFavorites();
    loadWishlist();
  }, [user, loadCollection, loadFavorites, loadWishlist]);

  if (!user) return null;

  return (
    <CardCollectionBar
      name={card.name}
      copies={collection.cardCopies.get(card.id) ?? 0}
      isFavorite={favorites.cardIds.has(card.id)}
      isWished={wishlist.cardIds.has(card.id)}
      onAdd={() => collection.addCopy(card.id)}
      onRemove={() => collection.removeCopy(card.id)}
      onToggleFavorite={() => favorites.toggle(card.id)}
      onToggleWish={() => wishlist.toggle(card.id)}
    />
  );
}

interface CardCollectionBarProps {
  name: string;
  copies: number;
  isFavorite: boolean;
  isWished: boolean;
  onAdd: () => void;
  onRemove: () => void;
  onToggleFavorite: () => void;
  onToggleWish: () => void;
}

/** The controls themselves, for pages that already hold the user's collection. */
export function CardCollectionBar({ name, copies, isFavorite, isWished, onAdd, onRemove, onToggleFavorite, onToggleWish }: CardCollectionBarProps) {
  return (
    <section className={styles.actions} aria-label="Tu colección">
      <div className={styles.actionsText}>
        <span className={styles.actionsLabel}>En tu carpeta</span>
        <span className={styles.actionsCount}>
          {copies === 0 ? 'No la tienes' : `Tienes ${copies} ${copies === 1 ? 'copia' : 'copias'}`}
        </span>
      </div>
      <div className={styles.actionsButtons}>
        <button
          type="button"
          className={styles.iconButton}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? 'Quitar de favoritas' : 'Agregar a favoritas'}
          onClick={onToggleFavorite}
        >
          {isFavorite ? <FaHeart className={styles.heartOn} aria-hidden="true" /> : <FaRegHeart aria-hidden="true" />}
        </button>
        <button
          type="button"
          className={`${styles.iconButton} ${styles.hideOnPhone}`}
          aria-pressed={isWished}
          aria-label={isWished ? 'Quitar de deseadas' : 'Agregar a deseadas'}
          onClick={onToggleWish}
        >
          {isWished ? <BsBookmarkFill className={styles.wishOn} aria-hidden="true" /> : <BsBookmark aria-hidden="true" />}
        </button>
        <span className={styles.stepper}>
          <button
            type="button"
            className={styles.stepMinus}
            aria-label={`Quitar una copia de ${name}`}
            disabled={copies === 0}
            onClick={onRemove}
          >
            −
          </button>
          <span className={styles.stepValue} aria-live="polite">{copies}</span>
          <button
            type="button"
            className={styles.stepPlus}
            aria-label={`Agregar una copia de ${name}`}
            onClick={onAdd}
          >
            +
          </button>
        </span>
      </div>
    </section>
  );
}
