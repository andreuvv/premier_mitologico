import type { APIFixtureResponse, APIStanding } from '../../services/fixtureAPI';
import styles from './LiveTournament.module.css';
import { matrixResult, type MatrixOutcome } from './premierUtils';

interface ResultsMatrixTabProps {
  fixtureData: APIFixtureResponse | null;
  standings: APIStanding[];
  loading: boolean;
  error: string | null;
}

const outcomeClass: Record<Exclude<MatrixOutcome, null>, string> = {
  win: styles.cellWin,
  lose: styles.cellLose,
  tie: styles.cellTie,
};

/**
 * Who played whom. Rows and columns follow the table order; columns use the
 * position number so the grid fits a phone without scrolling sideways.
 */
export default function ResultsMatrixTab({ fixtureData, standings, loading, error }: ResultsMatrixTabProps) {
  if (loading) return <div className={styles.state}>Cargando matriz…</div>;
  if (error) return <div className={styles.stateError}>{error}</div>;
  if (!fixtureData || fixtureData.rounds.length === 0 || standings.length === 0) {
    return <div className={styles.state}>No hay datos disponibles para la matriz.</div>;
  }

  return (
    <>
      <div className={styles.panelHead}>
        <h2>Matriz de resultados</h2>
        <span>Partidas de la fila contra la columna</span>
      </div>
      <table className={styles.matrix}>
        <thead>
          <tr>
            <th scope="col" className={styles.matrixName}>Jugador</th>
            {standings.map((player, index) => (
              <th key={player.id} scope="col" title={player.name}>
                {index + 1}
              </th>
            ))}
            <th scope="col" className={styles.matrixPts}>Pts</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((rowPlayer, rowIndex) => (
            <tr key={rowPlayer.id}>
              <th scope="row" className={styles.matrixName}>
                <span className={styles.matrixPos}>{rowIndex + 1}</span>
                <span className={styles.matrixPlayer}>{rowPlayer.name}</span>
              </th>
              {standings.map((colPlayer) => {
                if (rowPlayer.id === colPlayer.id) {
                  return <td key={colPlayer.id} className={styles.cellSelf} aria-label="Mismo jugador" />;
                }
                const result = matrixResult(fixtureData, rowPlayer.id, colPlayer.id);
                const played = result.text !== '-';
                const pending = played && result.outcome === null;
                return (
                  <td
                    key={colPlayer.id}
                    className={result.outcome ? outcomeClass[result.outcome] : pending ? styles.cellPending : undefined}
                    title={played ? `${rowPlayer.name} contra ${colPlayer.name}: ${pending ? 'por jugar' : result.text}` : undefined}
                  >
                    {pending ? 'vs' : played ? result.text : ''}
                  </td>
                );
              })}
              <td className={styles.matrixPts}>{rowPlayer.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.matrixLegend}>
        <span><span className={`${styles.legendSwatch} ${styles.cellWin}`} aria-hidden="true" />Ganó</span>
        <span><span className={`${styles.legendSwatch} ${styles.cellTie}`} aria-hidden="true" />Empate</span>
        <span><span className={`${styles.legendSwatch} ${styles.cellLose}`} aria-hidden="true" />Perdió</span>
        <span><span className={`${styles.legendSwatch} ${styles.cellPending}`} aria-hidden="true" />Por jugar</span>
      </p>
    </>
  );
}
