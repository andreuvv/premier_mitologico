import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FaChevronDown, FaSearch, FaSlidersH, FaTimes } from 'react-icons/fa';
import { CollectionCard } from '../../types/collection';
import { sameEdition } from '../../utils/editionName';
import BrowserCardItem from './BrowserCardItem';
import { CardBrowserFilters } from './useCardBrowserFilters';
import { DECK_SIZE, DeckTarget, OroFilter, TYPE_TABS } from './deckEditorUtils';
import styles from './DeckEditor.module.css';

interface CardBrowserProps {
  filters: CardBrowserFilters;
  showEditionBrowserFilter: boolean;
  formatLabel: string;
  race: string;
  hasUser: boolean;
  target: DeckTarget;
  onTargetChange: (target: DeckTarget) => void;
  deckCards: Record<number, number>;
  sideDeck: Record<number, number>;
  totalDeckCount: number;
  totalSideCount: number;
  sideMax: number;
  getGroupCount: (card: CollectionCard) => number;
  getHardMax: (card: CollectionCard) => number;
  canAddToMain: (card: CollectionCard) => boolean;
  canAddToSide: (card: CollectionCard) => boolean;
  isInCollection: (card: CollectionCard) => boolean;
  onSelectCard: (card: CollectionCard) => void;
  onAdd: (card: CollectionCard) => void;
  onRemove: (cardId: number) => void;
}

const TYPE_DOT: Record<string, string> = {
  Aliado: styles.dotAliado,
  Talisman: styles.dotTalisman,
  Totem: styles.dotTotem,
  Arma: styles.dotArma,
  Oro: styles.dotOro,
};

function Select({ label, value, onChange, children, wide }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={wide ? `${styles.select} ${styles.selectWide}` : styles.select}>
      <span className={styles.selectLabel}>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
      <FaChevronDown aria-hidden="true" className={styles.selectChevron} />
    </label>
  );
}

/** Page numbers around the current one: 1 2 3 4 … 28 */
function pageList(page: number, total: number): Array<number | 'gap'> {
  const pages = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= total - 2) [total - 1, total - 2, total - 3].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((p, index) => {
    if (index > 0 && p - sorted[index - 1] > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

export default function CardBrowser({
  filters, showEditionBrowserFilter, formatLabel, race, hasUser, target, onTargetChange,
  deckCards, sideDeck, totalDeckCount, totalSideCount, sideMax,
  getGroupCount, getHardMax, canAddToMain, canAddToSide, isInCollection,
  onSelectCard, onAdd, onRemove,
}: CardBrowserProps) {
  const {
    search, setSearch, editionFilter, setEditionFilter, typeFilter, selectType,
    oroFilter, setOroFilter, frequencyFilter, setFrequencyFilter, costFilter, setCostFilter,
    attackFilter, setAttackFilter, onlyOwned, setOnlyOwned, page, setPage, totalPages, filteredCards, paginatedCards,
    browserEditionOptions, costOptions, frequencyOptions, attackOptions,
  } = filters;
  const [sheetOpen, setSheetOpen] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const activeFilters = [editionFilter, frequencyFilter, costFilter, attackFilter, oroFilter !== 'all' ? oroFilter : '', onlyOwned ? 'own' : '']
    .filter(Boolean).length;

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpen]);

  const goTo = (next: number) => {
    setPage(Math.min(totalPages, Math.max(1, next)));
    topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const selects = (wide: boolean) => (
    <>
      {showEditionBrowserFilter && (
        <Select
          label="Edición"
          wide={wide}
          value={browserEditionOptions.find((option) => sameEdition(option, editionFilter)) ?? editionFilter}
          onChange={setEditionFilter}
        >
          <option value="">Todas</option>
          {browserEditionOptions.map((edition) => <option key={edition} value={edition}>{edition}</option>)}
        </Select>
      )}
      {typeFilter === 'Oro' && (
        <Select label="Oros" wide={wide} value={oroFilter} onChange={(value) => setOroFilter(value as OroFilter)}>
          <option value="all">Todos</option>
          <option value="with">Con habilidad</option>
          <option value="without">Sin habilidad</option>
        </Select>
      )}
      <Select label="Frecuencia" wide={wide} value={frequencyFilter} onChange={setFrequencyFilter}>
        <option value="">Todas</option>
        {frequencyOptions.map((f) => <option key={f} value={f}>{f}</option>)}
      </Select>
      <Select label="Coste" wide={wide} value={costFilter} onChange={setCostFilter}>
        <option value="">Todos</option>
        {costOptions.map((c) => <option key={c} value={c}>{c}</option>)}
      </Select>
      <Select label="Fuerza" wide={wide} value={attackFilter} onChange={setAttackFilter}>
        <option value="">Todas</option>
        {attackOptions.map((a) => <option key={a} value={a}>{a}</option>)}
      </Select>
      {hasUser && (
        <button type="button" role="switch" aria-checked={onlyOwned} className={styles.switch} onClick={() => setOnlyOwned(!onlyOwned)}>
          <span className={onlyOwned ? `${styles.switchTrack} ${styles.switchOn}` : styles.switchTrack} aria-hidden="true">
            <span className={styles.switchThumb} />
          </span>
          Solo de mi carpeta
        </button>
      )}
    </>
  );

  return (
    <div className={styles.browser} ref={topRef}>
      <div className={styles.browserTop}>
        <label className={styles.search}>
          <FaSearch aria-hidden="true" className={styles.searchIcon} />
          <input
            type="search"
            placeholder="Buscar cartas por nombre"
            aria-label="Buscar cartas por nombre o código"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <button
          type="button"
          className={styles.filtersButton}
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
        >
          <FaSlidersH aria-hidden="true" /> Filtros
          {activeFilters > 0 && <span className={styles.filtersBadge}>{activeFilters}</span>}
        </button>
        <div role="group" aria-label="Agregar a" className={styles.targetSwitch}>
          <button
            type="button"
            aria-pressed={target === 'main'}
            className={target === 'main' ? `${styles.targetOption} ${styles.targetOn}` : styles.targetOption}
            onClick={() => onTargetChange('main')}
          >
            Mazo principal <span className={styles.targetCount}>{totalDeckCount}/{DECK_SIZE}</span>
          </button>
          <button
            type="button"
            aria-pressed={target === 'side'}
            className={target === 'side' ? `${styles.targetOption} ${styles.targetOn}` : styles.targetOption}
            onClick={() => onTargetChange('side')}
          >
            Sidedeck <span className={styles.targetCount}>{totalSideCount}/{sideMax}</span>
          </button>
        </div>
      </div>

      <div role="group" aria-label="Tipo de carta" className={styles.typeChips}>
        {TYPE_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={typeFilter === tab.value}
            className={typeFilter === tab.value ? `${styles.typeChip} ${styles.typeChipOn}` : styles.typeChip}
            onClick={() => selectType(tab.value)}
          >
            {tab.value && <span className={`${styles.dot} ${TYPE_DOT[tab.value] ?? ''}`} aria-hidden="true" />}
            {tab.label}
          </button>
        ))}
      </div>

      <div className={styles.selectRow}>{selects(false)}</div>

      <div className={styles.browserSummary}>
        <span>
          {filteredCards.length.toLocaleString('es-CL')} cartas legales en {formatLabel}
          {race ? ` · raza ${race} primero` : ''}
        </span>
        <span className={styles.wideOnly}>Página <b>{page}</b> de {totalPages}</span>
      </div>

      {filteredCards.length === 0 ? (
        <p className={styles.browserEmpty}>No hay cartas con estos filtros.</p>
      ) : (
        <ul className={styles.browserGrid}>
          {paginatedCards.map((card) => (
            <BrowserCardItem
              key={card.id}
              card={card}
              target={target}
              mainCount={deckCards[card.id] ?? 0}
              sideCount={sideDeck[card.id] ?? 0}
              groupCount={getGroupCount(card)}
              hardMax={getHardMax(card)}
              canAddMore={target === 'side' ? canAddToSide(card) : canAddToMain(card)}
              isInCollection={isInCollection(card)}
              onSelect={onSelectCard}
              onAdd={onAdd}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav aria-label="Páginas" className={styles.pager}>
          <div className={styles.pagerNumbers}>
            {pageList(page, totalPages).map((item, index) => (
              item === 'gap'
                ? <span key={`gap-${index}`} className={styles.pagerGap} aria-hidden="true">…</span>
                : (
                  <button
                    key={item}
                    type="button"
                    aria-current={item === page ? 'page' : undefined}
                    className={item === page ? `${styles.pageButton} ${styles.pageButtonOn}` : styles.pageButton}
                    onClick={() => goTo(item)}
                  >
                    {item}
                  </button>
                )
            ))}
          </div>
          <div className={styles.pagerSimple}>
            <button type="button" className={styles.pagerStep} onClick={() => goTo(page - 1)} disabled={page === 1}>← Anterior</button>
            <span>{page} de {totalPages}</span>
            <button type="button" className={styles.pagerStep} onClick={() => goTo(page + 1)} disabled={page === totalPages}>Siguiente →</button>
          </div>
        </nav>
      )}

      {sheetOpen && (
        <div className={styles.sheetBackdrop} onClick={() => setSheetOpen(false)}>
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="browser-filters-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.sheetHead}>
              <h2 id="browser-filters-title">Filtrar cartas</h2>
              <button type="button" className={styles.iconButtonPlain} onClick={() => setSheetOpen(false)} aria-label="Cerrar">
                <FaTimes aria-hidden="true" />
              </button>
            </div>
            <div className={styles.sheetSelects}>{selects(true)}</div>
            <div className={styles.sheetActions}>
              <button
                type="button"
                className={styles.ghostButton}
                onClick={() => {
                  setEditionFilter('');
                  setFrequencyFilter('');
                  setCostFilter('');
                  setAttackFilter('');
                  setOroFilter('all');
                  setOnlyOwned(false);
                }}
              >
                Limpiar
              </button>
              <button type="button" className={styles.saveButton} onClick={() => setSheetOpen(false)}>
                Ver {filteredCards.length.toLocaleString('es-CL')} cartas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
