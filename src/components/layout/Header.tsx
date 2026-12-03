import { useState, useEffect, useRef, useCallback } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FaHome, FaBan, FaBook, FaLayerGroup, FaExchangeAlt, FaThLarge, FaFolderOpen,
  FaUsers, FaTrophy, FaHistory, FaUserFriends, FaInfoCircle, FaBlog, FaTools,
  FaChevronDown, FaTimes, FaBars, FaArrowLeft,
} from 'react-icons/fa';
import { useActiveTournamentCard } from '../../hooks/useActiveTournamentCard';
import { useAuth } from '../../hooks/useAuth';
import { loadProfileById } from '../../hooks/useUserProfile';
import { fixtureAPI } from '../../services/fixtureAPI';
import AuthModal from '../auth/AuthModal';
import styles from './Header.module.css';

type NavItem = {
  to: string;
  label: string;
  icon: ReactNode;
  match: (pathname: string) => boolean;
  badge?: string;
  requiresUser?: boolean;
};

const startsWithAny = (pathname: string, prefixes: string[]) =>
  prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

const isCommunityPath = (pathname: string) =>
  startsWithAny(pathname, [
    '/mitoxicos', '/torneo-premier', '/fixture', '/standings', '/players',
    '/tournament-history', '/tournament-info', '/admin/torneo', '/blog',
  ]);

const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { pathname } = location;
  const { user, signOut, loading: authLoading } = useAuth();
  const [menuSheet, setMenuSheet] = useState<'menu' | 'account' | null>(null);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [premierPlayerName, setPremierPlayerName] = useState<string | null>(null);
  const [premierPlayerId, setPremierPlayerId] = useState<number | null>(null);
  const communityRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const { tournament: activeTournament } = useActiveTournamentCard();
  const monthYear = activeTournament?.monthYear ?? '';

  const inCommunity = isCommunityPath(pathname);
  const username = user?.user_metadata?.username ?? user?.email?.split('@')[0] ?? 'Usuario';
  const initial = username.trim().charAt(0).toUpperCase() || '?';

  useEffect(() => {
    if (!user) {
      setPremierPlayerName(null);
      setPremierPlayerId(null);
      return;
    }

    let cancelled = false;

    (async () => {
      const profile = await loadProfileById(user.id);
      if (cancelled || !profile?.premier_player_id) {
        if (!cancelled) {
          setPremierPlayerName(null);
          setPremierPlayerId(null);
        }
        return;
      }

      try {
        const players = await fixtureAPI.getPremierPlayers();
        const player = players.find((p) => p.id === profile.premier_player_id);
        if (!cancelled) {
          setPremierPlayerName(player?.name ?? null);
          setPremierPlayerId(profile.premier_player_id);
        }
      } catch {
        if (!cancelled) {
          setPremierPlayerName(null);
          setPremierPlayerId(profile.premier_player_id);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [user]);

  const closeAll = useCallback(() => {
    setMenuSheet(null);
    setCommunityOpen(false);
    setAccountOpen(false);
  }, []);

  // Cerrar menús al cambiar de página
  const [lastPathname, setLastPathname] = useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setMenuSheet(null);
    setCommunityOpen(false);
    setAccountOpen(false);
  }

  // Cerrar desplegables al hacer clic fuera o con Escape
  useEffect(() => {
    if (!communityOpen && !accountOpen) return;

    const handleClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (communityOpen && communityRef.current && !communityRef.current.contains(target)) setCommunityOpen(false);
      if (accountOpen && accountRef.current && !accountRef.current.contains(target)) setAccountOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCommunityOpen(false);
        setAccountOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [communityOpen, accountOpen]);

  // Panel inferior (celular): bloquear scroll, Escape y foco
  useEffect(() => {
    if (!menuSheet) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuSheet(null);
    };
    document.addEventListener('keydown', handleKey);
    sheetRef.current?.querySelector<HTMLElement>('button, a')?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuSheet]);

  const handleSignOutClick = () => {
    closeAll();
    setSignOutConfirmOpen(true);
  };

  const handleStatsClick = () => {
    if (!premierPlayerName) return;
    closeAll();
    navigate(`/players/${encodeURIComponent(premierPlayerName)}`);
  };

  const publicItems: NavItem[] = [
    { to: '/', label: 'Inicio', icon: <FaHome />, match: (p) => p === '/' },
    { to: '/banlist', label: 'Ban List', icon: <FaBan />, match: (p) => startsWithAny(p, ['/banlist']) },
    { to: '/coleccion', label: 'Cartas', icon: <FaBook />, match: (p) => startsWithAny(p, ['/coleccion']) },
    { to: '/deck-builder', label: 'Mazos', icon: <FaLayerGroup />, match: (p) => startsWithAny(p, ['/deck-builder']) },
    { to: '/reworks', label: 'Reworks', icon: <FaExchangeAlt />, match: (p) => startsWithAny(p, ['/reworks']) },
    { to: '/game-formats', label: 'Formatos', icon: <FaThLarge />, match: (p) => startsWithAny(p, ['/game-formats']) },
    { to: '/carpeta', label: 'Carpeta', icon: <FaFolderOpen />, match: (p) => startsWithAny(p, ['/carpeta']), requiresUser: true },
  ];

  const communityItems: NavItem[] = [
    { to: '/mitoxicos', label: 'Comunidad', icon: <FaUsers />, match: (p) => startsWithAny(p, ['/mitoxicos']) },
    {
      to: '/torneo-premier', label: 'Torneo Premier', icon: <FaTrophy />, badge: monthYear || undefined,
      match: (p) => startsWithAny(p, ['/torneo-premier', '/fixture', '/standings']),
    },
    { to: '/players', label: 'Jugadores', icon: <FaUserFriends />, match: (p) => startsWithAny(p, ['/players']) },
    { to: '/tournament-history', label: 'Historial', icon: <FaHistory />, match: (p) => startsWithAny(p, ['/tournament-history']) },
    { to: '/tournament-info', label: 'Info Torneo', icon: <FaInfoCircle />, match: (p) => startsWithAny(p, ['/tournament-info']) },
    { to: '/blog', label: 'Blog', icon: <FaBlog />, match: (p) => startsWithAny(p, ['/blog']) },
    ...(premierPlayerId === 1
      ? [{ to: '/admin/torneo', label: 'Admin torneo', icon: <FaTools />, match: (p: string) => startsWithAny(p, ['/admin/torneo']) }]
      : []),
  ];

  const desktopItems = (inCommunity && user ? communityItems : publicItems)
    .filter((item) => !item.requiresUser && item.to !== '/admin/torneo');

  const renderDesktopLink = (item: NavItem) => {
    const active = item.match(pathname);
    return (
      <Link
        key={item.to}
        to={item.to}
        className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
        aria-current={active ? 'page' : undefined}
      >
        {item.label}
      </Link>
    );
  };

  const renderTile = (item: NavItem) => {
    const active = item.match(pathname);
    return (
      <li key={item.to}>
        <Link
          to={item.to}
          className={`${styles.tile} ${active ? styles.tileActive : ''}`}
          aria-current={active ? 'page' : undefined}
        >
          <span className={styles.tileIcon} aria-hidden="true">{item.icon}</span>
          <span>{item.label}</span>
        </Link>
      </li>
    );
  };

  const accountLinks = (
    <>
      <Link to="/perfil" className={styles.menuItem} onClick={closeAll}>Mi perfil</Link>
      <Link to="/deck-builder" className={styles.menuItem} onClick={closeAll}>Mis mazos</Link>
      <Link to="/carpeta" className={styles.menuItem} onClick={closeAll}>Mi carpeta</Link>
      <button
        type="button"
        className={styles.menuItem}
        onClick={handleStatsClick}
        disabled={!premierPlayerName}
        title={premierPlayerName ? undefined : 'Tu cuenta no está vinculada a un jugador'}
      >
        Mis estadísticas
      </button>
    </>
  );

  const avatar = (size: 'sm' | 'md') => (
    <span className={`${styles.avatar} ${size === 'md' ? styles.avatarMd : ''}`} aria-hidden="true">{initial}</span>
  );

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <div className={styles.brandSlot}>
          <Link to={inCommunity && user ? '/mitoxicos' : '/'} className={styles.brand}>
            <img
              src={`${import.meta.env.BASE_URL}assets/images/mitoxicos_logo_color.webp`}
              alt=""
              width={48}
              height={48}
              className={styles.logo}
            />
            <span className={styles.wordmark}>Mitóxicos</span>
          </Link>
        </div>

        <nav aria-label="Principal" className={styles.nav}>
          {desktopItems.map(renderDesktopLink)}
        </nav>

        <div className={styles.actions}>
          {user && (
            inCommunity ? (
              <Link to="/" className={`${styles.pill} ${styles.desktopOnly}`}>
                <FaArrowLeft aria-hidden="true" /> Cartas y juego
              </Link>
            ) : (
              <div className={`${styles.dropdownWrap} ${styles.desktopOnly}`} ref={communityRef}>
                <button
                  type="button"
                  className={`${styles.pill} ${styles.pillAccent}`}
                  aria-expanded={communityOpen}
                  aria-haspopup="true"
                  onClick={() => { setCommunityOpen((open) => !open); setAccountOpen(false); }}
                >
                  Comunidad Mitóxicos <FaChevronDown aria-hidden="true" className={styles.chevron} />
                </button>
                {communityOpen && (
                  <div className={styles.dropdown}>
                    {communityItems.map((item) => (
                      <Link key={item.to} to={item.to} className={styles.menuItem} onClick={closeAll}>
                        <span className={styles.menuIcon} aria-hidden="true">{item.icon}</span>
                        {item.label}
                        {item.badge && <span className={styles.menuBadge}>{item.badge}</span>}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {user ? (
            <>
              <div className={`${styles.dropdownWrap} ${styles.desktopOnly}`} ref={accountRef}>
                <button
                  type="button"
                  className={styles.accountChip}
                  aria-expanded={accountOpen}
                  aria-haspopup="true"
                  aria-label={`Mi cuenta: ${username}`}
                  onClick={() => { setAccountOpen((open) => !open); setCommunityOpen(false); }}
                >
                  {avatar('sm')}
                  <span className={styles.accountName}>{username}</span>
                </button>
                {accountOpen && (
                  <div className={`${styles.dropdown} ${styles.dropdownRight}`}>
                    {accountLinks}
                    <hr className={styles.menuDivider} />
                    <button type="button" className={styles.menuItem} onClick={handleSignOutClick}>Cerrar sesión</button>
                  </div>
                )}
              </div>
              <button
                type="button"
                className={`${styles.iconButton} ${styles.mobileOnly} ${styles.avatarButton}`}
                aria-label={`Mi cuenta: ${username}`}
                aria-haspopup="dialog"
                onClick={() => setMenuSheet('account')}
              >
                {avatar('md')}
              </button>
            </>
          ) : authLoading ? (
            <span className={styles.authPlaceholder} aria-hidden="true" />
          ) : (
            <button type="button" className={styles.loginButton} onClick={() => setAuthModalOpen(true)}>
              Entrar
            </button>
          )}

          <button
            type="button"
            className={`${styles.iconButton} ${styles.mobileOnly}`}
            aria-label="Abrir menú"
            aria-haspopup="dialog"
            onClick={() => setMenuSheet('menu')}
          >
            <FaBars aria-hidden="true" />
          </button>
        </div>
      </div>

      {menuSheet && createPortal(
        <div className={styles.sheetLayer}>
          <div className={styles.sheetBackdrop} onClick={() => setMenuSheet(null)} aria-hidden="true" />
          <div
            ref={sheetRef}
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-sheet-title"
          >
            <span className={styles.sheetHandle} aria-hidden="true" />
            <div className={styles.sheetHeader}>
              <h2 id="menu-sheet-title" className={styles.sheetTitle}>
                {menuSheet === 'menu' ? 'Menú' : 'Mi cuenta'}
              </h2>
              <button type="button" className={styles.iconButtonPlain} aria-label="Cerrar" onClick={() => setMenuSheet(null)}>
                <FaTimes aria-hidden="true" />
              </button>
            </div>

            {menuSheet === 'menu' && (
              <>
                <section className={styles.sheetGroup} aria-labelledby="menu-group-cartas">
                  <h3 id="menu-group-cartas" className={styles.sheetGroupTitle}>Cartas y juego</h3>
                  <ul className={styles.tileGrid}>
                    {/* La carpeta vive en la tarjeta de la cuenta («Mi carpeta») */}
                    {publicItems.filter((item) => !item.requiresUser).map(renderTile)}
                  </ul>
                </section>
                {user && (
                  <section className={styles.sheetGroup} aria-labelledby="menu-group-comunidad">
                    <h3 id="menu-group-comunidad" className={`${styles.sheetGroupTitle} ${styles.sheetGroupTitleAccent}`}>
                      <Link to="/mitoxicos" className={styles.sheetGroupLink}>Comunidad Mitóxicos ›</Link>
                    </h3>
                    <ul className={styles.tileGrid}>
                      {communityItems.filter((item) => item.to !== '/mitoxicos').map(renderTile)}
                    </ul>
                  </section>
                )}
              </>
            )}

            {user ? (
              <section className={styles.accountCard} aria-label="Cuenta">
                <div className={styles.accountCardHeader}>
                  {avatar('md')}
                  <span className={styles.accountCardName}>{username}</span>
                  <button type="button" className={styles.signOutButton} onClick={handleSignOutClick}>Cerrar sesión</button>
                </div>
                <div className={styles.accountGrid}>{accountLinks}</div>
              </section>
            ) : (
              <button
                type="button"
                className={styles.sheetLogin}
                onClick={() => { setMenuSheet(null); setAuthModalOpen(true); }}
              >
                Entrar
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}

      {authModalOpen && createPortal(<AuthModal onClose={() => setAuthModalOpen(false)} />, document.body)}

      {signOutConfirmOpen && createPortal(
        <div className={styles.signOutOverlay} onClick={() => setSignOutConfirmOpen(false)}>
          <div
            className={styles.signOutModal}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="sign-out-text"
            onClick={(event) => event.stopPropagation()}
          >
            <p id="sign-out-text" className={styles.signOutText}>¿Seguro que quieres cerrar sesión?</p>
            <div className={styles.signOutActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setSignOutConfirmOpen(false)}>
                Cancelar
              </button>
              <button type="button" className={styles.primaryButton} onClick={() => { signOut(); setSignOutConfirmOpen(false); }}>
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </header>
  );
};

export default Header;
