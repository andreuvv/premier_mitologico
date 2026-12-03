import { FaChevronDown } from 'react-icons/fa';
import styles from '../PlayersPage.module.css';
import { getRaceRows, type PlayerTournamentData } from './playerStats';

interface PlayerTournamentCardProps {
  tournament: PlayerTournamentData;
  expanded: boolean;
  onToggle: () => void;
}

const shortMonth = (month: string) => {
  const clean = month.trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1, 3).toLowerCase() : '';
};

const formatChips = (format?: string | null): Array<'PB' | 'FX'> => {
  if (format === 'PB') return ['PB'];
  if (format === 'FX' || format === 'BF') return ['FX'];
  return ['PB', 'FX'];
};

/** One tournament of the player's history: position, races, record and points; details when expanded. */
export default function PlayerTournamentCard({ tournament, expanded, onToggle }: PlayerTournamentCardProps) {
  const standing = tournament.standing;
  const pos = standing?.final_position;
  const races = Array.from(new Set(
    [tournament.races?.race_libre ?? tournament.races?.race_pb, tournament.races?.race_edition_vcr ?? tournament.races?.race_bf]
      .filter((race): race is string => Boolean(race)),
  ));
  const meta = [`${shortMonth(tournament.month)} ${tournament.year}`, ...races].join(' · ');
  const posClass = pos === 1 ? styles.histPosGold : pos === 2 ? styles.histPosSilver : pos === 3 ? styles.histPosBronze : '';

  return (
    <div className={styles.histCard}>
      <button type="button" className={styles.histRow} onClick={onToggle} aria-expanded={expanded}>
        <span
          className={`${styles.histPos} ${posClass}`}
          aria-label={pos ? `Puesto ${pos}${tournament.playerCount ? ` de ${tournament.playerCount}` : ''}` : 'Sin puesto'}
        >
          {pos ? `${pos}º` : '–'}
          {pos && tournament.playerCount ? <small className={styles.histOf}>de {tournament.playerCount}</small> : null}
        </span>
        <span className={styles.histText}>
          <span className={styles.histName}>{tournament.tournamentName}</span>
          <span className={styles.histMeta}>{meta}</span>
        </span>
        <span className={styles.histChips}>
          {formatChips(tournament.format).map((chip) => (
            <span key={chip} className={chip === 'PB' ? styles.histChipPb : styles.histChipFx}>{chip}</span>
          ))}
        </span>
        {standing && (
          <>
            <span className={styles.histRecord} title="Ganadas - empatadas - perdidas">
              {standing.wins}-{standing.ties}-{standing.losses}
            </span>
            <span className={styles.histPoints}>{standing.points} pts</span>
          </>
        )}
        <FaChevronDown className={`${styles.histChevron} ${expanded ? styles.histChevronOpen : ''}`} aria-hidden="true" />
      </button>

      {expanded && (
        <dl className={styles.histDetails}>
          {standing && (
            <>
              <div><dt>Récord (rondas)</dt><dd>{standing.wins}G · {standing.ties}E · {standing.losses}P</dd></div>
              <div><dt>Partidas ganadas</dt><dd>{standing.total_points_scored}</dd></div>
            </>
          )}
          {tournament.races && getRaceRows(tournament).map((row) => (
            <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>
          ))}
        </dl>
      )}
    </div>
  );
}
