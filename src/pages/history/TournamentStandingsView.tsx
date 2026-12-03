import { Link } from 'react-router-dom';
import { FaStar } from 'react-icons/fa';
import type { Tournament, TournamentRound, TournamentStanding } from '../../services/tournamentAPI';
import PlayerAvatar from '../../components/PlayerAvatar';
import { usePlayerAvatars } from '../premier/usePlayerAvatars';
import { formatPercentage } from '../../utils/swissStandings';
import FormatDescription from './FormatDescription';
import styles from './StandingsTable.module.css';
import {
  calculateRoundWinRate,
  calculateWinRate,
  formatFlags,
  recordByRoundType,
  recordColumnLabels,
  secondSubformatName,
} from './historyUtils';

interface TournamentStandingsViewProps {
  tournament: Tournament | null;
  standings: TournamentStanding[];
  rounds: TournamentRound[];
  hasExtraRound: boolean;
  playoffWinners: Set<string>;
}

const rankClass = (position: number) =>
  position === 1 ? `${styles.rank} ${styles.rank1}`
    : position === 2 ? `${styles.rank} ${styles.rank2}`
      : position === 3 ? `${styles.rank} ${styles.rank3}`
        : styles.rank;

const record = (r: { wins: number; ties: number; losses: number }) => `${r.wins}-${r.ties}-${r.losses}`;

/** Final table of an archived tournament. */
export default function TournamentStandingsView({
  tournament,
  standings,
  rounds,
  hasExtraRound,
  playoffWinners,
}: TournamentStandingsViewProps) {
  const avatars = usePlayerAvatars();
  const { isFormatSpecific } = formatFlags(tournament);
  const recordLabels = recordColumnLabels(tournament);
  const second = isFormatSpecific ? secondSubformatName(tournament) : 'FX';
  const first = isFormatSpecific ? 'Libre' : 'PB';
  // Tournaments archived with the Swiss tiebreakers (OMW, PGW, OGW). Older ones
  // have none stored and keep their original table (legacy).
  const swiss = standings.some((standing) => standing.omw !== null);
  const firstTone = isFormatSpecific ? (tournament?.format === 'PB' ? styles.tonePb : styles.toneFx) : styles.tonePb;
  const secondTone = isFormatSpecific ? firstTone : styles.toneFx;

  return (
    <div className={styles.view}>
      <FormatDescription tournament={tournament} />
      <section className={styles.panel} aria-label="Tabla final">
        <span className={styles.chip}>
          {swiss ? 'Sistema suizo · desempate por OMW, PGW y OGW' : 'Tabla clásica · torneo anterior al sistema suizo'}
        </span>
        <p className={styles.note}>
          {first} y {second}: récord de rondas en cada {isFormatSpecific ? 'subformato' : 'formato'} (ganadas-empatadas-perdidas).
        </p>
        {hasExtraRound && (
          <p className={styles.note}>
            <FaStar className={styles.star} aria-hidden="true" /> Puesto decidido en la ronda de finales.
          </p>
        )}
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Pos</th>
              <th scope="col">Jugador</th>
              <th scope="col">Raza {first}</th>
              <th scope="col">Raza {second}</th>
              <th scope="col" className={styles.num} title={recordLabels.libreTitle}>{first}</th>
              <th scope="col" className={styles.num} title={recordLabels.edicionTitle}>{second}</th>
              <th scope="col" className={styles.num} title="Rondas ganadas, empatadas y perdidas">G-E-P</th>
              <th scope="col" className={styles.num} title="Total de partidas ganadas">TPG</th>
              {swiss ? (
                <>
                  <th scope="col" className={styles.num} title="Match Win Percentage">MWP</th>
                  <th scope="col" className={styles.num} title="Promedio del MWP de los rivales">OMW</th>
                  <th scope="col" className={styles.num} title="Player Game Win">PGW</th>
                  <th scope="col" className={styles.num} title="Promedio del PGW de los rivales">OGW</th>
                </>
              ) : (
                <>
                  <th scope="col" className={styles.num} title="Partidas ganadas / partidas jugadas">MWR</th>
                  <th scope="col" className={styles.num} title="(Rondas ganadas + empates × 0,5) / rondas jugadas">RWR</th>
                </>
              )}
              <th scope="col" className={styles.num}>Pts</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((standing) => {
              const position = standing.final_position;
              const isPlayoffWinner = playoffWinners.has(standing.player_name);
              const races = isFormatSpecific
                ? { first: standing.race_libre, second: standing.race_edition_vcr }
                : { first: standing.race_pb, second: standing.race_bf };
              const byType = recordByRoundType(rounds, standing.player_name);
              return (
                <tr key={standing.id} className={position === 1 ? styles.firstRow : undefined}>
                  <td className={styles.posCell}>
                    <span className={rankClass(position)}>{position}</span>
                    {isPlayoffWinner && <FaStar className={styles.star} title="Ganador de la ronda de finales" />}
                  </td>
                  <td className={styles.playerCell}>
                    <Link to={`/players/${encodeURIComponent(standing.player_name)}`} className={styles.player}>
                      <PlayerAvatar name={standing.player_name} url={avatars.get(standing.player_id)} size={34} highlight={position === 1} />
                      <span>{standing.player_name}</span>
                    </Link>
                  </td>
                  <td className={`${styles.race} ${firstTone}`} data-label={`Raza ${first}`}>{races.first || '—'}</td>
                  <td className={`${styles.race} ${secondTone}`} data-label={`Raza ${second}`}>{races.second || '—'}</td>
                  <td className={styles.num} data-label={first}>{record(byType.libre)}</td>
                  <td className={styles.num} data-label={second}>{record(byType.edicion)}</td>
                  <td className={`${styles.num} ${styles.soft}`} data-label="G-E-P">{standing.wins}-{standing.ties}-{standing.losses}</td>
                  <td className={styles.num} data-label="TPG">{standing.total_points_scored}</td>
                  {swiss ? (
                    <>
                      <td className={styles.num} data-label="MWP">{formatPercentage(standing.mwp)}%</td>
                      <td className={styles.num} data-label="OMW">{formatPercentage(standing.omw)}%</td>
                      <td className={styles.num} data-label="PGW">{formatPercentage(standing.pgw)}%</td>
                      <td className={styles.num} data-label="OGW">{formatPercentage(standing.ogw)}%</td>
                    </>
                  ) : (
                    <>
                      <td className={styles.num} data-label="MWR">{calculateWinRate(standing)}%</td>
                      <td className={styles.num} data-label="RWR">{calculateRoundWinRate(standing)}%</td>
                    </>
                  )}
                  <td className={`${styles.num} ${styles.points}`} data-label="Pts">{standing.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <details className={styles.howTo}>
        <summary>Cómo se lee la tabla y cómo se desempata</summary>
        <ul>
          <li><b>{first} / {second}:</b> {recordLabels.libreTitle.toLowerCase()} y {recordLabels.edicionTitle.charAt(0).toLowerCase() + recordLabels.edicionTitle.slice(1)}.</li>
          <li><b>G-E-P:</b> rondas ganadas, empatadas y perdidas. <b>TPG:</b> partidas individuales ganadas.</li>
          {swiss ? (
            <>
              <li><b>MWP:</b> puntos / (3 × rondas jugadas), mínimo 33%. <b>OMW:</b> promedio del MWP de los rivales (el BYE no cuenta).</li>
              <li><b>PGW:</b> partidas ganadas / jugadas, mínimo 33%. <b>OGW:</b> promedio del PGW de los rivales.</li>
              <li><b>Desempate:</b> puntos, luego OMW, PGW y OGW.</li>
            </>
          ) : (
            <>
              <li><b>MWR:</b> partidas ganadas / partidas jugadas. <b>RWR:</b> (rondas ganadas + empates × 0,5) / rondas jugadas.</li>
              <li><b>Desempate:</b> puntaje, TPG, victorias, victoria directa y, si sigue empatado, duelo de desempate.</li>
            </>
          )}
          <li><b>Pts:</b> 3 por victoria, 1 por empate.</li>
        </ul>
      </details>
    </div>
  );
}
