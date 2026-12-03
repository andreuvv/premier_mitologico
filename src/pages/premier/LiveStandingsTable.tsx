import { Link } from 'react-router-dom';
import PlayerAvatar from '../../components/PlayerAvatar';
import type { APIStanding } from '../../services/fixtureAPI';
import type { SwissRecord } from '../../utils/swissStandings';
import styles from './LiveTournament.module.css';

interface LiveStandingsTableProps {
  standings: APIStanding[];
  stats: Map<number, SwissRecord>;
  avatars: Map<number, string>;
  playoffWinners: Set<number>;
}

const pct = (value: number | undefined): string => (value === undefined ? '–' : (value * 100).toFixed(1));

const rankClass = (position: number): string => {
  if (position === 1) return `${styles.rank} ${styles.rank1}`;
  if (position === 2) return `${styles.rank} ${styles.rank2}`;
  if (position === 3) return `${styles.rank} ${styles.rank3}`;
  return styles.rank;
};

const playerPath = (name: string) => `/players/${encodeURIComponent(name)}`;

/** Standings as a table on wide screens and as cards on phones. */
export default function LiveStandingsTable({ standings, stats, avatars, playoffWinners }: LiveStandingsTableProps) {
  return (
    <>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Jugador</th>
              <th scope="col" className={styles.num} title="Puntos (3 por victoria, 1 por empate)">Pts</th>
              <th scope="col" className={styles.num} title="Rondas ganadas, empatadas y perdidas">G-E-P</th>
              <th scope="col" className={styles.num} title="Promedio del % de victorias de tus rivales">OMW%</th>
              <th scope="col" className={styles.num} title="Tu % de partidas ganadas">PGW%</th>
              <th scope="col" className={styles.num} title="Promedio del % de partidas ganadas de tus rivales">OGW%</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((player, index) => {
              const swiss = stats.get(player.id);
              return (
                <tr key={player.id}>
                  <td>
                    <span className={rankClass(index + 1)}>{index + 1}</span>
                  </td>
                  <td className={styles.playerCell}>
                    <Link to={playerPath(player.name)} className={styles.playerLink}>
                      <PlayerAvatar name={player.name} url={avatars.get(player.id)} size={28} />
                      <span>{player.name}</span>
                      {playoffWinners.has(player.id) && <span className={styles.finalsMark} title="Posición decidida en la ronda de finales">Final</span>}
                    </Link>
                  </td>
                  <td className={`${styles.num} ${styles.points}`}>{player.points}</td>
                  <td className={`${styles.num} ${styles.soft}`}>{player.wins}-{player.ties}-{player.losses}</td>
                  <td className={`${styles.num} ${styles.soft}`}>{pct(swiss?.omw)}</td>
                  <td className={`${styles.num} ${styles.soft}`}>{pct(swiss?.pgw)}</td>
                  <td className={`${styles.num} ${styles.soft}`}>{pct(swiss?.ogw)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ol className={styles.standingCards}>
        {standings.map((player, index) => {
          const swiss = stats.get(player.id);
          return (
            <li key={player.id} className={styles.standingCard}>
              <div className={styles.standingTop}>
                <span className={rankClass(index + 1)}>{index + 1}</span>
                <Link to={playerPath(player.name)} className={styles.standingPlayer}>
                  <PlayerAvatar name={player.name} url={avatars.get(player.id)} size={34} highlight={index === 0} />
                  <span className={styles.standingName}>
                    <strong>{player.name}</strong>
                    <span>{player.wins}-{player.ties}-{player.losses}</span>
                  </span>
                </Link>
                <span className={styles.standingPoints}>
                  <strong>{player.points}</strong> pts
                </span>
              </div>
              <dl className={styles.standingStats}>
                <div><dt>OMW</dt><dd>{pct(swiss?.omw)}</dd></div>
                <div><dt>PGW</dt><dd>{pct(swiss?.pgw)}</dd></div>
                <div><dt>OGW</dt><dd>{pct(swiss?.ogw)}</dd></div>
              </dl>
            </li>
          );
        })}
      </ol>
    </>
  );
}
