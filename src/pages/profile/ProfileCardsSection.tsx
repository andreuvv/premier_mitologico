import { useState, type ReactNode } from 'react';
import { CollectionFormat } from '../../types/collection';
import CardGrid, { type CardSort } from '../../components/CardGrid';
import CollectionFilters from '../../components/CollectionFilters';
import { CARD_SECTIONS, getFormatLabel, getSectionLabel } from './profileUtils';
import type { ProfileCards } from './useProfileCards';
import styles from '../ProfilePage.module.css';

interface ProfileCardsSectionProps {
  cards: ProfileCards;
  searchParams: URLSearchParams;
  isOwner: boolean;
  onViewCard: (cardId: number) => void;
  /** Celular: la lista de mazos aparece como una pestaña más. */
  deckCount: number;
  decksPanel: ReactNode;
  sortBy: CardSort;
  onSortChange: (sort: CardSort) => void;
}

/** Collection / favorites / wishlist tabs, format tabs, filters and the card grid. */
export default function ProfileCardsSection({ cards, searchParams, isOwner, onViewCard, deckCount, decksPanel, sortBy, onSortChange }: ProfileCardsSectionProps) {
  const [showDecks, setShowDecks] = useState(false);
  const {
    selectedFormat, selectFormat, cardSection, selectSection,
    allCards, cardsLoading, cardsReady, visibleCards, handleFilterChange,
    collection, favorites, wishlist, pageFromUrl, handlePageChange,
  } = cards;
  const isPbFormat = selectedFormat === CollectionFormat.PRIMER_BLOQUE;
  const urlFormat = searchParams.get('format') ?? CollectionFormat.PRIMER_BLOQUE;
  const sectionCount: Record<string, number | undefined> = {
    collection: collection.ownedCardIds?.size,
    favorites: favorites.cardIds?.size,
    wishlist: wishlist.cardIds?.size,
  };
  const matchesFormat = urlFormat === selectedFormat;

  const formatSwitch = (
        <div className={styles.formatTabs}>
          {Object.values(CollectionFormat).map((format) => {
            const isPb = format === CollectionFormat.PRIMER_BLOQUE;
            const isActive = selectedFormat === format;
            return (
              <button
                key={format}
                type="button"
                className={`${styles.formatTab} ${
                  isActive
                    ? (isPb ? styles.formatTabPbActive : styles.formatTabFxActive)
                    : ''
                }`}
                onClick={() => selectFormat(format)}
              >
                {getFormatLabel(format)}
              </button>
            );
          })}
        </div>
  );

  return (
    <>
      <div className={styles.sectionTabs}>
        <button
          type="button"
          className={`${styles.sectionTab} ${styles.decksTab} ${showDecks ? styles.sectionTabActive : ''}`}
          onClick={() => setShowDecks(true)}
        >
          Mazos<span className={styles.sectionCount}>{deckCount}</span>
        </button>
        {CARD_SECTIONS.map((section) => (
          <button
            key={section}
            type="button"
            className={`${styles.sectionTab} ${!showDecks && cardSection === section ? styles.sectionTabActive : ''}`}
            onClick={() => {
              setShowDecks(false);
              selectSection(section);
            }}
          >
            {getSectionLabel(section)}
            {sectionCount[section] !== undefined && <span className={styles.sectionCount}>{sectionCount[section]}</span>}
          </button>
        ))}
      </div>

      {showDecks && <div className={styles.decksMobile}>{decksPanel}</div>}

      <div className={`${styles.cardsArea} ${isPbFormat ? styles.cardsAreaPb : styles.cardsAreaFx} ${showDecks ? styles.hideOnPhone : ''}`}>
        {cardsLoading ? (
          <>
            {formatSwitch}
            <div className={styles.loading}>Cargando cartas...</div>
          </>
        ) : (
          <div className={styles.content}>
            <CollectionFilters
              layout="bar"
              key={`profile-${selectedFormat}-${cardSection}`}
              allCards={allCards}
              format={selectedFormat}
              isOpen={false}
              defaultCollapsed
              leading={formatSwitch}
              onClose={() => {}}
              onFilterChange={handleFilterChange}
              initialEdition={matchesFormat ? searchParams.get('edition') : null}
              initialProduct={matchesFormat ? searchParams.get('product') : null}
              initialSearch={matchesFormat ? searchParams.get('q') : null}
              initialType={matchesFormat ? searchParams.get('type') : null}
              initialRace={matchesFormat ? searchParams.get('race') : null}
              initialFreq={matchesFormat ? searchParams.get('freq') : null}
            />
            <div className={styles.gridArea}>
              {cardsReady && visibleCards.length > 0 && (
                <div className={styles.summaryBar}>
                  <p className={styles.summaryLine}>
                    <b>{visibleCards.length}</b> cartas en {cardSection === 'collection' ? 'tu colección' : getSectionLabel(cardSection).toLowerCase()} · {getFormatLabel(selectedFormat)}
                  </p>
                  <label className={styles.sortLabel}>
                    Ordenar:
                    <select value={sortBy} onChange={(e) => onSortChange(e.target.value as CardSort)}>
                      <option value="collection">Edición</option>
                      <option value="name">Nombre</option>
                      <option value="cost">Coste</option>
                    </select>
                  </label>
                </div>
              )}
              {!cardsReady ? null : visibleCards.length === 0 ? (
                <div className={styles.stats}>
                  No hay cartas en {getSectionLabel(cardSection).toLowerCase()} para {getFormatLabel(selectedFormat)}.
                </div>
              ) : (
                <CardGrid
                  cards={visibleCards}
                  format={selectedFormat}
                  ownedCardIds={collection.ownedCardIds}
                  cardCopies={collection.cardCopies}
                  favoriteCardIds={favorites.cardIds}
                  wishlistCardIds={wishlist.cardIds}
                  onViewCard={onViewCard}
                  onAddCopy={isOwner ? collection.addCopy : undefined}
                  onRemoveCopy={isOwner ? collection.removeCopy : undefined}
                  onSetCopies={isOwner ? collection.setCopies : undefined}
                  onToggleFavorite={isOwner ? favorites.toggle : undefined}
                  onToggleWishlist={isOwner ? wishlist.toggle : undefined}
                  showUnownedMuted={cardSection === 'collection'}
                  showCopyCount={isOwner && cardSection === 'collection'}
                  currentPage={pageFromUrl}
                  onPageChange={handlePageChange}
                  sortBy={sortBy}
                />
              )}
            </div>
          </div>
        )}

      </div>
    </>
  );
}
