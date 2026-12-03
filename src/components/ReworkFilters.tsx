import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaChevronDown, FaSearch, FaSlidersH, FaTimes } from 'react-icons/fa';
import type { ReworkFilterParams, ReworkSort } from '../hooks/useReworkGroups';
import type { ChangeKind } from '../utils/textDiff';
import styles from './ReworkFilters.module.css';

export type { ReworkFilterParams } from '../hooks/useReworkGroups';

const CARD_TYPES: Array<{ value: string; label: string }> = [
  { value: 'Aliado', label: 'Aliado' },
  { value: 'Arma', label: 'Arma' },
  { value: 'Totem', label: 'Tótem' },
  { value: 'Talisman', label: 'Talismán' },
  { value: 'Oro', label: 'Oro' },
];

const CHANGES: ChangeKind[] = ['Coste', 'Fuerza', 'Habilidad', 'Redacción'];

const SORTS: Array<{ value: ReworkSort; label: string }> = [
  { value: 'az', label: 'A–Z' },
  { value: 'za', label: 'Z–A' },
  { value: 'changes', label: 'Más cambios' },
];

interface ReworkFiltersProps {
  value: ReworkFilterParams;
  onChange: (params: ReworkFilterParams) => void;
  editions: string[];
  /** Cards that match the current filters, shown on the sheet's button. */
  resultCount: number;
}

export default function ReworkFilters({ value, onChange, editions, resultCount }: ReworkFiltersProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const set = (patch: Partial<ReworkFilterParams>) => onChange({ ...value, ...patch });
  const activeCount = [value.type, value.edition, value.change].filter(Boolean).length;

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [sheetOpen]);

  const search = (
    <label className={styles.search}>
      <FaSearch aria-hidden="true" className={styles.searchIcon} />
      <input
        type="search"
        placeholder="Nombre o código"
        aria-label="Buscar rework por nombre o código"
        value={value.q ?? ''}
        onChange={(event) => set({ q: event.target.value || null })}
      />
    </label>
  );

  const editionSelect = (id: string, compact: boolean) => (
    <label className={compact ? styles.selectBox : styles.selectWide} htmlFor={id}>
      {compact && <span className={styles.selectLabel}>Edición</span>}
      <select id={id} value={value.edition ?? ''} onChange={(event) => set({ edition: event.target.value || null })}>
        <option value="">{compact ? 'Todas' : 'Todas las ediciones'}</option>
        {editions.map((edition) => <option key={edition} value={edition}>{edition}</option>)}
      </select>
      <FaChevronDown aria-hidden="true" className={styles.selectChevron} />
    </label>
  );

  return (
    <>
      {/* Wide screens: the whole panel */}
      <section className={styles.panel} aria-label="Filtros">
        <div className={styles.row}>
          {search}
          {editionSelect('rework-edition', true)}
          <label className={styles.selectBox} htmlFor="rework-sort">
            <span className={styles.selectLabel}>Ordenar</span>
            <select id="rework-sort" value={value.sort} onChange={(event) => set({ sort: event.target.value as ReworkSort })}>
              {SORTS.map((sort) => <option key={sort.value} value={sort.value}>{sort.label}</option>)}
            </select>
            <FaChevronDown aria-hidden="true" className={styles.selectChevron} />
          </label>
        </div>
        <div className={styles.groups}>
          <div role="group" aria-label="Tipo" className={styles.chips}>
            <span className={styles.groupLabel}>Tipo</span>
            {CARD_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                aria-pressed={value.type === type.value}
                className={value.type === type.value ? `${styles.chip} ${styles.chipOn}` : styles.chip}
                onClick={() => set({ type: value.type === type.value ? null : type.value })}
              >
                {type.label}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Qué cambió" className={styles.chips}>
            <span className={styles.groupLabel}>Qué cambió</span>
            {CHANGES.map((change) => (
              <button
                key={change}
                type="button"
                aria-pressed={value.change === change}
                className={value.change === change ? `${styles.chip} ${styles.chipOn}` : styles.chip}
                onClick={() => set({ change: value.change === change ? null : change })}
              >
                {change}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Phones: search + Filtros button, the rest in a sheet */}
      <div className={styles.mobileBar}>
        {search}
        <button type="button" className={styles.filtersButton} onClick={() => setSheetOpen(true)} aria-haspopup="dialog">
          <FaSlidersH aria-hidden="true" />
          Filtros
          {activeCount > 0 && <span className={styles.filtersBadge}>{activeCount}</span>}
        </button>
      </div>

      {sheetOpen && createPortal(
        <div className={styles.backdrop} onClick={() => setSheetOpen(false)}>
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rework-sheet-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.sheetHead}>
              <h2 id="rework-sheet-title">Filtrar reworks</h2>
              <button type="button" className={styles.closeButton} onClick={() => setSheetOpen(false)} aria-label="Cerrar filtros">
                <FaTimes aria-hidden="true" />
              </button>
            </div>

            <span className={styles.groupLabel}>Qué cambió</span>
            <div className={styles.sheetGrid}>
              {CHANGES.map((change) => (
                <button
                  key={change}
                  type="button"
                  aria-pressed={value.change === change}
                  className={value.change === change ? `${styles.sheetOption} ${styles.sheetOptionOn}` : styles.sheetOption}
                  onClick={() => set({ change: value.change === change ? null : change })}
                >
                  {change}
                </button>
              ))}
            </div>

            <span className={styles.groupLabel}>Tipo</span>
            <div className={styles.sheetGrid}>
              {CARD_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  aria-pressed={value.type === type.value}
                  className={value.type === type.value ? `${styles.sheetOption} ${styles.sheetOptionOn}` : styles.sheetOption}
                  onClick={() => set({ type: value.type === type.value ? null : type.value })}
                >
                  {type.label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={!value.type}
                className={!value.type ? `${styles.sheetOption} ${styles.sheetOptionOn}` : styles.sheetOption}
                onClick={() => set({ type: null })}
              >
                Todos
              </button>
            </div>

            <span className={styles.groupLabel}>Edición</span>
            {editionSelect('rework-edition-sheet', false)}

            <div className={styles.sheetActions}>
              <button
                type="button"
                className={styles.clearButton}
                onClick={() => onChange({ ...value, type: null, edition: null, change: null })}
              >
                Limpiar
              </button>
              <button type="button" className={styles.applyButton} onClick={() => setSheetOpen(false)}>
                Ver {resultCount} {resultCount === 1 ? 'rework' : 'reworks'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
