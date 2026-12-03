import type { APIStanding } from '../../services/fixtureAPI';
import type { SwissRecord } from '../../utils/swissStandings';
import styles from './LiveTournament.module.css';
import LiveStandingsTable from './LiveStandingsTable';
import { tiebreakNote } from './liveUtils';

interface StandingsTabProps {
  standings: APIStanding[];
  stats: Map<number, SwissRecord>;
  playoffWinners: Set<number>;
  hasExtraRound: boolean;
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  avatars: Map<number, string>;
}

export default function StandingsTab({
  standings,
  stats,
  playoffWinners,
  hasExtraRound,
  loading,
  error,
  lastUpdated,
  avatars,
}: StandingsTabProps) {
  if (loading) return <div className={styles.state}>Cargando tabla de posiciones…</div>;
  if (error) return <div className={styles.stateError}>{error}</div>;
  if (standings.length === 0) return <div className={styles.state}>No hay datos de posiciones disponibles aún.</div>;

  const note = tiebreakNote(standings, stats, playoffWinners);

  return (
    <section className={`${styles.panel} ${styles.panelWide}`} aria-labelledby="tabla-completa">
      <div className={styles.panelHead}>
        <h2 id="tabla-completa">Tabla</h2>
        <span>
          Puntos › OMW › PGW › OGW
          {lastUpdated && <> · en vivo, {lastUpdated.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}</>}
        </span>
      </div>
      <LiveStandingsTable standings={standings} stats={stats} avatars={avatars} playoffWinners={playoffWinners} />
      {note && <p className={styles.panelNote}>{note}</p>}
      {hasExtraRound && (
        <p className={styles.panelNote}>
          Este torneo tiene ronda de finales: los puestos marcados con «Final» los decide esa ronda (1º contra 2º y 3º contra 4º).
        </p>
      )}
      <details className={styles.howTo}>
        <summary>Cómo se ordena la tabla</summary>
        <ul>
          <li><strong>Pts:</strong> 3 por victoria, 1 por empate. El BYE cuenta como victoria 2-0.</li>
          <li><strong>OMW%:</strong> promedio del % de victorias de tus rivales (mínimo 33%; el BYE no cuenta como rival).</li>
          <li><strong>PGW%:</strong> tu % de partidas ganadas (mínimo 33%).</li>
          <li><strong>OGW%:</strong> promedio del % de partidas ganadas de tus rivales.</li>
        </ul>
      </details>
    </section>
  );
}
