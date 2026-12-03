import type { ReactNode } from 'react';
import { FaChevronDown } from 'react-icons/fa';
import type { DeckFilters } from './useDeckFilters';
import type { FormatFilter, SubformatFilter } from './deckHomeUtils';
import styles from './DeckHome.module.css';

interface DeckFiltersBarProps {
  filters: DeckFilters;
  /** Decks per format in the current list, for the chip labels. */
  counts: { pb: number; fx: number };
  /** Extra controls after the race select (the sort). */
  children?: ReactNode;
}

interface SelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}

export function FilterSelect({ label, value, onChange, children }: SelectProps) {
  return (
    <label className={styles.select}>
      <span className={styles.selectLabel}>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
      <FaChevronDown aria-hidden="true" className={styles.selectChevron} />
    </label>
  );
}

/** Format chips plus subformat and race selects. */
export default function DeckFiltersBar({ filters, counts, children }: DeckFiltersBarProps) {
  const {
    formatFilter, changeFormatFilter, subformatFilter, setSubformatFilter,
    raceFilter, setRaceFilter, visibleSubformats, visibleRaces,
  } = filters;
  const chips: { value: FormatFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'pb', label: `Primer Bloque · ${counts.pb}` },
    { value: 'fx', label: `Furia Extendido · ${counts.fx}` },
  ];
  return (
    <section className={styles.filters} aria-label="Filtros">
      <div role="group" aria-label="Formato" className={styles.chips}>
        {chips.map((chip) => (
          <button
            key={chip.value}
            type="button"
            aria-pressed={formatFilter === chip.value}
            className={formatFilter === chip.value ? `${styles.chip} ${styles.chipOn}` : styles.chip}
            onClick={() => changeFormatFilter(chip.value)}
          >
            {chip.label}
          </button>
        ))}
      </div>
      <div className={styles.selects}>
        <FilterSelect label="Subformato" value={subformatFilter} onChange={(value) => setSubformatFilter(value as SubformatFilter)}>
          <option value="all">Todos</option>
          {visibleSubformats.map((sf) => <option key={sf.value} value={sf.value}>{sf.label}</option>)}
        </FilterSelect>
        <FilterSelect label="Raza" value={raceFilter} onChange={setRaceFilter}>
          <option value="">Todas</option>
          {visibleRaces.map((race) => <option key={race} value={race}>{race}</option>)}
        </FilterSelect>
        {children}
      </div>
    </section>
  );
}
