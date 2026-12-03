import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CollectionCard, CollectionFormat } from '../types/collection';
import { loadCollectionCards } from '../services/collectionService';
import ReworkFilters from '../components/ReworkFilters';
import ReworkComparisonList from '../components/ReworkComparisonList';
import CardDetailModal from '../components/CardDetailModal';
import ReworkEditor from '../components/ReworkEditor';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { FaPen } from 'react-icons/fa';
import { buildReworkGroups, useReworkGroups, type ReworkFilterParams, type ReworkSort } from '../hooks/useReworkGroups';
import { useScrollRestore } from '../hooks/useScrollRestore';
import { FORMAT_BANNER_FX_BG, FORMAT_BANNER_PB_BG } from '../config/loadingAssets';
import type { ChangeKind } from '../utils/textDiff';
import styles from './ReworkPage.module.css';

const FORMATS = [
  {
    format: CollectionFormat.PRIMER_BLOQUE,
    tag: 'PB',
    name: 'Primer Bloque Extendido',
    short: 'Primer Bloque',
    art: FORMAT_BANNER_PB_BG,
    tone: 'pb' as const,
  },
  {
    format: CollectionFormat.FURIA_EXTENDIDO,
    tag: 'FX',
    name: 'Furia Extendido',
    short: 'Furia Extendido',
    art: FORMAT_BANNER_FX_BG,
    tone: 'fx' as const,
  },
];

const CHANGE_VALUES: ChangeKind[] = ['Coste', 'Fuerza', 'Habilidad', 'Redacción'];
const SORT_VALUES: ReworkSort[] = ['az', 'za', 'changes'];

function parseFormatParam(value: string | null): CollectionFormat {
  return value === CollectionFormat.FURIA_EXTENDIDO ? CollectionFormat.FURIA_EXTENDIDO : CollectionFormat.PRIMER_BLOQUE;
}

function filtersFromParams(params: URLSearchParams): ReworkFilterParams {
  const change = params.get('change') as ChangeKind | null;
  const sort = params.get('sort') as ReworkSort | null;
  return {
    q: params.get('q'),
    type: params.get('type'),
    edition: params.get('ed'),
    change: change && CHANGE_VALUES.includes(change) ? change : null,
    sort: sort && SORT_VALUES.includes(sort) ? sort : 'az',
  };
}

const ReworkPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedFormat = parseFormatParam(searchParams.get('format'));
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams]);

  const [allCards, setAllCards] = useState<CollectionCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCard, setSelectedCard] = useState<CollectionCard | null>(null);
  const [counts, setCounts] = useState<Partial<Record<CollectionFormat, number>>>({});
  const [displayCount, setDisplayCount] = useState({ visible: 0, total: 0 });
  const { isAdmin } = useIsAdmin();
  const [editorOpen, setEditorOpen] = useState(false);
  // The editor changes the loaded cards in place: a new array rebuilds the groups.
  const handleReworksChanged = useCallback(() => setAllCards((prev) => [...prev]), []);
  const closeEditor = useCallback(() => setEditorOpen(false), []);

  const { allGroups, filteredGroups, editions } = useReworkGroups(allCards, filters);

  useScrollRestore(!loading);

  // Always land on a format: Primer Bloque unless the link says otherwise.
  useEffect(() => {
    if (searchParams.get('format') !== selectedFormat) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('format', selectedFormat);
        return next;
      }, { replace: true });
    }
  }, [searchParams, selectedFormat, setSearchParams]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadCollectionCards(selectedFormat)
      .then((data) => {
        if (cancelled) return;
        setAllCards(data.data.CardCatalog.cards);
      })
      .catch((err) => {
        console.error('Error loading reworks:', err);
        if (!cancelled) setAllCards([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedFormat]);

  useEffect(() => {
    if (loading) return;
    setCounts((prev) => ({ ...prev, [selectedFormat]: allGroups.length }));
  }, [loading, allGroups.length, selectedFormat]);

  // The other format's count, fetched once the page is idle.
  useEffect(() => {
    if (loading) return undefined;
    const other = FORMATS.find((entry) => entry.format !== selectedFormat)?.format;
    if (!other || counts[other] !== undefined) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      loadCollectionCards(other)
        .then((data) => {
          if (!cancelled) setCounts((prev) => ({ ...prev, [other]: buildReworkGroups(data.data.CardCatalog.cards).length }));
        })
        .catch(() => undefined);
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loading, selectedFormat, counts]);

  const handleFormatChange = (format: CollectionFormat) => {
    if (format === selectedFormat) return;
    setSearchParams(() => {
      const next = new URLSearchParams();
      next.set('format', format);
      return next;
    }, { replace: true });
  };

  const handleFilterChange = (params: ReworkFilterParams) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      const put = (key: string, value: string | null) => (value ? next.set(key, value) : next.delete(key));
      put('q', params.q);
      put('type', params.type);
      put('ed', params.edition);
      put('change', params.change);
      put('sort', params.sort === 'az' ? null : params.sort);
      return next;
    }, { replace: true });
  };

  const cardsById = useMemo(() => new Map(allCards.map((card) => [card.id, card])), [allCards]);

  const handleViewCard = (card: CollectionCard) => {
    setSelectedCard(cardsById.get(card.id) ?? card);
  };

  const handleDisplayCountChange = useCallback((visible: number, total: number) => {
    setDisplayCount({ visible, total });
  }, []);

  const current = FORMATS.find((entry) => entry.format === selectedFormat) ?? FORMATS[0];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleRow}>
          <h1>Reworks</h1>
          {isAdmin && (
            <button type="button" className={styles.editButton} onClick={() => setEditorOpen(true)} disabled={loading}>
              <FaPen aria-hidden="true" /> Editar reworks
            </button>
          )}
        </div>
        <p className={styles.wideOnly}>Compara la versión antigua de cada carta con su rework y ve de un vistazo qué cambió: coste, fuerza o habilidad.</p>
        <p className={styles.narrowOnly}>Qué cambió entre la carta antigua y su rework.</p>
      </header>

      <div role="tablist" aria-label="Formato" className={styles.formats}>
        {FORMATS.map((entry) => {
          const active = entry.format === selectedFormat;
          const count = counts[entry.format];
          return (
            <button
              key={entry.format}
              type="button"
              role="tab"
              aria-selected={active}
              className={`${styles.formatCard} ${entry.tone === 'pb' ? styles.formatPb : styles.formatFx} ${active ? styles.formatOn : ''}`}
              onClick={() => handleFormatChange(entry.format)}
            >
              <img src={entry.art} alt="" aria-hidden="true" className={styles.formatArt} />
              <span className={styles.formatTag}>
                {entry.tag}{count !== undefined ? ` · ${count} reworks` : ''}
              </span>
              <span className={styles.formatName}>
                <span className={styles.wideOnly}>{entry.name}</span>
                <span className={styles.narrowOnly}>{entry.short}</span>
              </span>
            </button>
          );
        })}
      </div>

      <ReworkFilters
        value={filters}
        onChange={handleFilterChange}
        editions={editions}
        resultCount={filteredGroups.length}
      />

      {loading ? (
        <div className={styles.state}>Cargando reworks…</div>
      ) : (
        <>
          <div className={styles.summary}>
            <span className={styles.wideOnly}>
              Mostrando <b>{displayCount.visible}</b> de {displayCount.total} cartas con rework
            </span>
            <span className={styles.narrowOnly}>
              {filteredGroups.length} cartas con rework · {current.short}
            </span>
            <p className={styles.legend}>
              <span>Texto <del>quitado</del></span>
              <span>Texto <ins>nuevo</ins></span>
              <span><b className={styles.better}>Verde</b> = mejoró · <b className={styles.worse}>rojo</b> = empeoró</span>
            </p>
          </div>

          <ReworkComparisonList
            groups={filteredGroups}
            onViewCard={handleViewCard}
            onDisplayCountChange={handleDisplayCountChange}
          />
        </>
      )}

      <CardDetailModal card={selectedCard} onClose={() => setSelectedCard(null)} />

      {editorOpen && (
        <ReworkEditor
          format={selectedFormat}
          formatName={current.name}
          cards={allCards}
          initialQuery={filters.q ?? ''}
          onClose={closeEditor}
          onChanged={handleReworksChanged}
        />
      )}
    </div>
  );
};

export default ReworkPage;
