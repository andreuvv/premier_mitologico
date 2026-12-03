import { useEffect, useRef, useState } from 'react';
import { FaCompress, FaExpand, FaPause, FaPen, FaPlay, FaRedo, FaTimes } from 'react-icons/fa';
import type { APIFixtureResponse, APIFixtureRound, APIMatchDetail } from '../../services/fixtureAPI';
import { MatchSide } from './FixtureTab';
import type { MatchReport } from './useMatchReport';
import type { RoundTimer } from './useRoundTimer';
import { formatTime, getSubformatDisplayName } from './premierUtils';
import styles from './RoundTimer.module.css';

const MAIN_SECONDS = 45 * 60;
const EXTRA_SECONDS = 5 * 60;

interface RoundTimerModalProps {
  tournamentName?: string;
  fixtureData: APIFixtureResponse;
  timer: RoundTimer;
  avatars: Map<number, string>;
  canReport: boolean;
  report: MatchReport;
  /** Round shown first: the one selected on the page. */
  initialRound?: number;
  raceFor?: (playerId: number, round: APIFixtureRound) => string | null;
  onClose: () => void;
}

/** Round clock (45 min + 5 of extra time) next to the pairings of each round. */
export default function RoundTimerModal({
  tournamentName,
  fixtureData,
  timer,
  avatars,
  canReport,
  report,
  initialRound,
  raceFor,
  onClose,
}: RoundTimerModalProps) {
  const rounds = fixtureData.rounds;
  const [roundNumber, setRoundNumber] = useState(initialRound ?? rounds[rounds.length - 1]?.number ?? 1);
  const [fullscreen, setFullscreen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const round = rounds.find((item) => item.number === roundNumber) ?? rounds[rounds.length - 1];

  // Escape closes the timer, unless the result dialog is open on top of it.
  const reportOpen = report.match !== null;
  const reportOpenRef = useRef(reportOpen);
  // The page re-renders every second while the clock runs and passes a new onClose
  // each time: read it from a ref so the setup below runs only when the modal opens
  // and closes (re-running it would leave full screen every second).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    reportOpenRef.current = reportOpen;
    onCloseRef.current = onClose;
  }, [reportOpen, onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement && !reportOpenRef.current) onCloseRef.current();
    };
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFullscreen);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.body.style.overflow = '';
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  // The result dialog lives outside this one: leave full screen so it shows.
  const openReport = (match: APIMatchDetail) => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    report.open(match);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    else dialogRef.current?.requestFullscreen?.().catch(() => undefined);
  };

  const extra = timer.firstCountdownCompleted;
  const remaining = extra ? timer.timeRemaining5 : timer.timeRemaining45;
  const total = extra ? EXTRA_SECONDS : MAIN_SECONDS;
  const running = extra ? timer.isCountdown5Running : timer.isCountdown45Running;
  const finished = extra && remaining === 0;
  const started = remaining < total;
  const used = Math.min(100, Math.max(0, ((total - remaining) / total) * 100));
  const state = finished ? 'Terminado' : running ? 'En curso' : started ? 'En pausa' : 'Sin iniciar';
  const minutesLeft = Math.ceil(remaining / 60);

  const start = extra ? timer.start5 : timer.start45;
  const stop = extra ? timer.stop5 : timer.stop45;

  const played = round ? round.matches.filter((match) => match.player2_id !== null) : [];
  const reported = played.filter((match) => match.completed).length;
  const formatName = round?.format === 'PB' ? 'Primer Bloque' : 'Furia Extendido';
  const subformat = round ? getSubformatDisplayName(round.subformat) : '';

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        ref={dialogRef}
        className={`${styles.dialog} ${fullscreen ? styles.fullscreen : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="round-timer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <span className={styles.handle} aria-hidden="true" />
        <div className={styles.head}>
          <div className={styles.headText}>
            <span className={styles.kicker}>{tournamentName ? `Torneo Premier · ${tournamentName}` : 'Torneo Premier'}</span>
            <h2 id="round-timer-title" className={styles.title}>Cronómetro</h2>
          </div>
          <div className={styles.headActions}>
            <button type="button" className={`${styles.button} ${styles.fullscreenButton}`} onClick={toggleFullscreen}>
              {fullscreen ? <FaCompress aria-hidden="true" /> : <FaExpand aria-hidden="true" />}
              {fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            </button>
            <button type="button" className={styles.close} aria-label="Cerrar" onClick={onClose}>
              <FaTimes aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={styles.body}>
          <section className={styles.clock} aria-label="Cronómetro">
            <div className={styles.phases}>
              <div className={`${styles.phase} ${!extra ? styles.phaseOn : styles.phaseDone}`}>
                <span>Principal</span>
                <span className={styles.phaseTime}>{extra ? 'Terminado' : '45:00'}</span>
              </div>
              <div className={`${styles.phase} ${extra ? styles.phaseOn : ''}`}>
                <span>Suplementario</span>
                <span className={styles.phaseTime}>5:00</span>
              </div>
            </div>

            <div className={styles.readout}>
              <span className={`${styles.state} ${running ? styles.stateRunning : finished ? styles.stateDone : ''}`}>
                <span className={styles.stateDot} aria-hidden="true" />{state}
              </span>
              <span className={styles.digits} role="timer" aria-live="off">{formatTime(remaining)}</span>
              <span className={styles.caption}>
                {finished
                  ? 'Se acabó el tiempo de la ronda'
                  : `${extra ? 'Tiempo suplementario' : 'Tiempo principal'} · ${minutesLeft === 1 ? 'queda 1 min' : `quedan ${minutesLeft} min`}`}
              </span>
            </div>

            <div className={styles.progress} role="progressbar" aria-label="Tiempo usado" aria-valuenow={Math.round(used)} aria-valuemin={0} aria-valuemax={100}>
              <div className={`${styles.progressFill} ${extra ? styles.progressExtra : ''}`} style={{ width: `${used}%` }} />
            </div>

            <div className={styles.controls}>
              {running ? (
                <button type="button" className={`${styles.control} ${styles.primary}`} onClick={stop}>
                  <FaPause aria-hidden="true" /> Pausar
                </button>
              ) : (
                <button type="button" className={`${styles.control} ${styles.primary}`} onClick={start} disabled={finished}>
                  <FaPlay aria-hidden="true" /> {started ? 'Reanudar' : 'Iniciar'}
                </button>
              )}
              {extra ? (
                <button type="button" className={styles.control} onClick={timer.resetAll}>
                  <FaRedo aria-hidden="true" /> Reiniciar todo
                </button>
              ) : (
                <button type="button" className={styles.control} onClick={timer.reset45}>
                  <FaRedo aria-hidden="true" /> Reiniciar
                </button>
              )}
            </div>
            <p className={styles.note}>
              {extra
                ? `Tiempo principal terminado. ${timer.isCountdown5Running ? '' : 'El suplementario se inicia con el botón.'}`
                : 'Al terminar los 45 minutos empieza solo el tiempo suplementario de 5.'}
            </p>
          </section>

          {round && (
            <section className={styles.round} aria-label="Emparejamientos">
              <div className={styles.roundHead}>
                <span className={styles.kickerMuted}>
                  Ronda {round.number}<span className={styles.hideOnPhone}> · {formatName}</span>{subformat ? ` · ${subformat}` : ''}
                </span>
                <b className={styles.reported}>{reported} de {played.length} {played.length === 1 ? 'mesa reportada' : 'mesas reportadas'}</b>
              </div>
              <div className={styles.pills} role="group" aria-label="Ronda">
                {rounds.map((item) => {
                  const done = item.matches.every((match) => match.completed || match.player2_id === null);
                  return (
                    <button
                      key={item.number}
                      type="button"
                      className={`${styles.pill} ${done ? styles.pillDone : ''}`}
                      aria-pressed={item.number === round.number}
                      onClick={() => setRoundNumber(item.number)}
                    >
                      R{item.number}
                    </button>
                  );
                })}
              </div>
              <ul className={styles.matches}>
                {round.matches.map((match, index) => {
                  const isBye = match.player2_id === null;
                  return (
                    <li key={match.id} className={styles.match}>
                      <div className={styles.matchTop}>
                        <span className={styles.table}>{isBye ? 'Libre' : `Mesa ${index + 1}`}</span>
                        {!isBye && (match.completed ? (
                          canReport ? (
                            <button type="button" className={styles.correct} onClick={() => openReport(match)} aria-label={`Corregir resultado de ${match.player1_name} contra ${match.player2_name}`}>
                              Reportado · <FaPen aria-hidden="true" /> Corregir
                            </button>
                          ) : <span className={styles.done}>Reportado</span>
                        ) : canReport ? (
                          <button type="button" className={styles.report} onClick={() => openReport(match)} aria-label={`Reportar resultado de ${match.player1_name} contra ${match.player2_name}`}>
                            Reportar
                          </button>
                        ) : <span className={styles.pending}>Pendiente</span>)}
                      </div>
                      <div className={styles.matchRow}>
                        <MatchSide match={match} side={1} fixture={fixtureData} avatars={avatars} race={raceFor?.(match.player1_id, round) ?? null} />
                        <span className={styles.score}>
                          {isBye ? '' : match.completed && match.score1 !== null && match.score2 !== null
                            ? `${match.score1}–${match.score2}`
                            : <span className={styles.vs}>VS</span>}
                        </span>
                        {isBye ? (
                          <span className={styles.byeText}>Gana por ronda libre</span>
                        ) : (
                          <MatchSide match={match} side={2} fixture={fixtureData} avatars={avatars} race={raceFor?.(match.player2_id as number, round) ?? null} />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
