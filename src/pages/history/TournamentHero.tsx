import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { tournamentAPI, Tournament, TournamentStanding } from '../../services/tournamentAPI';
import { usePlayerAvatars } from '../premier/usePlayerAvatars';
import PlayerAvatar from '../../components/PlayerAvatar';
import styles from './TournamentHero.module.css';

interface TournamentHeroProps {
  tournament: Tournament;
  view: string;
  previous: Tournament | null;
  next: Tournament | null;
  onOpenView: (path: string) => void;
}

const TABS = [
  { view: 'resumen', label: 'Resumen' },
  { view: 'standings', label: 'Tabla final' },
  { view: 'rounds', label: 'Rondas' },
];

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const formatDay = (value?: string) => {
  if (!value) return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return `${Number(match[3])} ${MONTHS_SHORT[Number(match[2]) - 1]} ${match[1]}`;
};

const racesOf = (standing: TournamentStanding) => {
  const races = [standing.race_libre ?? standing.race_pb, standing.race_edition_vcr ?? standing.race_bf].filter(Boolean);
  return races.length === 2 && races[0] === races[1] ? String(races[0]) : races.join(' / ');
};

const formatChips = (tournament: Tournament) => {
  if (tournament.format === 'PB') return [{ label: 'Primer Bloque', family: 'pb' }];
  if (tournament.format === 'FX') return [{ label: 'Furia Extendido', family: 'fx' }];
  return [{ label: 'Primer Bloque', family: 'pb' }, { label: 'Furia Extendido', family: 'fx' }];
};

/** Cabecera de un torneo del historial: datos, podio y pestañas. */
export default function TournamentHero({ tournament, view, previous, next, onOpenView }: TournamentHeroProps) {
  const avatars = usePlayerAvatars();
  const { data: standings = [] } = useQuery({
    queryKey: ['history', 'standings', tournament.id],
    queryFn: () => tournamentAPI.getTournamentStandings(tournament.id),
    staleTime: 10 * 60_000,
  });
  const { data: roundsData } = useQuery({
    queryKey: ['history', 'rounds', tournament.id],
    queryFn: () => tournamentAPI.getTournamentRounds(tournament.id),
    staleTime: 10 * 60_000,
  });

  const sorted = [...standings].sort((a, b) => a.final_position - b.final_position);
  const champion = sorted[0];
  const podium = [sorted[1], sorted[0], sorted[2]].filter(Boolean) as TournamentStanding[];
  const roundCount = roundsData?.rounds.filter((round) => !round.is_extra_round).length ?? null;
  const isSpecial = tournament.type === 'special_event';
  const day = formatDay(tournament.start_date);

  const facts = [
    { label: 'Fecha', value: day ?? `${tournament.month} ${tournament.year}` },
    { label: 'Jugadores', value: standings.length ? String(standings.length) : '—' },
    { label: 'Rondas', value: roundCount ? String(roundCount) : '—' },
    { label: 'Campeón', value: champion?.player_name ?? '—', highlight: true },
  ];

  return (
    <div className={styles.wrapper}>
      <section className={styles.card} aria-labelledby="history-title">
        <div className={styles.top}>
          <div className={styles.titleBlock}>
            <span className={styles.kicker}>{isSpecial ? 'Evento especial' : 'Torneo Premier'} · {tournament.year}</span>
            <h1 id="history-title" className={styles.title}>{tournament.name}</h1>
            <div className={styles.chips}>
              {formatChips(tournament).map((chip) => (
                <span key={chip.label} className={`${styles.chip} ${chip.family === 'pb' ? styles.chipPb : styles.chipFx}`}>
                  {chip.label}
                </span>
              ))}
              {tournament.subformat && <span className={styles.chipNeutral}>{tournament.subformat}</span>}
            </div>
          </div>
          <nav className={styles.prevNext} aria-label="Otros torneos">
            {previous && (
              <Link to={`/tournament-history/${previous.id}/${view}`} className={styles.navButton} title={previous.name}>
                ← {previous.month.slice(0, 1).toUpperCase() + previous.month.slice(1).toLowerCase()}
              </Link>
            )}
            {next && (
              <Link to={`/tournament-history/${next.id}/${view}`} className={styles.navButton} title={next.name}>
                {next.month.slice(0, 1).toUpperCase() + next.month.slice(1).toLowerCase()} →
              </Link>
            )}
          </nav>
        </div>

        <dl className={styles.facts}>
          {facts.map((fact) => (
            <div key={fact.label} className={styles.fact}>
              <dt>{fact.label}</dt>
              <dd className={fact.highlight ? styles.factHighlight : ''}>{fact.value}</dd>
            </div>
          ))}
        </dl>

        {podium.length === 3 && (
          <div
            className={styles.podium}
            role="img"
            aria-label={`Podio: 1º ${sorted[0].player_name}, 2º ${sorted[1].player_name}, 3º ${sorted[2].player_name}`}
          >
            {podium.map((standing) => {
              const pos = standing.final_position;
              return (
                <div key={standing.id} className={`${styles.step} ${styles[`step${pos}` as keyof typeof styles] ?? ''}`}>
                  <PlayerAvatar
                    name={standing.player_name}
                    url={avatars.get(standing.player_id)}
                    size={pos === 1 ? 60 : 48}
                    highlight={pos === 1}
                  />
                  <span className={styles.stepName}>{standing.player_name}</span>
                  <span className={styles.stepRaces}>{racesOf(standing)}</span>
                  <span className={styles.block}>
                    <span className={styles.blockPos}>{pos}<span className={styles.ordinal}>º</span></span>
                    <span className={styles.blockPts}>{standing.points} pts</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className={styles.tabs} role="tablist" aria-label="Secciones del torneo">
        {TABS.map((tab) => (
          <button
            key={tab.view}
            type="button"
            role="tab"
            aria-selected={view === tab.view}
            className={`${styles.tab} ${view === tab.view ? styles.tabActive : ''}`}
            onClick={() => onOpenView(`/tournament-history/${tournament.id}/${tab.view}`)}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
