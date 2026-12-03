import { useState, useEffect, useMemo, useRef } from 'react';
import { FaSearch } from 'react-icons/fa';
import { useSearchParams } from 'react-router-dom';
import { CollectionFormat, CollectionCard, CollectionCatalog } from '../types/collection';
import { loadCollectionCards } from '../services/collectionService';
import CardGrid, { type CardSort } from '../components/CardGrid';
import CollectionFilters, { type FilterParams } from '../components/CollectionFilters';
import { useAuth } from '../hooks/useAuth';
import { hasActiveCatalogFilters, toSimpleCard } from '../utils/cardSorting';
import { useUserCollection } from '../hooks/useUserCollection';
import { useUserCardList } from '../hooks/useUserCardList';
import { useScrollRestore } from '../hooks/useScrollRestore';
import CardDetailModal from '../components/CardDetailModal';
import { CardCollectionBar } from '../components/card-detail/CardCollectionActions';
import CardEditorDialog, { type CardEditResult } from '../components/card-editor/CardEditorDialog';
import HiddenCardsDialog from '../components/card-editor/HiddenCardsDialog';
import ConsolidateDialog from '../components/card-editor/ConsolidateDialog';
import adminStyles from '../components/card-editor/CardEditor.module.css';
import { countPendingEdits, getHiddenCards, type PendingCardEdits } from '../services/collectionService';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { FaCloudUploadAlt, FaEyeSlash, FaPlus } from 'react-icons/fa';
import { FaSlidersH, FaTimes } from 'react-icons/fa';
import SectionLoader from '../components/loading/SectionLoader';
import styles from './CollectionPage.module.css';

const CollectionPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const [selectedFormat, setSelectedFormat] = useState<CollectionFormat>(
    searchParams.get('format') === CollectionFormat.FURIA_EXTENDIDO
      ? CollectionFormat.FURIA_EXTENDIDO
      : CollectionFormat.PRIMER_BLOQUE
  );
  const [allCards, setAllCards] = useState<CollectionCard[]>([]);
  const [filteredCards, setFilteredCards] = useState<ReturnType<typeof toSimpleCard>[]>([]);
  const [filterParams, setFilterParams] = useState<FilterParams>({
    edition: null,
    product: null,
    q: null,
    type: null,
    oro: null,
    race: null,
    freq: null,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Al quitar un filtro desde su ficha, los filtros se vuelven a montar con la URL nueva
  const [filtersVersion, setFiltersVersion] = useState(0);
  // Filtros con los que se vuelven a montar (la URL se actualiza después)
  const [remountParams, setRemountParams] = useState<URLSearchParams | null>(null);
  const sortBy: CardSort = searchParams.get('sort') === 'name' || searchParams.get('sort') === 'cost'
    ? (searchParams.get('sort') as CardSort)
    : 'collection';
  const [loading, setLoading] = useState(true);
  const [selectedCard, setSelectedCard] = useState<CollectionCard | null>(null);
  // True once CollectionFilters has called onFilterChange at least once,
  // meaning the final filtered card set is ready to display.
  const [cardsReady, setCardsReady] = useState(false);
  // True only for the very first handleFilterChange call after a format load.
  // Used to avoid deleting ?page when cards first load (e.g. after back-navigation).
  const isInitialFilterApplyRef = useRef(true);

  const { ownedCardIds, cardCopies, loadedFormat, loadCollection, addCopy, removeCopy, setCopies } = useUserCollection(selectedFormat);
  const favorites = useUserCardList('user_favorites_v2', selectedFormat);
  const wishlist = useUserCardList('user_wishlist_v2', selectedFormat);

  useScrollRestore(cardsReady);

  // Page number is stored in the URL (?page=N) so browser history preserves it
  // automatically when the user navigates back.
  const pageFromUrl = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));

  const handlePageChange = (page: number) => {
    setSearchParams(p => {
      const next = new URLSearchParams(p);
      if (page <= 1) next.delete('page');
      else next.set('page', page.toString());
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    setLoading(true);
    setCardsReady(false);
    setFilteredCards([]);
    isInitialFilterApplyRef.current = true;
    loadCollectionCards(selectedFormat)
      .then((data: CollectionCatalog) => {
        setAllCards(data.data.CardCatalog.cards);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading collection:', err);
        setLoading(false);
      });
  }, [selectedFormat]);

  // Load user collection when user or format changes
  useEffect(() => {
    if (user && loadedFormat !== selectedFormat) {
      loadCollection();
    }
  }, [user, selectedFormat, loadedFormat, loadCollection]);

  // Load favorites / wishlist when user or format changes
  const { loadedFormat: favLoadedFormat, loadList: loadFavorites } = favorites;
  const { loadedFormat: wishLoadedFormat, loadList: loadWishlist } = wishlist;

  useEffect(() => {
    if (user && favLoadedFormat !== selectedFormat) {
      loadFavorites();
    }
  }, [user, selectedFormat, favLoadedFormat, loadFavorites]);

  useEffect(() => {
    if (user && wishLoadedFormat !== selectedFormat) {
      loadWishlist();
    }
  }, [user, selectedFormat, wishLoadedFormat, loadWishlist]);

  const handleFilterChange = (cards: CollectionCard[], params: FilterParams) => {
    setCardsReady(true);
    setFilterParams(params);
    setFilteredCards(cards.map(toSimpleCard));

    setSearchParams(p => {
      const next = new URLSearchParams(p);
      next.set('format', selectedFormat);
      if (params.edition) next.set('edition', params.edition); else next.delete('edition');
      if (params.product) next.set('product', params.product); else next.delete('product');
      if (params.q) next.set('q', params.q); else next.delete('q');
      if (params.type) next.set('type', params.type); else next.delete('type');
      if (params.oro) next.set('oro', params.oro); else next.delete('oro');
      if (params.race) next.set('race', params.race); else next.delete('race');
      if (params.freq) next.set('freq', params.freq); else next.delete('freq');
      if (params.cost) next.set('cost', params.cost); else next.delete('cost');
      // Reset to page 1 when the user changes filters, but not on initial load.
      if (!isInitialFilterApplyRef.current) next.delete('page');
      return next;
    }, { replace: true });
    isInitialFilterApplyRef.current = false;
  };

  const handleFormatChange = (format: CollectionFormat) => {
    setSelectedFormat(format);
    setSidebarOpen(false);
    setRemountParams(null);
    setSearchParams(() => {
      const next = new URLSearchParams();
      next.set('format', format);
      return next;
    }, { replace: true });
  };

  // Only pass URL filter values back when the URL format matches the active tab.
  const urlFormat = searchParams.get('format') ?? CollectionFormat.PRIMER_BLOQUE;
  const matchesFormat = urlFormat === selectedFormat;

  const sortByCategoryOrder = useMemo(
    () =>
      !hasActiveCatalogFilters(filterParams) &&
      (selectedFormat === CollectionFormat.PRIMER_BLOQUE || selectedFormat === CollectionFormat.FURIA_EXTENDIDO),
    [selectedFormat, filterParams],
  );

  const modalCards = useMemo(() => {
    const cardsById = new Map(allCards.map((card) => [card.id, card]));
    return filteredCards
      .map((card) => cardsById.get(card.id))
      .filter((card): card is CollectionCard => Boolean(card));
  }, [allCards, filteredCards]);

  const TYPE_NAMES: Record<string, string> = { Totem: 'Tótem', Talisman: 'Talismán' };
  const activeChips: Array<{ key: string; label: string }> = [
    filterParams.q ? { key: 'q', label: `«${filterParams.q}»` } : null,
    filterParams.edition ? { key: 'edition', label: filterParams.edition } : null,
    filterParams.product ? { key: 'product', label: filterParams.product } : null,
    filterParams.type ? { key: 'type', label: TYPE_NAMES[filterParams.type] ?? filterParams.type } : null,
    filterParams.race ? { key: 'race', label: filterParams.race } : null,
    filterParams.freq ? { key: 'freq', label: filterParams.freq.charAt(0) + filterParams.freq.slice(1).toLowerCase() } : null,
    filterParams.cost ? { key: 'cost', label: `Coste ${filterParams.cost}` } : null,
  ].filter((chip): chip is { key: string; label: string } => chip !== null);

  const removeFilter = (key: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete(key);
    if (key === 'type') next.delete('oro');
    next.delete('page');
    setRemountParams(next);
    setSearchParams(next, { replace: true });
    setFiltersVersion((v) => v + 1);
  };
  const initialParams = remountParams ?? searchParams;

  // Celular: la búsqueda va fuera del panel de filtros; actualiza la URL y vuelve a montar los filtros
  const [mobileQuery, setMobileQuery] = useState(searchParams.get('q') ?? '');
  const queryTimer = useRef<number | undefined>(undefined);
  const changeMobileQuery = (value: string) => {
    setMobileQuery(value);
    window.clearTimeout(queryTimer.current);
    queryTimer.current = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (value.trim()) next.set('q', value); else next.delete('q');
      next.delete('page');
      setRemountParams(next);
      setSearchParams(next, { replace: true });
      setFiltersVersion((v) => v + 1);
    }, 300);
  };
  useEffect(() => () => window.clearTimeout(queryTimer.current), []);
  const panelFilterCount = activeChips.filter((chip) => chip.key !== 'q').length;

  const changeSort = (value: CardSort) => {
    setSearchParams((p) => {
      const next = new URLSearchParams(p);
      if (value === 'collection') next.delete('sort'); else next.set('sort', value);
      next.delete('page');
      return next;
    }, { replace: true });
  };

  // --- Admin: edit, create and hide cards --------------------------------
  const { isAdmin } = useIsAdmin();
  const [editing, setEditing] = useState<{ card: CollectionCard | null } | null>(null);
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingCardEdits | null>(null);
  const [consolidateOpen, setConsolidateOpen] = useState(false);
  const [pendingVersion, setPendingVersion] = useState(0);

  // Edits waiting to be written into the catalog file.
  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;
    countPendingEdits(selectedFormat)
      .then((value) => { if (!cancelled) setPending(value); })
      .catch(() => { if (!cancelled) setPending(null); });
    return () => { cancelled = true; };
  }, [isAdmin, selectedFormat, pendingVersion]);
  const formatLabel = selectedFormat === CollectionFormat.PRIMER_BLOQUE ? 'Primer Bloque' : 'Furia Extendido';

  // Reload the (edited) catalog and run the filters again with the current URL.
  const refreshCatalog = async (focus?: CollectionCard | null) => {
    const data = await loadCollectionCards(selectedFormat);
    const cards = data.data.CardCatalog.cards;
    setAllCards([...cards]);
    setRemountParams(new URLSearchParams(searchParams));
    setFiltersVersion((v) => v + 1);
    setSelectedCard((prev) => {
      const id = focus === undefined ? prev?.id : focus?.id;
      if (id === undefined) return null;
      const found = cards.find((card) => card.id === id);
      return found ? { ...found } : null;
    });
  };

  const openEditor = (cardId: number | null) => {
    if (cardId === null) {
      setEditing({ card: null });
      return;
    }
    const card = allCards.find((item) => item.id === cardId);
    if (card) setEditing({ card });
  };

  const handleEditDone = (card: CollectionCard, result: CardEditResult) => {
    setEditing(null);
    const messages: Record<CardEditResult, string> = {
      saved: `Guardaste los cambios de «${card.name}».`,
      created: `Creaste «${card.name}».`,
      hidden: `Ocultaste «${card.name}».`,
      reset: `«${card.name}» volvió a los datos del catálogo.`,
    };
    setAdminNotice(messages[result]);
    refreshCatalog(result === 'hidden' ? null : result === 'created' ? card : undefined);
    setPendingVersion((v) => v + 1);
  };
  const pendingTotal = pending ? pending.cards + pending.reworks : 0;

  const hiddenCount = isAdmin ? getHiddenCards(selectedFormat).length : 0;

  const handleViewCard = (cardId: number) => {
    const card = modalCards.find((item) => item.id === cardId) ?? allCards.find((item) => item.id === cardId);
    if (!card) return;
    setSelectedCard(card);
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Cartas</h1>
          <p className={styles.subtitle}>Busca por nombre, edición, tipo o raza.</p>
        </div>
        <div className={styles.formatSwitch} role="group" aria-label="Formato">
          <button
            type="button"
            aria-pressed={selectedFormat === CollectionFormat.PRIMER_BLOQUE}
            className={`${styles.formatOption} ${selectedFormat === CollectionFormat.PRIMER_BLOQUE ? styles.formatOptionPb : ''}`}
            onClick={() => handleFormatChange(CollectionFormat.PRIMER_BLOQUE)}
          >
            Primer Bloque<span className={styles.hideOnPhone}> Extendido</span>
          </button>
          <button
            type="button"
            aria-pressed={selectedFormat === CollectionFormat.FURIA_EXTENDIDO}
            className={`${styles.formatOption} ${selectedFormat === CollectionFormat.FURIA_EXTENDIDO ? styles.formatOptionFx : ''}`}
            onClick={() => handleFormatChange(CollectionFormat.FURIA_EXTENDIDO)}
          >
            Furia Extendido
          </button>
        </div>
      </div>

      {isAdmin && !loading && (
        <div className={adminStyles.adminBar}>
          <span className={adminStyles.adminLabel}>Admin</span>
          <button type="button" className={adminStyles.button} onClick={() => openEditor(null)}>
            <FaPlus aria-hidden="true" /> Nueva carta
          </button>
          <button type="button" className={adminStyles.button} onClick={() => setHiddenOpen(true)}>
            <FaEyeSlash aria-hidden="true" /> Ocultas · {hiddenCount}
          </button>
          <button type="button" className={adminStyles.button} onClick={() => setConsolidateOpen(true)} disabled={!pending}>
            <FaCloudUploadAlt aria-hidden="true" /> Guardar en el catálogo
            {pendingTotal > 0 && <span className={adminStyles.pendingBadge} aria-label={`${pendingTotal} pendientes`}>{pendingTotal}</span>}
          </button>
          {adminNotice && <span className={adminStyles.adminNotice} role="status">{adminNotice}</span>}
        </div>
      )}

      <div className={styles.mobileTools}>
        <label className={styles.mobileSearch}>
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar por nombre o código"
            aria-label="Buscar cartas por nombre o código"
            value={mobileQuery}
            onChange={(event) => changeMobileQuery(event.target.value)}
          />
        </label>
        <div className={styles.mobileChips}>
          <button
            type="button"
            className={panelFilterCount > 0 ? `${styles.filterButton} ${styles.filterButtonOn}` : styles.filterButton}
            onClick={() => setSidebarOpen(true)}
            aria-haspopup="dialog"
          >
            <FaSlidersH aria-hidden="true" /> Filtros
            {panelFilterCount > 0 && <span className={styles.filterCount}>{panelFilterCount}</span>}
          </button>
          {activeChips.filter((chip) => chip.key !== 'q').map((chip) => (
            <button
              key={chip.key}
              type="button"
              className={styles.activeChip}
              onClick={() => removeFilter(chip.key)}
              aria-label={`Quitar filtro ${chip.label}`}
            >
              {chip.label} <FaTimes aria-hidden="true" />
            </button>
          ))}
        </div>
        {!loading && (
          <div className={styles.mobileCount}>
            <strong>{filteredCards.length.toLocaleString('es-CL')} {filteredCards.length === 1 ? 'carta' : 'cartas'}</strong>
            <span className={styles.legend}>
              <span className={styles.legendItem}><span className={styles.legendForce} aria-hidden="true" />Fuerza</span>
              <span className={styles.legendItem}><span className={styles.legendCost} aria-hidden="true" />Coste</span>
            </span>
          </div>
        )}
      </div>

      {sidebarOpen && (
        <div
          className={styles.overlay}
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className={styles.layout}>
        {!loading && (
          <CollectionFilters
            key={`${selectedFormat}-${filtersVersion}`}
            allCards={allCards}
            format={selectedFormat}
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            onFilterChange={handleFilterChange}
            initialEdition={matchesFormat ? initialParams.get('edition') : null}
            initialProduct={matchesFormat ? initialParams.get('product') : null}
            initialSearch={matchesFormat ? initialParams.get('q') : null}
            initialType={matchesFormat ? initialParams.get('type') : null}
            initialOro={matchesFormat ? (initialParams.get('oro') as 'all' | 'with' | 'without' | null) : null}
            initialRace={matchesFormat ? initialParams.get('race') : null}
            initialFreq={matchesFormat ? initialParams.get('freq') : null}
            initialCost={matchesFormat ? initialParams.get('cost') : null}
          />
        )}
        <section className={styles.results} aria-label="Resultados">
          {!loading && (
            <div className={styles.resultsBar}>
              <span className={styles.resultTotal}>
                {filteredCards.length.toLocaleString('es-CL')} {filteredCards.length === 1 ? 'carta' : 'cartas'}
              </span>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className={styles.activeChip}
                  onClick={() => removeFilter(chip.key)}
                  aria-label={`Quitar filtro ${chip.label}`}
                >
                  {chip.label} <FaTimes aria-hidden="true" />
                </button>
              ))}
              <span className={styles.legend}>
                <span className={styles.legendItem}><span className={styles.legendForce} aria-hidden="true" />Fuerza</span>
                <span className={styles.legendItem}><span className={styles.legendCost} aria-hidden="true" />Coste</span>
              </span>
              <label className={styles.sortLabel}>
                <span>Ordenar por</span>
                <select value={sortBy} onChange={(event) => changeSort(event.target.value as CardSort)}>
                  <option value="collection">Número de colección</option>
                  <option value="name">Nombre</option>
                  <option value="cost">Coste</option>
                </select>
              </label>
            </div>
          )}
          {loading ? (
            <SectionLoader message="Cargando cartas..." />
          ) : cardsReady ? (
            <CardGrid
              cards={filteredCards}
              format={selectedFormat}
              ownedCardIds={user ? ownedCardIds : undefined}
              cardCopies={user ? cardCopies : undefined}
              favoriteCardIds={user ? favorites.cardIds : undefined}
              wishlistCardIds={user ? wishlist.cardIds : undefined}
              onViewCard={handleViewCard}
              onEditCard={isAdmin ? (cardId) => openEditor(cardId) : undefined}
              onAddCopy={user ? addCopy : undefined}
              onRemoveCopy={user ? removeCopy : undefined}
              onSetCopies={user ? setCopies : undefined}
              onToggleFavorite={user ? favorites.toggle : undefined}
              onToggleWishlist={user ? wishlist.toggle : undefined}
              showCopyCount={Boolean(user)}
              currentPage={pageFromUrl}
              onPageChange={handlePageChange}
              sortByCategoryOrder={sortByCategoryOrder}
              sortBy={sortBy}
            />
          ) : null}
        </section>
      </div>

      <CardDetailModal
        card={selectedCard}
        onClose={() => setSelectedCard(null)}
        format={selectedFormat === CollectionFormat.FURIA_EXTENDIDO ? 'fx' : 'pb'}
        onEdit={isAdmin && selectedCard ? () => openEditor(selectedCard.id) : undefined}
        actions={user && selectedCard ? (
          <CardCollectionBar
            name={selectedCard.name}
            copies={cardCopies.get(selectedCard.id) ?? 0}
            isFavorite={favorites.cardIds.has(selectedCard.id)}
            isWished={wishlist.cardIds.has(selectedCard.id)}
            onAdd={() => addCopy(selectedCard.id)}
            onRemove={() => removeCopy(selectedCard.id)}
            onToggleFavorite={() => favorites.toggle(selectedCard.id)}
            onToggleWish={() => wishlist.toggle(selectedCard.id)}
          />
        ) : undefined}
      />

      {editing && (
        <CardEditorDialog
          format={selectedFormat}
          formatName={formatLabel}
          card={editing.card}
          cards={allCards}
          onClose={() => setEditing(null)}
          onDone={handleEditDone}
        />
      )}

      {hiddenOpen && (
        <HiddenCardsDialog
          format={selectedFormat}
          formatName={formatLabel}
          onClose={() => setHiddenOpen(false)}
          onChanged={(card) => {
            setAdminNotice(`«${card.name}» vuelve a aparecer.`);
            refreshCatalog(undefined);
            setPendingVersion((v) => v + 1);
          }}
        />
      )}

      {consolidateOpen && pending && (
        <ConsolidateDialog
          format={selectedFormat}
          formatName={formatLabel}
          pending={pending}
          onClose={() => setConsolidateOpen(false)}
          onDone={(result) => {
            if (result.backup) setAdminNotice(`cartas_${selectedFormat}.json actualizado con las ediciones de la web.`);
            refreshCatalog(undefined);
            setPendingVersion((v) => v + 1);
          }}
        />
      )}
    </div>
  );
};

export default CollectionPage;
