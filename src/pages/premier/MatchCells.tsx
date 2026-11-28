import { FaPen } from 'react-icons/fa';
import type { APIFixtureResponse, APIMatchDetail } from '../../services/fixtureAPI';
import styles from '../PremierTournamentPage.module.css';
import type { MatchReport } from './useMatchReport';
import { playerInitial, pointsBeforeRound } from './premierUtils';

interface DuelistProps {
  playerId: number;
  name: string;
  roundNumber: number;
  side: 'left' | 'right';
  fixture: APIFixtureResponse | null;
  avatars: Map<number, string>;
}

/** Player name, avatar and the points they had before this round. */
export function Duelist({ playerId, name, roundNumber, side, fixture, avatars }: DuelistProps) {
  const avatar = avatars.get(playerId);
  const points = fixture ? pointsBeforeRound(fixture, playerId, roundNumber) : 0;
  const picture = avatar
    ? <img src={avatar} alt="" className={styles.duelistAvatar} />
    : <span className={styles.duelistFallback}>{playerInitial(name)}</span>;
  return (
    <div className={`${styles.duelist} ${side === 'left' ? styles.duelistLeft : styles.duelistRight}`}>
      {side === 'right' && picture}
      <span className={styles.duelistMeta}>
        <span className={styles.duelistName}>{name}</span>
        <span className={styles.enteringPoints}>{points} pts</span>
      </span>
      {side === 'left' && picture}
    </div>
  );
}

interface MatchReportControlProps {
  match: APIMatchDetail;
  canReport: boolean;
  report: MatchReport;
}

/** "Reportar" (or "Corregir" once played) for the admin and score reporters; opens the report dialog. */
export function MatchReportControl({ match, canReport, report }: MatchReportControlProps) {
  if (!canReport || match.player2_id === null) return null;
  return (
    <button
      type="button"
      className={styles.reportButton}
      onClick={() => report.open(match)}
      aria-label={`${match.completed ? 'Corregir' : 'Reportar'} resultado de ${match.player1_name} contra ${match.player2_name}`}
    >
      <FaPen className={styles.reportIcon} aria-hidden />
      <span className={styles.reportLabel}>{match.completed ? 'Corregir' : 'Reportar'}</span>
    </button>
  );
}
