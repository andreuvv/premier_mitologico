import type { APIPlayer } from '../../services/fixtureAPI';
import PlayerAvatar from '../../components/PlayerAvatar';
import { usePlayerAvatars } from '../premier/usePlayerAvatars';
import styles from '../PlayersPage.module.css';

interface PlayersSidebarProps {
  players: APIPlayer[];
  selectedPlayerId: number | null;
  loading: boolean;
  error: string | null;
  open: boolean;
  isNarrow: boolean;
  onSelect: (player: APIPlayer) => void;
  onClose: () => void;
}

export default function PlayersSidebar({ players, selectedPlayerId, loading, error, open, isNarrow, onSelect, onClose }: PlayersSidebarProps) {
  const avatars = usePlayerAvatars();
  return (
    <aside
      id="players-sidebar"
      className={`${styles.sidebar} ${open ? styles.sidebarOpen : ''}`}
      aria-hidden={isNarrow && !open}
      inert={isNarrow && !open ? true : undefined}
    >
      <div className={styles.sidebarHeader}>
        <span className={styles.sidebarTitle}>Jugadores</span>
        {!loading && players.length > 0 && <span className={styles.sidebarCount}>{players.length}</span>}
        <button
          type="button"
          className={styles.closeSidebar}
          onClick={onClose}
        >
          ✕
        </button>
      </div>

      {loading ? (
        <div className={styles.loadingSpinner}>Cargando...</div>
      ) : error ? (
        <div className={styles.error}>{error}</div>
      ) : players.length === 0 ? (
        <p className={styles.noData}>No hay jugadores disponibles</p>
      ) : (
        <ul className={styles.playersList}>
          {players.map(player => (
            <li key={player.id}>
              <button
                type="button"
                className={`${styles.playerButton} ${
                  selectedPlayerId === player.id ? styles.active : ''
                }`}
                onClick={() => onSelect(player)}
                aria-current={selectedPlayerId === player.id ? 'page' : undefined}
              >
                <PlayerAvatar name={player.name} url={avatars.get(player.id)} size={30} highlight={selectedPlayerId === player.id} />
                <span>{player.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
