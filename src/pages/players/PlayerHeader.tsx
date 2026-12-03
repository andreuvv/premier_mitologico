import { Link } from 'react-router-dom';
import styles from './PlayerHeader.module.css';
import type { PlayerSummary, PlayerTournamentData } from './playerStats';

interface PlayerHeaderProps {
  name: string;
  avatarUrl: string | null;
  profileUsername: string | null;
  summary: PlayerSummary;
  hasTournaments: boolean;
  /** Historial del jugador, del más nuevo al más antiguo */
  tournaments?: PlayerTournamentData[];
}

const MONTH_SHORT: Record<string, string> = {
  Enero: 'Ene', Febrero: 'Feb', Marzo: 'Mar', Abril: 'Abr', Mayo: 'May', Junio: 'Jun',
  Julio: 'Jul', Agosto: 'Ago', Septiembre: 'Sep', Octubre: 'Oct', Noviembre: 'Nov', Diciembre: 'Dic',
  January: 'Ene', February: 'Feb', March: 'Mar', April: 'Abr', May: 'May', June: 'Jun',
  July: 'Jul', August: 'Ago', September: 'Sep', October: 'Oct', November: 'Nov', December: 'Dic',
};

/** Foto, trofeos, récord y estadísticas principales de un jugador. */
export default function PlayerHeader({
  name, avatarUrl, profileUsername, summary, hasTournaments, tournaments = [],
}: PlayerHeaderProps) {
  const recent = tournaments
    .filter((t) => t.standing?.final_position)
    .slice(0, 6)
    .reverse();
  const worst = Math.max(4, ...recent.map((t) => t.standing?.final_position ?? 1));

  const trophies = [
    { label: summary.firstPlaceCount === 1 ? 'primero' : 'primeros', count: summary.firstPlaceCount, className: styles.gold },
    { label: summary.secondPlaceCount === 1 ? 'segundo' : 'segundos', count: summary.secondPlaceCount, className: styles.silver },
    { label: summary.thirdPlaceCount === 1 ? 'tercero' : 'terceros', count: summary.thirdPlaceCount, className: styles.bronze },
  ];

  return (
    <div className={styles.wrapper}>
      <section className={styles.profileCard} aria-labelledby="player-name">
        <div className={styles.identity}>
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className={styles.avatar} />
          ) : (
            <span className={styles.avatar} aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
          )}
          <div className={styles.identityText}>
            <h1 id="player-name" className={styles.name}>{name}</h1>
            {hasTournaments && (
              <p className={styles.record}>
                {summary.tournamentsPlayed} {summary.tournamentsPlayed === 1 ? 'torneo' : 'torneos'} · récord {summary.totalWins}-{summary.totalTies}-{summary.totalLosses}
              </p>
            )}
          </div>
        </div>
        {hasTournaments && (
          <ul className={styles.trophies} aria-label="Trofeos">
            {trophies.map((trophy) => (
              <li key={trophy.label} className={`${styles.trophy} ${trophy.count === 0 ? styles.trophyEmpty : ''}`}>
                <span className={`${styles.trophyDot} ${trophy.className}`} aria-hidden="true" />
                {trophy.count} {trophy.label}
              </li>
            ))}
          </ul>
        )}
        {profileUsername && (
          <Link to={`/perfil/${encodeURIComponent(profileUsername)}`} className={styles.profileLink}>
            Ver perfil y mazos
          </Link>
        )}
      </section>

      <div className={styles.side}>
      {hasTournaments && (
        <div className={styles.tiles}>
          <div className={`${styles.tile} ${styles.tilePb}`}>
            <span className={styles.tileLabel}>Winrate PB</span>
            <span className={styles.tileValue}>{summary.winRatePB}%</span>
            <span className={styles.tileSub}>Primer Bloque</span>
          </div>
          <div className={`${styles.tile} ${styles.tileFx}`}>
            <span className={styles.tileLabel}>Winrate FX</span>
            <span className={styles.tileValue}>{summary.winRateBF}%</span>
            <span className={styles.tileSub}>Furia Extendido</span>
          </div>
          <div className={`${styles.tile} ${styles.tilePb}`}>
            <span className={styles.tileLabel}>Raza PB</span>
            <span className={styles.tileValue}>{summary.mostPlayedRacePB ?? '—'}</span>
            <span className={styles.tileSub}>
              {summary.mostPlayedRacePB ? `${summary.mostPlayedRacePBPercentage}% de sus PB` : 'Sin torneos PB'}
            </span>
          </div>
          <div className={`${styles.tile} ${styles.tileFx}`}>
            <span className={styles.tileLabel}>Raza FX</span>
            <span className={styles.tileValue}>{summary.mostPlayedRaceBF ?? '—'}</span>
            <span className={styles.tileSub}>
              {summary.mostPlayedRaceBF ? `${summary.mostPlayedRaceBFPercentage}% de sus FX` : 'Sin torneos FX'}
            </span>
          </div>
        </div>
      )}

      {recent.length > 1 && (
        <section className={styles.chartCard} aria-labelledby="player-chart-title">
          <div className={styles.chartHeader}>
            <h2 id="player-chart-title" className={styles.chartTitle}>Puesto en los últimos {recent.length} torneos</h2>
            <span className={styles.chartHint}>más alto = mejor puesto</span>
          </div>
          <div
            className={styles.chart}
            role="img"
            aria-label={recent.map((t) => `${t.tournamentName}: ${t.standing?.final_position}º`).join(', ')}
          >
            {recent.map((t) => {
              const pos = t.standing?.final_position ?? worst;
              const height = Math.max(12, Math.round(((worst - pos + 1) / worst) * 100));
              return (
                <div key={t.tournamentId} className={styles.bar} title={`${t.tournamentName} · ${pos}º`}>
                  <span className={styles.barValue}>{pos}º</span>
                  <span className={styles.barTrack}>
                    <span className={`${styles.barFill} ${pos === 1 ? styles.barFirst : ''}`} style={{ height: `${height}%` }} />
                  </span>
                  <span className={styles.barLabel}>{MONTH_SHORT[t.month] ?? t.month.slice(0, 3)}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}
      </div>
    </div>
  );
}
