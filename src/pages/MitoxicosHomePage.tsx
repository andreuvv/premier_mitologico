import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FaBook, FaBan, FaLayerGroup, FaHistory } from 'react-icons/fa';
import { useAuth } from '../hooks/useAuth';
import { useMitoxicosHomeLoad } from '../hooks/useMitoxicosHomeLoad';
import { useActiveTournamentCard, formatActiveTournamentDate } from '../hooks/useActiveTournamentCard';
import { tournamentAPI, GlobalStanding, TournamentStanding } from '../services/tournamentAPI';
import { usePlayerAvatars } from './premier/usePlayerAvatars';
import OnlineTournamentBanner from '../components/OnlineTournamentBanner';
import MitoxicosLoader from '../components/loading/MitoxicosLoader';
import LoadingOverlay from '../components/loading/LoadingOverlay';
import PlayerAvatar from '../components/PlayerAvatar';
import { PublicDeck } from '../hooks/useUserDecks';
import styles from './MitoxicosHomePage.module.css';

const MEDAL_CLASS = ['', styles.gold, styles.silver, styles.bronze];

const racesOf = (standing: TournamentStanding) =>
  [standing.race_libre ?? standing.race_pb, standing.race_edition_vcr ?? standing.race_bf]
    .filter(Boolean)
    .join(' · ');

const formatShortDate = (value?: string) => {
  if (!value) return '';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return date.toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });
};

/** Último torneo Premier archivado, con su tabla final y razas. */
function useLatestPremier() {
  return useQuery({
    queryKey: ['history', 'latest-premier'],
    queryFn: async () => {
      const tournaments = await tournamentAPI.getTournaments();
      const premier = tournaments
        .filter((t) => t.type.includes('premier'))
        .sort((a, b) => (b.archived_at ?? '').localeCompare(a.archived_at ?? ''));
      const latest = premier[0];
      if (!latest) return null;
      const [standings, races] = await Promise.all([
        tournamentAPI.getTournamentStandings(latest.id),
        tournamentAPI.getTournamentRaces(latest.id).catch(() => null),
      ]);
      return {
        tournament: latest,
        standings: [...standings].sort((a, b) => a.final_position - b.final_position),
        races,
      };
    },
    staleTime: 5 * 60_000,
  });
}

function DeckRow({ deck }: { deck: PublicDeck }) {
  const isPb = deck.format === 'pb';
  return (
    <li>
      <Link
        to={`/deck-builder/viewer?deckId=${deck.id}`}
        className={styles.deckRow}
      >
        <span className={`${styles.formatTag} ${isPb ? styles.formatTagPb : styles.formatTagFx}`}>{isPb ? 'PB' : 'FX'}</span>
        <span className={styles.deckName}>
          {deck.name}
          <span className={styles.deckMeta}>{deck.race} · @{deck.authorName}</span>
        </span>
        <span className={styles.deckDate}>{formatShortDate(deck.updated_at ?? deck.created_at)}</span>
      </Link>
    </li>
  );
}

const MitoxicosHomeContent = () => {
  const { isReady, progress, globalStandings, tournament: onlineTournament, latestPb, latestFx } =
    useMitoxicosHomeLoad();
  const { tournament: active } = useActiveTournamentCard();
  const { data: latest } = useLatestPremier();
  const avatars = usePlayerAvatars();

  if (!isReady) {
    return (
      <LoadingOverlay visible>
        <MitoxicosLoader progress={progress} message="Cargando..." size="lg" />
      </LoadingOverlay>
    );
  }

  const podium = latest?.standings.slice(0, 3) ?? [];
  const latestFormat = latest?.tournament.format === 'FX' ? 'Furia Extendido' : latest?.tournament.format === 'PB' ? 'Primer Bloque' : 'PB + FX';
  const raceCounts = Object.entries(latest?.races?.libre_races ?? latest?.races?.pb_races ?? {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  const maxRace = raceCounts[0]?.[1] ?? 1;
  const decks = [latestFx, latestPb].filter((deck): deck is PublicDeck => Boolean(deck));

  return (
    <div className={styles.page}>
      <OnlineTournamentBanner preloadedTournament={onlineTournament} />

      <section className={styles.hero}>
        <div className={styles.heroMain}>
          {active ? (
            <>
              <div className={styles.heroKickerRow}>
                <span className={styles.kicker}>Torneo Premier · {active.monthYear}</span>
                <span className={styles.liveTag}>{hasStarted(active.startDate) ? 'En curso' : 'Próximo torneo'}</span>
              </div>
              <h1 className={styles.heroTitle}>{active.name}</h1>
              <p className={styles.heroText}>
                {[formatActiveTournamentDate(active.startDate), active.locationName].filter(Boolean).join(' · ')}
              </p>
              <ul className={styles.badges}>
                {active.formats.map((badge) => (
                  <li key={badge.name}><Link to={badge.link} className={styles.badge}>{badge.name}</Link></li>
                ))}
              </ul>
              <div className={styles.heroActions}>
                <Link to="/torneo-premier" className={styles.primaryButton}>Ir al torneo</Link>
                <Link to="/tournament-info" className={styles.secondaryButton}>Info del torneo</Link>
              </div>
            </>
          ) : latest ? (
            <>
              <div className={styles.heroKickerRow}>
                <span className={styles.kicker}>Torneo Premier · {latest.tournament.month} {latest.tournament.year}</span>
                <span className={styles.formatChip}>{latestFormat}</span>
              </div>
              <h1 className={styles.heroTitle}>{latest.tournament.name}</h1>
              <p className={styles.heroText}>
                {latest.standings.length} jugadores
                {latest.tournament.end_date ? ` · Terminó el ${formatShortDate(latest.tournament.end_date)}.` : '.'}
                {' '}Aún no hay un torneo nuevo creado.
              </p>
              <div className={styles.heroActions}>
                <Link to={`/tournament-history/${latest.tournament.id}/standings`} className={styles.primaryButton}>Ver tabla final</Link>
                <Link to={`/tournament-history/${latest.tournament.id}/rounds`} className={styles.secondaryButton}>Rondas</Link>
              </div>
            </>
          ) : (
            <>
              <span className={styles.kicker}>Torneo Premier</span>
              <h1 className={styles.heroTitle}>Comunidad Mitóxicos</h1>
              <p className={styles.heroText}>Aún no hay un torneo nuevo creado.</p>
            </>
          )}
        </div>

        {podium.length > 0 && latest && (
          <aside className={styles.podium} aria-labelledby="podium-title">
            <h2 id="podium-title" className={styles.podiumTitle}>
              Podio{active ? ` · ${latest.tournament.name}` : ''}
            </h2>
            {podium.map((standing, index) => (
              <Link
                key={standing.id}
                to={`/players/${encodeURIComponent(standing.player_name)}`}
                className={`${styles.podiumRow} ${index === 0 ? styles.podiumFirst : ''}`}
              >
                <span className={`${styles.medal} ${MEDAL_CLASS[standing.final_position] ?? ''}`}>{standing.final_position}</span>
                <span className={styles.podiumPlayer}>
                  <span className={styles.podiumName}>{standing.player_name}</span>
                  <span className={styles.podiumRaces}>{racesOf(standing)}</span>
                </span>
                <span className={styles.podiumPoints}>
                  {standing.points}
                  {index === 0 && <span className={styles.podiumPointsLabel}>pts</span>}
                </span>
              </Link>
            ))}
            <Link to={`/tournament-history/${latest.tournament.id}/standings`} className={styles.podiumMore}>
              Ver los {latest.standings.length} jugadores →
            </Link>
          </aside>
        )}
      </section>

      <section className={styles.explore} aria-labelledby="explore-title">
        <h2 id="explore-title" className={styles.sectionTitle}>Explorar</h2>
        <div className={styles.tiles}>
          <Link to="/coleccion" className={styles.tile}>
            <FaBook aria-hidden="true" className={styles.tileIcon} />
            <span className={styles.tileTitle}>Colección</span>
            <span className={styles.tileText}>Todas las cartas de Primer Bloque y Furia Extendido, con filtros.</span>
          </Link>
          <Link to="/banlist" className={styles.tile}>
            <FaBan aria-hidden="true" className={styles.tileIcon} />
            <span className={styles.tileTitle}>Ban List</span>
            <span className={styles.tileText}>Qué cambió en la última actualización.</span>
          </Link>
          <Link to="/deck-builder" className={styles.tile}>
            <FaLayerGroup aria-hidden="true" className={styles.tileIcon} />
            <span className={styles.tileTitle}>Mazos</span>
            <span className={styles.tileText}>Arma tus mazos y mira los públicos de la comunidad.</span>
          </Link>
          <Link to="/tournament-history" className={styles.tile}>
            <FaHistory aria-hidden="true" className={styles.tileIcon} />
            <span className={styles.tileTitle}>Historial</span>
            <span className={styles.tileText}>Rankings, razas y resultados de todos los torneos.</span>
          </Link>
        </div>
      </section>

      <section className={styles.ranking} aria-labelledby="ranking-title">
        <div className={styles.sectionHeader}>
          <h2 id="ranking-title" className={styles.sectionTitle}>Ranking global</h2>
          <Link to="/tournament-history" className={`${styles.textLink} ${styles.wideLink}`}>Ver historial completo →</Link>
          <span className={styles.medalLegend} aria-hidden="true">
            <span><span className={`${styles.count} ${styles.countGold}`} />1º</span>
            <span><span className={`${styles.count} ${styles.countSilver}`} />2º</span>
            <span><span className={`${styles.count} ${styles.countBronze}`} />3º</span>
          </span>
        </div>
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col" className={styles.left}>Jugador</th>
                <th scope="col">1º</th>
                <th scope="col">2º</th>
                <th scope="col">3º</th>
                <th scope="col">Torneos</th>
                <th scope="col" className={styles.right}>Raza PB · winrate</th>
                <th scope="col" className={styles.right}>Raza FX · winrate</th>
              </tr>
            </thead>
            <tbody>
              {globalStandings.map((row: GlobalStanding, index) => (
                <tr key={row.player_id} className={index < 3 ? styles.topRow : ''}>
                  <td data-label="Posición">
                    <span className={`${styles.rank} ${MEDAL_CLASS[index + 1] ?? ''}`}>{index + 1}</span>
                  </td>
                  <td className={styles.left}>
                    <Link to={`/players/${encodeURIComponent(row.player_name)}`} className={styles.playerCell}>
                      <PlayerAvatar name={row.player_name} url={avatars.get(row.player_id)} size={32} />
                      <span className={styles.playerText}>
                        {row.player_name}
                        <span className={styles.playerMeta}>
                          {row.tournaments_participated} {row.tournaments_participated === 1 ? 'torneo' : 'torneos'}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td data-label="1º"><span className={row.first_place_count ? `${styles.count} ${styles.countGold}` : styles.count}>{row.first_place_count}</span></td>
                  <td data-label="2º"><span className={row.second_place_count ? `${styles.count} ${styles.countSilver}` : styles.count}>{row.second_place_count}</span></td>
                  <td data-label="3º"><span className={row.third_place_count ? `${styles.count} ${styles.countBronze}` : styles.count}>{row.third_place_count}</span></td>
                  <td data-label="Torneos">{row.tournaments_participated}</td>
                  <td className={styles.right} data-label="PB">
                    {row.most_played_race_pb ? (
                      <span className={styles.raceCell}>
                        <span className={styles.racePb}><span className={styles.raceTag}>PB </span>{row.most_played_race_pb}</span>
                        <span className={styles.winrate}>{row.winrate_pb.toFixed(1)}%</span>
                      </span>
                    ) : '—'}
                  </td>
                  <td className={styles.right} data-label="FX">
                    {row.most_played_race_bf ? (
                      <span className={styles.raceCell}>
                        <span className={styles.raceFx}><span className={styles.raceTag}>FX </span>{row.most_played_race_bf}</span>
                        <span className={styles.winrate}>{row.winrate_bf.toFixed(1)}%</span>
                      </span>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link to="/tournament-history" className={`${styles.textLink} ${styles.narrowLink}`}>Ver historial completo →</Link>
      </section>

      <section className={styles.lower}>
        <div className={styles.panel}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.panelTitle}>Últimos mazos públicos</h2>
            <Link to="/deck-builder/explorar" className={styles.textLink}>Ver todos →</Link>
          </div>
          {decks.length > 0 ? (
            <ul className={styles.deckList}>{decks.map((deck) => <DeckRow key={deck.id} deck={deck} />)}</ul>
          ) : (
            <p className={styles.muted}>Todavía no hay mazos públicos.</p>
          )}
        </div>

        {raceCounts.length > 0 && latest && (
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>Razas del último torneo</h2>
            <p className={styles.muted}>{latest.tournament.name} · {latest.standings.length} jugadores</p>
            <ul className={styles.raceBars}>
              {raceCounts.slice(0, 6).map(([race, count]) => (
                <li key={race} className={styles.raceBar}>
                  <span className={styles.raceName}>{race}</span>
                  <span className={styles.barTrack}>
                    <span className={styles.barFill} style={{ width: `${(count / maxRace) * 100}%` }} />
                  </span>
                  <span className={styles.raceCount}>{count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};

const MitoxicosHomePage = () => {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className={styles.gate}>
        <h1 className={styles.heroTitle}>Comunidad Mitóxicos</h1>
        <p className={styles.heroText}>Inicia sesión para entrar a la comunidad.</p>
      </div>
    );
  }

  return <MitoxicosHomeContent />;
};

export default MitoxicosHomePage;

/** True once the tournament's start date (YYYY-MM-DD…) is today or earlier. */
function hasStarted(startDate: string | null): boolean {
  if (!startDate) return false;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return startDate.slice(0, 10) <= today;
}
