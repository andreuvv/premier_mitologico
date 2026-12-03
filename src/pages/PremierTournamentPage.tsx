import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useActiveTournamentCard } from '../hooks/useActiveTournamentCard';
import { useCanReportScores } from '../hooks/useCanReportScores';
import styles from './premier/LiveTournament.module.css';
import FixtureTab from './premier/FixtureTab';
import ResultsMatrixTab from './premier/ResultsMatrixTab';
import RoundTimerModal from './premier/RoundTimerModal';
import StandingsTab from './premier/StandingsTab';
import { useMatchReport } from './premier/useMatchReport';
import ReportScoreDialog from './premier/ReportScoreDialog';
import { usePlayerAvatars } from './premier/usePlayerAvatars';
import { usePremierLiveData } from './premier/usePremierLiveData';
import { useRoundTimer } from './premier/useRoundTimer';
import { formatTime, isLibreRound } from './premier/premierUtils';
import { usePlayerRaces } from './premier/usePlayerRaces';
import type { APIFixtureRound } from '../services/fixtureAPI';

type Tab = 'fixture' | 'standings' | 'matriz';

const TABS: Array<{ id: Tab; label: string; short: string }> = [
  { id: 'fixture', label: 'Emparejamientos', short: 'Emparejamientos' },
  { id: 'standings', label: 'Tabla', short: 'Tabla' },
  { id: 'matriz', label: 'Matriz de resultados', short: 'Matriz' },
];

const FORMAT_KICKER: Record<'PB' | 'FX' | 'PBFX', string> = {
  PB: 'Primer Bloque',
  FX: 'Furia Extendido',
  PBFX: 'Primer Bloque y Furia Extendido',
};

const PremierTournamentPage = () => {
  const navigate = useNavigate();
  const { loading: activeLoading, tournament } = useActiveTournamentCard();
  const { tab: tabParam } = useParams<{ tab?: string }>();
  const canReport = useCanReportScores();

  const { pathname } = useLocation();
  // The tab comes from the URL, so Back/Forward move between tabs.
  // Legacy /fixture and /standings open their tab; anything else shows the pairings.
  const activeTab: Tab = tabParam === 'fixture' || tabParam === 'matriz' || tabParam === 'standings'
    ? tabParam
    : pathname === '/standings' ? 'standings' : 'fixture';
  const selectTab = (tab: Tab) => {
    if (tab !== activeTab) navigate(`/torneo-premier/${tab}`);
  };
  const [pickedRound, setPickedRound] = useState<number | null>(null);
  const [isTimerOpen, setIsTimerOpen] = useState(false);

  const live = usePremierLiveData();
  const timer = useRoundTimer();
  const avatars = usePlayerAvatars();
  const report = useMatchReport(live.refresh);
  const races = usePlayerRaces(tournament?.id, live.lastUpdated?.getTime());
  // race_format1 goes with the tournament's first subformat (or PB in PB+FX tournaments)
  const firstIsLibre = (tournament?.formats[0]?.name ?? '').toLowerCase().includes('libre');
  const raceFor = (playerId: number, round: APIFixtureRound): string | null => {
    const entry = races.get(playerId);
    if (!entry) return null;
    if (tournament?.format === 'PBFX') return round.format === 'PB' ? entry.format1 : entry.format2;
    return isLibreRound(round.subformat) === firstIsLibre ? entry.format1 : entry.format2;
  };

  // Normalize /torneo-premier, /fixture and /standings to /torneo-premier/<tab>
  // without adding a history entry (a pushed entry here trapped the Back button).
  useEffect(() => {
    const target = `/torneo-premier/${activeTab}`;
    if (pathname !== target) navigate(target, { replace: true });
  }, [activeTab, pathname, navigate]);

  const rounds = live.fixtureData?.rounds ?? [];
  const lastRound = rounds.length > 0 ? rounds[rounds.length - 1].number : 1;
  // Until someone picks a round, follow the latest one.
  const selectedRound = pickedRound ?? lastRound;
  const playerCount = live.standings.length;
  const clock = timer.firstCountdownCompleted ? timer.timeRemaining5 : timer.timeRemaining45;

  if (!activeLoading && !tournament) {
    return (
      <div className={styles.page}>
        <section className={styles.emptyHero}>
          <span className={styles.kicker}>Torneo Premier</span>
          <h1 className={styles.title}>Aún no hay un torneo en curso</h1>
          <p className={styles.meta}>Cuando se cree el próximo torneo, aquí verás los emparejamientos y la tabla en vivo.</p>
        </section>
      </div>
    );
  }

  const metaWide = [
    tournament?.locationName,
    tournament?.locationAddress,
    playerCount > 0 ? `${playerCount} jugadores` : null,
    'mejor de 3',
  ].filter(Boolean).join(' · ');
  const metaNarrow = [
    tournament?.locationName,
    playerCount > 0 ? `${playerCount} jugadores` : null,
    'mejor de 3',
  ].filter(Boolean).join(' · ');

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <span className={styles.kicker}>Torneo Premier{tournament ? ` · ${FORMAT_KICKER[tournament.format]}` : ''}</span>
          <h1 className={styles.title}>{activeLoading ? 'Cargando…' : tournament?.name}</h1>
          {tournament && (
            <p className={styles.meta}>
              <span className={styles.wideOnly}>{metaWide}</span>
              <span className={styles.narrowOnly}>{metaNarrow}</span>
            </p>
          )}
        </div>
        <div className={styles.timerBox}>
          <div className={styles.timerText}>
            <span className={styles.timerLabel}>Ronda {lastRound} · tiempo</span>
            <span className={styles.timerValue}>{formatTime(clock)}</span>
          </div>
          <button
            type="button"
            className={styles.timerButton}
            onClick={() => setIsTimerOpen(true)}
            disabled={rounds.length === 0}
          >
            <span className={styles.wideOnly}>Abrir cronómetro</span>
            <span className={styles.narrowOnly}>Cronómetro</span>
          </button>
        </div>
      </section>

      <div className={styles.tabs} role="tablist" aria-label="Vistas del torneo">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? `${styles.tab} ${styles.tabOn}` : styles.tab}
            onClick={() => selectTab(tab.id)}
          >
            <span className={styles.wideOnly}>{tab.label}</span>
            <span className={styles.narrowOnly}>{tab.short}</span>
          </button>
        ))}
      </div>

      {activeTab === 'fixture' && (
        <FixtureTab
          fixtureData={live.fixtureData}
          loading={live.fixtureLoading}
          error={live.fixtureError}
          selectedRound={selectedRound}
          onSelectRound={setPickedRound}
          avatars={avatars}
          canReport={canReport}
          report={report}
          standings={live.standings}
          stats={live.stats}
          playoffWinners={live.playoffWinners}
          raceFor={raceFor}
        />
      )}

      {activeTab === 'standings' && (
        <StandingsTab
          standings={live.standings}
          stats={live.stats}
          playoffWinners={live.playoffWinners}
          hasExtraRound={live.hasExtraRound}
          loading={live.standingsLoading}
          error={live.standingsError}
          lastUpdated={live.lastUpdated}
          avatars={avatars}
        />
      )}

      {activeTab === 'matriz' && (
        <section className={`${styles.panel} ${styles.panelWide}`} aria-label="Matriz de resultados">
          <ResultsMatrixTab
            fixtureData={live.fixtureData}
            standings={live.standings}
            loading={live.fixtureLoading || live.standingsLoading}
            error={live.fixtureError || live.standingsError}
          />
        </section>
      )}

      {isTimerOpen && live.fixtureData && live.fixtureData.rounds.length > 0 && (
        <RoundTimerModal
          tournamentName={tournament?.name}
          initialRound={selectedRound}
          raceFor={raceFor}
          fixtureData={live.fixtureData}
          timer={timer}
          avatars={avatars}
          canReport={canReport}
          report={report}
          onClose={() => setIsTimerOpen(false)}
        />
      )}

      <ReportScoreDialog report={report} fixtureData={live.fixtureData} />
    </div>
  );
};

export default PremierTournamentPage;
