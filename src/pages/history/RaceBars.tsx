import styles from './RaceBars.module.css';

interface RaceBarsProps {
  title: string;
  /** Players that used each race. */
  counts?: Record<string, number>;
  /** Percentage of rounds won with each race (0–100). */
  winrates?: Record<string, number>;
}

/** "Razas en este torneo": one bar per race with its winrate and how many players used it. */
export default function RaceBars({ title, counts = {}, winrates = {} }: RaceBarsProps) {
  const races = Array.from(new Set([...Object.keys(winrates), ...Object.keys(counts).filter((race) => counts[race] > 0)]));
  const rows = races
    .map((race) => ({ race, winrate: winrates[race], count: counts[race] ?? 0 }))
    .sort((a, b) => (b.winrate ?? -1) - (a.winrate ?? -1) || b.count - a.count || a.race.localeCompare(b.race, 'es'));

  return (
    <section className={styles.panel} aria-label={title}>
      <div className={styles.head}>
        <h3>{title}</h3>
        <span>% de rondas ganadas · jugadores que la usaron</span>
      </div>
      {rows.length === 0 ? (
        <p className={styles.empty}>No hay razas registradas.</p>
      ) : (
        <ul className={styles.rows}>
          {rows.map(({ race, winrate, count }) => (
            <li key={race} className={styles.row}>
              <span className={styles.race}>{race}</span>
              <span className={styles.track} aria-hidden="true">
                <span className={styles.fill} style={{ width: `${Math.max(0, Math.min(100, winrate ?? 0))}%` }} />
              </span>
              <span className={styles.value}>
                {winrate === undefined ? '–' : `${Math.round(winrate)}%`} · {count} {count === 1 ? 'jug.' : 'jug.'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
