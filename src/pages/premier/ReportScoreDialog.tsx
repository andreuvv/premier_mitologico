import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { APIFixtureResponse } from '../../services/fixtureAPI';
import styles from '../PremierTournamentPage.module.css';
import type { MatchReport } from './useMatchReport';

const OPTIONS = [0, 1, 2];

interface ScorePickerProps {
  name: string;
  value: number | null;
  onPick: (value: number) => void;
}

function ScorePicker({ name, value, onPick }: ScorePickerProps) {
  return (
    <div className={styles.reportRow}>
      <span className={styles.reportName}>{name}</span>
      <div className={styles.reportPicks} role="radiogroup" aria-label={`Partidas ganadas por ${name}`}>
        {OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            className={value === option ? styles.reportPickOn : styles.reportPick}
            onClick={() => onPick(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Games won by each player (0–2). One dialog for the whole page, above the round timer. */
export default function ReportScoreDialog({ report, fixtureData = null }: { report: MatchReport; fixtureData?: APIFixtureResponse | null }) {
  const { match, score1, score2, setScore1, setScore2, saving, error, close, save } = report;

  useEffect(() => {
    if (!match) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [match, close]);

  if (!match) return null;
  const ready = score1 !== null && score2 !== null;
  const summary = ready
    ? score1 === score2
      ? `Empate ${score1}–${score2} · 1 punto cada uno`
      : `Gana ${score1 > score2 ? match.player1_name : match.player2_name} ${Math.max(score1, score2)}–${Math.min(score1, score2)} · 3 puntos`
    : 'Elige cuántas partidas ganó cada uno';
  const roundTables = fixtureData?.rounds
    .find((round) => round.number === match.round_number)
    ?.matches.filter((m) => m.player2_id !== null) ?? [];
  const tableIndex = roundTables.findIndex((m) => m.id === match.id);
  const subtitle = [
    tableIndex >= 0 ? `Mesa ${tableIndex + 1}` : null,
    `Ronda ${match.round_number}`,
    'mejor de 3',
  ].filter(Boolean).join(' · ');

  // Rendered on <body>: a transformed ancestor would otherwise trap position: fixed.
  return createPortal(
    <div className={styles.reportBackdrop} onClick={close}>
      <div
        className={styles.reportDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="report-title" className={styles.reportTitle}>
          {match.completed ? 'Corregir resultado' : 'Reportar resultado'}
        </h2>
        <p className={styles.reportSubtitle}>{subtitle}</p>
        <ScorePicker name={match.player1_name} value={score1} onPick={setScore1} />
        <ScorePicker name={match.player2_name} value={score2} onPick={setScore2} />
        <p className={ready ? styles.reportSummary : `${styles.reportSummary} ${styles.reportSummaryMuted}`} aria-live="polite">
          {summary}
        </p>
        {error && <p className={styles.reportError} role="alert">{error}</p>}
        <div className={styles.reportActions}>
          <button type="button" className={styles.reportCancel} onClick={close} disabled={saving}>Cancelar</button>
          <button type="button" className={styles.reportButton} onClick={save} disabled={saving || !ready}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
