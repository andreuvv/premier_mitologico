import { FaPen } from 'react-icons/fa';
import PlayerAvatar from '../../components/PlayerAvatar';
import type { APIFixtureResponse, APIFixtureRound, APIMatchDetail, APIStanding } from '../../services/fixtureAPI';
import type { SwissRecord } from '../../utils/swissStandings';
import styles from './LiveTournament.module.css';
import LiveStandingsTable from './LiveStandingsTable';
import { roundLabel, roundTone, tiebreakNote } from './liveUtils';
import type { MatchReport } from './useMatchReport';
import { pointsBeforeRound } from './premierUtils';

interface FixtureTabProps {
  fixtureData: APIFixtureResponse | null;
  loading: boolean;
  error: string | null;
  selectedRound: number;
  onSelectRound: (round: number) => void;
  avatars: Map<number, string>;
  canReport: boolean;
  report: MatchReport;
  standings: APIStanding[];
  stats: Map<number, SwissRecord>;
  playoffWinners: Set<number>;
  /** Race the player registered for the subformat of this round, if any. */
  raceFor?: (playerId: number, round: APIFixtureRound) => string | null;
}

interface SideProps {
  match: APIMatchDetail;
  side: 1 | 2;
  fixture: APIFixtureResponse;
  avatars: Map<number, string>;
  race: string | null;
}

export function MatchSide({ match, side, fixture, avatars, race }: SideProps) {
  const id = side === 1 ? match.player1_id : (match.player2_id as number);
  const name = side === 1 ? match.player1_name : match.player2_name;
  const own = side === 1 ? match.score1 : match.score2;
  const other = side === 1 ? match.score2 : match.score1;
  const decided = match.completed && own !== null && other !== null;
  const won = decided && (own as number) > (other as number);
  const lost = decided && (own as number) < (other as number);
  const points = pointsBeforeRound(fixture, id, match.round_number);
  return (
    <div className={`${styles.side} ${side === 2 ? styles.sideRight : ''}`}>
      <PlayerAvatar name={name} url={avatars.get(id)} size={38} highlight={won} />
      <div className={styles.sideText}>
        <div className={styles.sideNameRow}>
          <span className={`${styles.sideName} ${lost ? styles.sideLost : ''}`}>{name}</span>
          {won && <span className={styles.winChip}>GANA</span>}
        </div>
        <span className={styles.sideMeta}>{race ?? `${points} pts`}</span>
      </div>
    </div>
  );
}

export default function FixtureTab({
  fixtureData,
  loading,
  error,
  selectedRound,
  onSelectRound,
  avatars,
  canReport,
  report,
  standings,
  stats,
  playoffWinners,
  raceFor,
}: FixtureTabProps) {
  if (loading) return <div className={styles.state}>Cargando emparejamiento…</div>;
  if (error) return <div className={styles.stateError}>{error}</div>;
  if (!fixtureData || fixtureData.rounds.length === 0) {
    return <div className={styles.state}>No hay emparejamiento disponible aún.</div>;
  }

  const rounds = fixtureData.rounds;
  const currentRound = rounds.find((r) => r.number === selectedRound) ?? rounds[rounds.length - 1];
  const legend = Array.from(
    new Map(rounds.map((round) => [roundLabel(round), roundTone(round)])).entries(),
  );
  const tables = currentRound.matches.filter((m) => m.player2_id !== null);
  const byes = currentRound.matches.filter((m) => m.player2_id === null);
  const reported = tables.filter((m) => m.completed).length;
  const note = tiebreakNote(standings, stats, playoffWinners);

  return (
    <div className={styles.fixture}>
      <div className={styles.roundBar}>
        <div className={styles.roundPills} role="group" aria-label="Rondas">
          {rounds.map((round) => {
            const active = round.number === currentRound.number;
            return (
              <button
                key={round.number}
                type="button"
                aria-pressed={active}
                className={active ? `${styles.roundPill} ${styles.roundPillOn}` : styles.roundPill}
                onClick={() => onSelectRound(round.number)}
                title={`Ronda ${round.number} · ${roundLabel(round)}`}
              >
                <span className={`${styles.dot} ${roundTone(round) === 'libre' ? styles.dotLibre : styles.dotOther}`} aria-hidden="true" />
                R{round.number}
              </button>
            );
          })}
        </div>
        <span className={styles.legend}>
          {legend.map(([label, tone]) => (
            <span key={label}>
              <span className={`${styles.dot} ${tone === 'libre' ? styles.dotLibre : styles.dotOther}`} aria-hidden="true" />
              {label}
            </span>
          ))}
        </span>
      </div>

      <div className={styles.columns}>
        <section className={styles.roundSection} aria-labelledby="ronda-actual">
          <div className={styles.roundHeading}>
            <h2 id="ronda-actual">Ronda {currentRound.number}</h2>
            <span className={roundTone(currentRound) === 'libre' ? styles.toneLibre : styles.toneOther}>{roundLabel(currentRound)}</span>
            <span className={styles.roundCount}>
              <span className={styles.wideOnly}>· {reported} de {tables.length} mesas reportadas</span>
              <span className={styles.narrowOnly}>· {reported}/{tables.length} reportadas</span>
            </span>
          </div>

          <ol className={styles.matches}>
            {tables.map((match, index) => {
              const status = !match.completed ? 'Pendiente' : match.score1 === match.score2 ? 'Empate' : 'Reportado';
              return (
                <li key={match.id} className={styles.match}>
                  <div className={styles.matchHead}>
                    <span>Mesa {index + 1}</span>
                    <span className={styles.matchHeadRight}>
                      {canReport && (
                        <button
                          type="button"
                          className={styles.reportLink}
                          onClick={() => report.open(match)}
                          aria-label={`${match.completed ? 'Corregir' : 'Reportar'} resultado de ${match.player1_name} contra ${match.player2_name}`}
                        >
                          <FaPen aria-hidden="true" />
                          {match.completed ? 'Corregir' : 'Reportar'}
                        </button>
                      )}
                      <span className={match.completed ? styles.statusDone : styles.statusPending}>{status}</span>
                    </span>
                  </div>
                  <div className={styles.matchBody}>
                    <MatchSide match={match} side={1} fixture={fixtureData} avatars={avatars} race={raceFor?.(match.player1_id, currentRound) ?? null} />
                    {match.completed && match.score1 !== null && match.score2 !== null ? (
                      <div className={styles.score} aria-label={`Resultado ${match.score1} a ${match.score2}`}>
                        <span>{match.score1}</span>
                        <span className={styles.scoreDash}>–</span>
                        <span>{match.score2}</span>
                      </div>
                    ) : (
                      <div className={`${styles.score} ${styles.scorePending}`}>vs</div>
                    )}
                    <MatchSide match={match} side={2} fixture={fixtureData} avatars={avatars} race={match.player2_id !== null ? raceFor?.(match.player2_id, currentRound) ?? null : null} />
                  </div>
                </li>
              );
            })}
            {byes.map((match) => (
              <li key={match.id} className={styles.bye}>
                <PlayerAvatar name={match.player1_name} url={avatars.get(match.player1_id)} size={40} highlight />
                <span className={styles.byeName}>{match.player1_name}</span>
                <span className={styles.byeText}>
                  BYE · gana 2-0<span className={styles.wideOnly}> automáticamente</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        {standings.length > 0 && (
          <section className={styles.panel} aria-labelledby="tabla-lateral">
            <div className={styles.panelHead}>
              <h2 id="tabla-lateral">Tabla</h2>
              <span className={styles.wideOnly}>Puntos › OMW › PGW › OGW</span>
            </div>
            <LiveStandingsTable standings={standings} stats={stats} avatars={avatars} playoffWinners={playoffWinners} />
            <p className={styles.panelNote}>
              <span className={styles.wideOnly}>{note ?? 'Desempate: puntos, OMW, PGW y OGW (en %).'}</span>
              <span className={styles.narrowOnly}>Desempate: puntos, OMW, PGW y OGW (en %).</span>
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
