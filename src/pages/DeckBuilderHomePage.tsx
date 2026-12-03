import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useUserDecks, UserDeck, PublicDeck } from '../hooks/useUserDecks';
import { useIsAdmin } from '../hooks/useIsAdmin';
import SectionLoader from '../components/loading/SectionLoader';
import NewDeckModal from '../components/NewDeckModal';
import { Format, Subformat } from '../config/deckFormats';
import { getTabFromPath, sortDecks, type ExploreSortBy } from './deck-home/deckHomeUtils';
import { useDeckFilters } from './deck-home/useDeckFilters';
import DeckFiltersBar, { FilterSelect } from './deck-home/DeckFiltersBar';
import MyDeckCard from './deck-home/MyDeckCard';
import ExploreDeckCard from './deck-home/ExploreDeckCard';
import ImportDeckModal from './deck-home/ImportDeckModal';
import styles from './deck-home/DeckHome.module.css';

const countByFormat = (decks: Array<Pick<UserDeck, 'format'>>) => ({
  pb: decks.filter((deck) => deck.format === 'pb').length,
  fx: decks.filter((deck) => deck.format === 'fx').length,
});

function SortSelect({ value, onChange }: { value: ExploreSortBy; onChange: (value: ExploreSortBy) => void }) {
  return (
    <FilterSelect label="Ordenar" value={value} onChange={(next) => onChange(next as ExploreSortBy)}>
      <option value="updated">Último modificado</option>
      <option value="created">Creado recientemente</option>
      <option value="name">Nombre A–Z</option>
    </FilterSelect>
  );
}

export default function DeckBuilderHomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const tab = getTabFromPath(location.pathname);
  const { loadDecks, loadAllDecks, deleteDeck } = useUserDecks();
  const [showModal, setShowModal] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [decks, setDecks] = useState<UserDeck[]>([]);
  const [decksLoading, setDecksLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exploreDecks, setExploreDecks] = useState<PublicDeck[]>([]);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreLoaded, setExploreLoaded] = useState(false);
  const { isAdmin } = useIsAdmin();
  const myFilters = useDeckFilters();
  const exploreFilters = useDeckFilters();
  const [mySortBy, setMySortBy] = useState<ExploreSortBy>('updated');
  const [exploreSortBy, setExploreSortBy] = useState<ExploreSortBy>('updated');

  const fetchDecks = useCallback(async () => {
    if (!user) return;
    setDecksLoading(true);
    const loaded = await loadDecks(user.id);
    setDecks(loaded);
    setDecksLoading(false);
  }, [user, loadDecks]);

  useEffect(() => {
    fetchDecks();
  }, [fetchDecks]);

  // Load explore decks only once when the tab is first opened
  useEffect(() => {
    if (tab !== 'explore' || exploreLoaded) return;
    setExploreLoading(true);
    loadAllDecks()
      .then((loaded) => { setExploreDecks(loaded); setExploreLoaded(true); })
      .finally(() => setExploreLoading(false));
  }, [tab, exploreLoaded, loadAllDecks]);

  const handleDelete = async (deckId: string) => {
    if (!window.confirm('¿Eliminar este mazo? Esta acción no se puede deshacer.')) return;
    setDeletingId(deckId);
    await deleteDeck(deckId);
    setDecks((prev) => prev.filter((d) => d.id !== deckId));
    setDeletingId(null);
  };

  const handleEdit = (deck: UserDeck) => {
    navigate(
      `/deck-builder/editor?deckId=${deck.id}&format=${deck.format}&subformat=${encodeURIComponent(deck.subformat)}&race=${encodeURIComponent(deck.race)}&name=${encodeURIComponent(deck.name)}`
    );
  };

  const handleView = (deck: UserDeck) => {
    navigate(`/deck-builder/viewer?deckId=${deck.id}`);
  };

  const handleCreate = (format: Format, subformat: Subformat, race: string, name: string) => {
    navigate(
      `/deck-builder/editor?format=${format}&subformat=${subformat}&race=${encodeURIComponent(race)}&name=${encodeURIComponent(name)}`
    );
  };

  const filteredMyDecks = sortDecks(decks.filter(myFilters.matches), mySortBy);
  const filteredExploreDecks = sortDecks(exploreDecks.filter(exploreFilters.matches), exploreSortBy);

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>Deck Builder</h1>
          <p className={styles.subtitle}>Arma, guarda y comparte tus mazos.</p>
        </div>
        <div className={styles.headActions}>
          {isAdmin && (
            <button type="button" className={styles.secondaryButton} onClick={() => navigate('/deck-builder/local-json-editor')}>
              Editor JSON local
            </button>
          )}
          {user && (
            <button type="button" className={styles.secondaryButton} onClick={() => setShowImport(true)}>
              Importar lista
            </button>
          )}
          {user && (
            <button type="button" className={styles.primaryButton} onClick={() => setShowModal(true)}>
              + Nuevo mazo
            </button>
          )}
        </div>
      </div>

      <nav className={styles.tabs} aria-label="Mazos">
        <Link
          to="/deck-builder/mis-mazos"
          aria-current={tab === 'myDecks' ? 'page' : undefined}
          className={tab === 'myDecks' ? `${styles.tab} ${styles.tabOn}` : styles.tab}
        >
          Mis mazos {user && decks.length > 0 && <span className={styles.tabCount}>{decks.length}</span>}
        </Link>
        <Link
          to="/deck-builder/explorar"
          aria-current={tab === 'explore' ? 'page' : undefined}
          className={tab === 'explore' ? `${styles.tab} ${styles.tabOn}` : styles.tab}
        >
          <span className={styles.wideOnly}>Explorar mazos públicos</span>
          <span className={styles.narrowOnly}>Explorar</span>
        </Link>
      </nav>

      {tab === 'myDecks' && (
        <>
          {!user ? (
            <div className={styles.empty}>
              <p>Inicia sesión para ver y crear tus mazos.</p>
              <Link to="/deck-builder/explorar" className={styles.secondaryButton}>Explorar mazos públicos</Link>
            </div>
          ) : decksLoading ? (
            <SectionLoader message="Cargando mazos..." />
          ) : decks.length === 0 ? (
            <div className={styles.empty}>
              <p>No tienes mazos guardados todavía.</p>
              <button type="button" className={styles.primaryButton} onClick={() => setShowModal(true)}>
                + Crear mi primer mazo
              </button>
            </div>
          ) : (
            <>
              <DeckFiltersBar filters={myFilters} counts={countByFormat(decks)}>
                <SortSelect value={mySortBy} onChange={setMySortBy} />
              </DeckFiltersBar>

              {filteredMyDecks.length === 0 ? (
                <div className={styles.empty}><p>No se encontraron mazos con esos filtros.</p></div>
              ) : (
                <ul className={styles.grid}>
                  {filteredMyDecks.map((deck) => (
                    <MyDeckCard
                      key={deck.id}
                      deck={deck}
                      deleting={deletingId === deck.id}
                      onView={() => handleView(deck)}
                      onEdit={() => handleEdit(deck)}
                      onDelete={() => handleDelete(deck.id)}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}

      {tab === 'explore' && (
        <>
          {exploreLoading ? (
            <SectionLoader message="Cargando mazos..." />
          ) : exploreDecks.length === 0 ? (
            <div className={styles.empty}><p>No hay mazos públicos todavía.</p></div>
          ) : (
            <>
              <DeckFiltersBar filters={exploreFilters} counts={countByFormat(exploreDecks)}>
                <SortSelect value={exploreSortBy} onChange={setExploreSortBy} />
              </DeckFiltersBar>

              {filteredExploreDecks.length === 0 ? (
                <div className={styles.empty}><p>No se encontraron mazos con esos filtros.</p></div>
              ) : (
                <ul className={styles.grid}>
                  {filteredExploreDecks.map((deck) => (
                    <ExploreDeckCard key={deck.id} deck={deck} onView={() => handleView(deck)} />
                  ))}
                </ul>
              )}
              <p className={styles.stats}>Mostrando {filteredExploreDecks.length} de {exploreDecks.length} mazos</p>
            </>
          )}
        </>
      )}

      {showImport && (
        <ImportDeckModal
          onClose={() => setShowImport(false)}
          onImport={(format, subformat, race, name) => {
            navigate(
              `/deck-builder/editor?format=${format}&subformat=${subformat}&race=${encodeURIComponent(race)}&name=${encodeURIComponent(name)}&import=1`
            );
          }}
        />
      )}

      {showModal && (
        <NewDeckModal
          onClose={() => setShowModal(false)}
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
}
