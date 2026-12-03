import { useState, useEffect, useMemo, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FaArrowLeft, FaCheck, FaPen, FaRegCopy, FaRegImage } from 'react-icons/fa';
import { CollectionCard, CollectionFormat } from '../types/collection';
import { loadCollectionCards } from '../services/collectionService';
import { useBanlist } from '../hooks/useBanlist';
import { useDeckRules, DeckSubformat } from '../hooks/useDeckRules';
import { useUserDecks, UserDeck } from '../hooks/useUserDecks';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../config/supabase';
import CardDetailModal from '../components/CardDetailModal';
import exportStyles from './DeckViewerPage.module.css';
import styles from './deck-viewer/DeckViewer.module.css';
import DeckBody, { type DeckViewData } from './deck-viewer/DeckBody';
import ExportModal from './deck-viewer/ExportModal';
import { useDeckExport } from './deck-viewer/useDeckExport';
import { CardRow, CardTile, CostCurve, GroupHeading, TypeTiles, Validation } from './deck-viewer/ViewerParts';
import { groupTotal } from './deck-viewer/viewerHelpers';
import { deckListText } from './deck-viewer/deckListText';
import {
  CARD_WIDTH,
  DECK_SIZE,
  FORMAT_LABELS,
  STACK_OFFSET,
  SUBFORMAT_LABELS,
  costDistribution,
  editionLabelFor,
  groupByType,
  sortedTypeKeys,
  type DeckGroups,
} from './deck-viewer/deckViewerUtils';

type PhoneTab = 'mazo' | 'side' | 'analisis';
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

function shortDate(iso: string | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export default function DeckViewerPage() {
  const [searchParams] = useSearchParams();
  const { loadDeck } = useUserDecks();
  const { user } = useAuth();

  const deckId = searchParams.get('deckId') ?? '';

  const [deck, setDeck] = useState<UserDeck | null>(null);
  const [allCards, setAllCards] = useState<CollectionCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCard, setSelectedCard] = useState<CollectionCard | null>(null);
  const [authorName, setAuthorName] = useState<string>('Anónimo');
  const [viewMode, setViewMode] = useState<'grouped' | 'grid'>('grouped');
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('mazo');
  const [copied, setCopied] = useState(false);
  const exporter = useDeckExport(deck?.name);

  const format = (deck?.format ?? 'pb') as 'pb' | 'fx';
  const subformat = (deck?.subformat ?? 'pb-edicion') as DeckSubformat;
  const race = deck?.race ?? '';
  const deckCards = useMemo(() => deck?.cards ?? {}, [deck]);
  const sideDeckCards = useMemo(() => deck?.sideDeck ?? {}, [deck]);
  const isDraft = deck?.is_draft ?? false;

  const { banlist } = useBanlist(format, subformat);
  const rules = useDeckRules({ subformat, race, allCards, deckCards, banlist, isDraft, lockedEdition: null, sideDeck: sideDeckCards });

  // Load the deck, its author's username and then the card catalog.
  useEffect(() => {
    if (!deckId) { setLoading(false); return; }
    let cancelled = false;

    const run = async () => {
      try {
        const d = await loadDeck(deckId);
        if (cancelled) return;
        if (!d) { setLoading(false); return; }
        setDeck(d);

        const { data: profile } = await supabase
          .from('profiles')
          .select('username')
          .eq('id', d.user_id)
          .single();
        if (!cancelled) {
          setAuthorName((profile as { username: string } | null)?.username ?? 'Anónimo');
        }

        const collectionFormat = d.format === 'fx'
          ? CollectionFormat.FURIA_EXTENDIDO
          : CollectionFormat.PRIMER_BLOQUE;
        const catalog = await loadCollectionCards(collectionFormat);
        if (cancelled) return;
        setAllCards(catalog.data.CardCatalog.cards);
      } catch {
        // keep loading=false path below
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => { cancelled = true; };
  }, [deckId, loadDeck]);

  const cardById = useMemo(
    () => new Map(allCards.map((c) => [c.id, c])),
    [allCards],
  );

  const viewData = useMemo<DeckViewData>(() => {
    const mainGroups = groupByType(deckCards, cardById, true);
    const sideGroups = groupByType(sideDeckCards, cardById, false);
    return {
      name: deck?.name ?? '',
      format,
      subformat,
      race,
      isDraft,
      authorName,
      editionLabel: editionLabelFor(subformat, race),
      mainGroups,
      mainTypeKeys: sortedTypeKeys(mainGroups),
      sideGroups,
      sideTypeKeys: sortedTypeKeys(sideGroups),
      totalSideCount: Object.values(sideDeckCards).reduce((a, b) => a + b, 0),
      totalDeckCount: Object.values(deckCards).reduce((a, b) => a + b, 0),
      costBuckets: costDistribution(deckCards, cardById),
      errors: rules.errors,
      warnings: rules.warnings,
    };
  }, [deck?.name, format, subformat, race, isDraft, authorName, deckCards, sideDeckCards, cardById, rules.errors, rules.warnings]);

  const modalCards = useMemo(
    () => [...viewData.mainTypeKeys.flatMap((type) => viewData.mainGroups[type]), ...viewData.sideTypeKeys.flatMap((type) => viewData.sideGroups[type])].map((entry) => entry.card),
    [viewData],
  );

  if (loading) {
    return <main className={styles.state}>Cargando mazo…</main>;
  }

  if (!deck) {
    return (
      <main className={styles.state}>
        <p>No encontramos ese mazo.</p>
        <Link to="/deck-builder/explorar" className={styles.backLink}><FaArrowLeft aria-hidden="true" /> Explorar mazos</Link>
      </main>
    );
  }

  const isOwner = Boolean(user && user.id === deck.user_id);
  const listPath = isOwner ? '/deck-builder/mis-mazos' : '/deck-builder/explorar';
  const listLabel = isOwner ? 'Mis mazos' : 'Explorar';
  const valid = viewData.errors.length === 0 && viewData.totalDeckCount === DECK_SIZE;
  const updated = shortDate(deck.updated_at);

  const copyList = () => {
    const text = deckListText(deck.name, viewData.mainGroups, viewData.mainTypeKeys, viewData.sideGroups, viewData.sideTypeKeys);
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };

  const exportRatioClass = exporter.exportRatio === 'desktop'
    ? exportStyles.ratioDesktop
    : exporter.exportRatio === 'tablet'
      ? exportStyles.ratioTablet
      : exportStyles.ratioMobile;

  const tiles = (groups: DeckGroups, keys: string[]) => (
    viewMode === 'grouped' ? keys.map((type) => (
      <section key={type} className={styles.group}>
        <GroupHeading type={type} total={groupTotal(groups[type])} />
        <ul className={styles.tileGrid}>
          {groups[type].map((entry) => <CardTile key={entry.card.id} entry={entry} onSelect={setSelectedCard} />)}
        </ul>
      </section>
    )) : (
      <ul className={styles.tileGrid}>
        {keys.flatMap((type) => groups[type]).map((entry) => <CardTile key={entry.card.id} entry={entry} onSelect={setSelectedCard} />)}
      </ul>
    )
  );

  const rows = (groups: DeckGroups, keys: string[]) => keys.map((type) => (
    <section key={type} className={styles.group}>
      <GroupHeading type={type} total={groupTotal(groups[type])} />
      <ul className={styles.rowList}>
        {groups[type].map((entry) => <CardRow key={entry.card.id} type={type} entry={entry} onSelect={setSelectedCard} />)}
      </ul>
    </section>
  ));

  const sideList = (
    <ul className={styles.rowList}>
      {viewData.sideTypeKeys.flatMap((type) => viewData.sideGroups[type].map((entry) => (
        <CardRow key={entry.card.id} type={type} entry={entry} onSelect={setSelectedCard} />
      )))}
    </ul>
  );

  const viewToggle = (
    <div className={styles.segmented} role="group" aria-label="Vista">
      <button type="button" aria-pressed={viewMode === 'grouped'} onClick={() => setViewMode('grouped')}>Agrupado</button>
      <button type="button" aria-pressed={viewMode === 'grid'} onClick={() => setViewMode('grid')}>Grilla</button>
    </div>
  );

  const actions = (
    <>
      <button type="button" className={styles.button} onClick={copyList}>
        {copied ? <FaCheck aria-hidden="true" /> : <FaRegCopy aria-hidden="true" />} {copied ? 'Lista copiada' : 'Copiar lista'}
      </button>
      <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => exporter.openExportModal(viewMode)} disabled={exporter.exporting}>
        <FaRegImage aria-hidden="true" /> {exporter.exporting ? 'Generando…' : 'Exportar imagen'}
      </button>
    </>
  );

  const mainEmpty = viewData.mainTypeKeys.length === 0;

  return (
    <main className={styles.page}>
      <nav aria-label="Ruta" className={styles.crumbs}>
        <Link to="/deck-builder">Mazos</Link>
        <span aria-hidden="true" className={styles.crumbSep}>›</span>
        <Link to={listPath}>{listLabel}</Link>
        <span aria-hidden="true" className={styles.crumbSep}>›</span>
        <span aria-current="page" className={styles.crumbCurrent}>{deck.name}</span>
      </nav>
      <Link to={listPath} className={styles.backLink}><FaArrowLeft aria-hidden="true" /> {isOwner ? 'Mis mazos' : 'Explorar mazos'}</Link>

      <header className={styles.head}>
        <div className={styles.headText}>
          <h1 className={styles.title}>{deck.name}</h1>
          <div className={styles.chips}>
            <span className={`${styles.chip} ${format === 'pb' ? styles.chipPb : styles.chipFx}`}>{FORMAT_LABELS[format]}</span>
            <span className={styles.chip}>{SUBFORMAT_LABELS[subformat] ?? subformat}</span>
            {race && <span className={styles.chip}>Raza: <b>{race}</b></span>}
            {viewData.editionLabel && <span className={styles.chip}>{viewData.editionLabel}</span>}
            {isDraft && <span className={styles.chip}>Borrador</span>}
            {valid && <span className={styles.valid}><FaCheck aria-hidden="true" /> Mazo válido</span>}
          </div>
          <span className={styles.meta}>
            <span className={styles.avatar} aria-hidden="true">{authorName.charAt(0).toUpperCase()}</span>
            por <b className={styles.author}>{authorName}</b>
            {updated && <> · actualizado el {updated}</>}
          </span>
        </div>
        <div className={styles.headActions}>
          <span className={styles.desktopOnly}>{viewToggle}</span>
          {isOwner && (
            <Link
              to={`/deck-builder/editor?deckId=${deck.id}&format=${deck.format}&subformat=${encodeURIComponent(deck.subformat)}&race=${encodeURIComponent(deck.race)}&name=${encodeURIComponent(deck.name)}`}
              className={styles.button}
            >
              <FaPen aria-hidden="true" /> Editar
            </Link>
          )}
          {actions}
        </div>
      </header>

      {/* Desktop and tablet */}
      <div className={styles.layout}>
        <div className={styles.cards}>
          {mainEmpty ? <p className={styles.empty}>Este mazo no tiene cartas.</p> : tiles(viewData.mainGroups, viewData.mainTypeKeys)}
        </div>
        <aside className={styles.summary} aria-label="Resumen del mazo">
          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Mazo · {viewData.totalDeckCount} cartas</h2>
            <TypeTiles groups={viewData.mainGroups} />
            <Validation total={viewData.totalDeckCount} errors={viewData.errors} warnings={viewData.warnings} />
          </section>
          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Curva de coste</h2>
            <CostCurve buckets={viewData.costBuckets} />
          </section>
          {viewData.totalSideCount > 0 && (
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>Sidedeck · {viewData.totalSideCount} cartas</h2>
              {sideList}
            </section>
          )}
        </aside>
      </div>

      {/* Phones */}
      <div className={styles.phone}>
        <TypeTiles groups={viewData.mainGroups} />
        <div className={styles.tabs} role="tablist" aria-label="Secciones del mazo">
          <button type="button" role="tab" aria-selected={phoneTab === 'mazo'} onClick={() => setPhoneTab('mazo')}>Mazo {viewData.totalDeckCount}</button>
          <button type="button" role="tab" aria-selected={phoneTab === 'side'} onClick={() => setPhoneTab('side')}>Sidedeck {viewData.totalSideCount}</button>
          <button type="button" role="tab" aria-selected={phoneTab === 'analisis'} onClick={() => setPhoneTab('analisis')}>Análisis</button>
        </div>
        {phoneTab === 'mazo' && (
          <>
            <div className={styles.phoneBar}>
              <span>Toca una carta para verla</span>
              {viewToggle}
            </div>
            {mainEmpty ? <p className={styles.empty}>Este mazo no tiene cartas.</p>
              : viewMode === 'grouped' ? rows(viewData.mainGroups, viewData.mainTypeKeys) : tiles(viewData.mainGroups, viewData.mainTypeKeys)}
          </>
        )}
        {phoneTab === 'side' && (
          viewData.totalSideCount > 0 ? rows(viewData.sideGroups, viewData.sideTypeKeys) : <p className={styles.empty}>Este mazo no tiene sidedeck.</p>
        )}
        {phoneTab === 'analisis' && (
          <div className={styles.phoneAnalysis}>
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>Curva de coste</h2>
              <CostCurve buckets={viewData.costBuckets} />
            </section>
            <Validation total={viewData.totalDeckCount} errors={viewData.errors} warnings={viewData.warnings} />
            {valid && <p className={styles.validLine}><FaCheck aria-hidden="true" /> El mazo cumple las reglas de {SUBFORMAT_LABELS[subformat] ?? 'su formato'}.</p>}
          </div>
        )}
      </div>

      {/* Off-screen copy captured for the exported image. */}
      {exporter.exporting && (
        <div className={exportStyles.exportOffscreen} aria-hidden="true">
          <div
            ref={exporter.exportRef}
            className={`${exportStyles.exportArea} ${exportStyles.exportPadded} ${exportRatioClass}`}
            style={{
              '--card-w': `${exporter.exportCardWidth}px`,
              '--card-h': `${exporter.exportCardHeight}px`,
            } as CSSProperties}
          >
            <DeckBody
              data={viewData}
              view={exporter.exportView}
              includeSide={exporter.exportIncludeSide}
              cardWidth={exporter.exportCardWidth ?? CARD_WIDTH}
              stackOffset={exporter.exportStackOffset ?? STACK_OFFSET}
              onSelectCard={setSelectedCard}
            />
          </div>
        </div>
      )}

      {exporter.showExportModal && (
        <ExportModal exporter={exporter} hasSideDeck={viewData.totalSideCount > 0} />
      )}

      <CardDetailModal
        card={selectedCard}
        onClose={() => setSelectedCard(null)}
        cards={modalCards}
        onNavigate={setSelectedCard}
        format={format}
      />
    </main>
  );
}
