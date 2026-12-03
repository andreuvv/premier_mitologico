import { useState, useMemo, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { FaHeart, FaRegHeart } from 'react-icons/fa';
import CardActionsMenu from './CardActionsMenu';
import { cardKindLabel } from '../utils/cardLabels';
import { sortSimpleCards } from '../utils/cardSorting';
import styles from './CardGrid.module.css';

export interface SimpleCard {
  id: number;
  slug: string;
  name: string;
  imageUrl: string;
  collectorCode: string;
  type: string;
  cost: number;
  attack: number;
  effect?: string;
  flavor?: string;
  artist: string;
  productName?: string;
  categorySortOrder?: number;
  race?: string[];
  frequency?: string;
}

const FREQUENCY_LABELS: Record<string, string> = {
  VASALLO: 'Vasallo',
  CORTESANO: 'Cortesano',
  REAL: 'Real',
  ULTRA_REAL: 'Ultra Real',
  MEGA_REAL: 'Mega Real',
  LEGENDARIA: 'Legendaria',
  SECRETA: 'Secreta',
  ORO: 'Oro',
  PROMOCIONAL: 'Promocional',
  REWORK: 'Rework',
};

const frequencyLabel = (frequency?: string) =>
  frequency ? FREQUENCY_LABELS[frequency.toUpperCase()] ?? frequency : '';

interface CardGridProps {
  cards: SimpleCard[];
  format: string;
  cardsPerPage?: number;
  ownedCardIds?: Set<number>;
  cardCopies?: Map<number, number>;
  favoriteCardIds?: Set<number>;
  wishlistCardIds?: Set<number>;
  onViewCard?: (cardId: number) => void;
  /** Admin only: open the card editor. */
  onEditCard?: (cardId: number) => void;
  onAddCopy?: (cardId: number) => void;
  onRemoveCopy?: (cardId: number) => void;
  onSetCopies?: (cardId: number, count: number) => void;
  onToggleFavorite?: (cardId: number) => void;
  onToggleWishlist?: (cardId: number) => void;
  showUnownedMuted?: boolean;
  showCopyCount?: boolean;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  sortByCategoryOrder?: boolean;
  /** Orden de la grilla: número de colección (por defecto), nombre o coste. */
  sortBy?: CardSort;
}

export type CardSort = 'collection' | 'name' | 'cost';

/** Page numbers around the current one: 1 2 3 … 14 */
function pageList(page: number, total: number): Array<number | 'gap'> {
  const pages = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3].forEach((p) => pages.add(p));
  if (page >= total - 2) [total - 1, total - 2].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((p, index) => {
    if (index > 0 && p - sorted[index - 1] > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

interface CopyStepperProps {
  count: number;
  onAdd: () => void;
  onRemove: () => void;
  onSet: (count: number) => void;
}

function CopyStepper({ count, onAdd, onRemove, onSet }: CopyStepperProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(count));

  const commit = () => {
    const n = parseInt(draft, 10);
    if (Number.isFinite(n) && n >= 0 && n !== count) {
      onSet(n);
    }
    setEditing(false);
  };

  return (
    <div className={styles.stepper}>
      <button
        type="button"
        className={`${styles.stepperBtn} ${styles.stepperBtnRemove}`}
        onClick={onRemove}
        disabled={count <= 0}
        aria-label="Quitar una copia"
      >
        −
      </button>
      {editing ? (
        <input
          type="number"
          min={0}
          className={styles.stepperInput}
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <button
          type="button"
          className={count > 0 ? styles.stepperLabel : `${styles.stepperLabel} ${styles.stepperLabelEmpty}`}
          onClick={() => {
            setDraft(String(count));
            setEditing(true);
          }}
          aria-label="Editar cantidad en Carpeta"
        >
          {count > 0 ? `${count} en tu carpeta` : 'No la tienes'}
        </button>
      )}
      <button
        type="button"
        className={`${styles.stepperBtn} ${styles.stepperBtnAdd}`}
        onClick={onAdd}
        aria-label="Agregar una copia"
      >
        +
      </button>
    </div>
  );
}

const PAGE_SIZE_OPTIONS = [100, 200, 300, 400, 500] as const;
type PageSizeOption = typeof PAGE_SIZE_OPTIONS[number];

function readSavedPerPage(defaultSize: number): PageSizeOption {
  const raw = localStorage.getItem('myl_cardsPerPage');
  const n = raw ? parseInt(raw, 10) : NaN;
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(n) ? (n as PageSizeOption) : (defaultSize as PageSizeOption);
}

export default function CardGrid({
  cards,
  format,
  cardsPerPage = 100,
  ownedCardIds,
  cardCopies,
  favoriteCardIds,
  wishlistCardIds,
  onViewCard,
  onEditCard,
  onAddCopy,
  onRemoveCopy,
  onSetCopies,
  onToggleFavorite,
  onToggleWishlist,
  showUnownedMuted = false,
  showCopyCount = false,
  currentPage = 1,
  onPageChange,
  sortByCategoryOrder = false,
  sortBy = 'collection',
}: CardGridProps) {
  const [perPage, setPerPage] = useState<PageSizeOption>(() => readSavedPerPage(cardsPerPage));
  const sortedCards = useMemo(() => {
    const byCollection = sortSimpleCards(cards, sortByCategoryOrder);
    if (sortBy === 'name') return [...byCollection].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (sortBy === 'cost') return [...byCollection].sort((a, b) => (a.cost ?? 99) - (b.cost ?? 99));
    return byCollection;
  }, [cards, sortByCategoryOrder, sortBy]);

  const paginatedCards = useMemo(() => {
    const startIndex = (currentPage - 1) * perPage;
    return sortedCards.slice(startIndex, startIndex + perPage);
  }, [currentPage, sortedCards, perPage]);

  const handlePerPageChange = (newPerPage: PageSizeOption) => {
    localStorage.setItem('myl_cardsPerPage', newPerPage.toString());
    setPerPage(newPerPage);
    onPageChange?.(1);
  };

  const goToPage = (page: number) => {
    onPageChange?.(page);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const totalPages = Math.ceil(sortedCards.length / perPage);

  return (
    <div className={styles.container}>
      <div className={styles.grid}>
        {paginatedCards.map((card) => {
          const copyCount = cardCopies?.get(card.id) ?? ((ownedCardIds?.has(card.id) ?? false) ? 1 : 0);
          const isOwned = copyCount > 0;
          const detailPath = `/coleccion/carta/${format}/${card.id}/${card.slug}`;
          const isMutedUnowned = showUnownedMuted && !isOwned;
          const showStepper = showCopyCount && Boolean(onSetCopies && onAddCopy && onRemoveCopy);
          const isFavorite = favoriteCardIds?.has(card.id) ?? false;
          const isAlly = (card.type ?? '').toUpperCase() === 'ALIADO';

          const handleViewCard = (e: MouseEvent<HTMLAnchorElement>) => {
            if (!onViewCard) return;
            e.preventDefault();
            onViewCard(card.id);
          };

          return (
            <div key={card.id} className={`${styles.cardItem} ${isOwned ? styles.cardOwned : ''} ${isMutedUnowned ? styles.cardUnownedMuted : ''}`}>
              <Link to={detailPath} className={styles.cardImageLink} onClick={handleViewCard}>
                {card.imageUrl ? (
                  <img
                    src={card.imageUrl}
                    alt={card.name}
                    className={styles.cardImage}
                  />
                ) : (
                  <div className={styles.placeholder}>Sin imagen</div>
                )}
                {isMutedUnowned && <div className={styles.unownedOverlay} aria-hidden="true" />}
              </Link>

              <div className={styles.cardOverlayActions}>
                {onToggleFavorite && (
                  <button
                    type="button"
                    className={`${styles.roundButton} ${isFavorite ? styles.roundButtonActive : ''}`}
                    aria-pressed={isFavorite}
                    aria-label={isFavorite ? `Quitar de favoritos: ${card.name}` : `Agregar a favoritos: ${card.name}`}
                    onClick={() => onToggleFavorite(card.id)}
                  >
                    {isFavorite ? <FaHeart aria-hidden="true" /> : <FaRegHeart aria-hidden="true" />}
                  </button>
                )}
                <CardActionsMenu
                  isOwned={isOwned}
                  isFavorite={isFavorite}
                  isWishlisted={wishlistCardIds?.has(card.id) ?? false}
                  onViewCard={onViewCard ? () => onViewCard(card.id) : undefined}
                  onToggleFavorite={onToggleFavorite ? () => onToggleFavorite(card.id) : undefined}
                  onToggleWishlist={onToggleWishlist ? () => onToggleWishlist(card.id) : undefined}
                  onAddToFolder={onAddCopy ? () => onAddCopy(card.id) : undefined}
                  onRemoveFromFolder={onSetCopies ? () => onSetCopies(card.id, 0) : undefined}
                  onEditCard={onEditCard ? () => onEditCard(card.id) : undefined}
                />
              </div>

              <div className={`${styles.cardInfo} ${isOwned ? styles.cardInfoOwned : ''}`}>
                <Link to={detailPath} className={styles.cardTitleLink} onClick={handleViewCard}>
                  <span className={styles.cardTitleRow}>
                    <span className={styles.cardNameBlock}>
                      <h4>{card.name}</h4>
                      {card.collectorCode && <span className={styles.cardCode}>{card.collectorCode}</span>}
                    </span>
                    <span className={styles.cardStats}>
                      {isAlly && (
                        <span className={styles.force} role="img" title="Fuerza" aria-label={`Fuerza ${card.attack}`}>{card.attack}</span>
                      )}
                      <span className={styles.cost} role="img" title="Coste" aria-label={`Coste ${card.cost}`}>{card.cost}</span>
                    </span>
                  </span>
                  <span className={styles.cardMetaRow}>
                    <span className={styles.cardKind}>{cardKindLabel(card.type, card.race)}</span>
                    {card.frequency && <span className={styles.frequency}>{frequencyLabel(card.frequency)}</span>}
                  </span>
                </Link>
                {showStepper && onAddCopy && onRemoveCopy && onSetCopies && (
                  <CopyStepper
                    count={copyCount}
                    onAdd={() => onAddCopy(card.id)}
                    onRemove={() => onRemoveCopy(card.id)}
                    onSet={(n) => onSetCopies(card.id, n)}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <nav className={styles.pagination} aria-label="Páginas">
        {totalPages > 1 && (
          <>
            <button
              type="button"
              onClick={() => goToPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className={styles.pageStep}
            >
              Anterior
            </button>
            <span className={styles.pageNumbers}>
              {pageList(currentPage, totalPages).map((item, index) => (
                item === 'gap'
                  ? <span key={`gap-${index}`} className={styles.pageGap} aria-hidden="true">…</span>
                  : (
                    <button
                      key={item}
                      type="button"
                      aria-current={item === currentPage ? 'page' : undefined}
                      className={item === currentPage ? `${styles.pageButton} ${styles.pageButtonOn}` : styles.pageButton}
                      onClick={() => goToPage(item)}
                    >
                      {item}
                    </button>
                  )
              ))}
            </span>
            <span className={styles.pageCompact}>{currentPage} de {totalPages}</span>
            <button
              type="button"
              onClick={() => goToPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className={styles.pageStep}
            >
              Siguiente
            </button>
          </>
        )}
        <label className={styles.perPage}>
          <select
            value={perPage}
            onChange={(e) => handlePerPageChange(Number(e.target.value) as PageSizeOption)}
          >
            {PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          por página
        </label>
      </nav>
    </div>
  );
}
