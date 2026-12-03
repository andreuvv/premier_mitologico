import { Link } from 'react-router-dom';
import { FaArrowRight } from 'react-icons/fa';
import FormatSummaryRow from '../components/FormatSummaryRow';
import OfficialDocuments from '../components/OfficialDocuments';
import MitoxicosLoader from '../components/loading/MitoxicosLoader';
import LoadingOverlay from '../components/loading/LoadingOverlay';
import { useHomePageLoad } from '../hooks/useHomePageLoad';
import { useAuth } from '../hooks/useAuth';
import { FORMAT_BANNER_FX_IMAGE, FORMAT_BANNER_PB_IMAGE } from '../config/loadingAssets';
import styles from './HomePage.module.css';

const PORTALS = [
  {
    family: 'pb' as const,
    format: 'pb',
    tag: 'PB',
    subformats: 'Racial Edición · Racial Libre',
    shortSubformats: 'Edición · Libre',
    title: 'Primer Bloque Extendido',
    art: FORMAT_BANNER_PB_IMAGE,
  },
  {
    family: 'fx' as const,
    format: 'fx',
    tag: 'FX',
    subformats: 'Racial Libre · Racial Ragnarok',
    shortSubformats: 'Libre · Ragnarok',
    title: 'Furia Extendido',
    art: FORMAT_BANNER_FX_IMAGE,
  },
];

const HomePage = () => {
  const { user } = useAuth();
  const { isReady, progress, summaries, summaryMonth } = useHomePageLoad();

  if (!isReady) {
    return (
      <LoadingOverlay visible>
        <MitoxicosLoader progress={progress} message="Cargando..." size="lg" />
      </LoadingOverlay>
    );
  }

  const monthLabel = summaryMonth ? summaryMonth.replace(/\s+de\s+/i, ' ').toLowerCase() : '';

  return (
    <div className={styles.page}>
      <section className={styles.portals} aria-label="Formatos">
        {PORTALS.map((portal) => (
          <Link
            key={portal.family}
            to={`/coleccion?format=${portal.format}`}
            className={`${styles.portal} ${portal.family === 'pb' ? styles.portalPb : styles.portalFx}`}
          >
            <img src={portal.art} alt="" aria-hidden="true" className={styles.portalArt} />
            <div className={styles.portalTop}>
              <span className={styles.portalTag}>{portal.tag}</span>
              <span className={styles.portalSubformats}>
                <span className={styles.wideOnly}>{portal.subformats}</span>
                <span className={styles.narrowOnly}>{portal.shortSubformats}</span>
              </span>
            </div>
            <div>
              <div className={styles.portalKicker}>Explorar cartas de</div>
              <div className={styles.portalTitle}>{portal.title}</div>
            </div>
            <span className={styles.portalCta}>
              Ir a la colección <FaArrowRight aria-hidden="true" />
            </span>
          </Link>
        ))}
      </section>

      <section className={styles.ban} aria-labelledby="home-ban-title">
        <div className={styles.banHeader}>
          <div>
            <h2 id="home-ban-title" className={styles.sectionTitle}>
              Ban List{monthLabel ? ` · ${monthLabel}` : ''}
            </h2>
            <p className={styles.sectionLead}>
              <span className={styles.wideOnly}>Qué cambió este mes. </span>
              Las cartas no mencionadas mantienen su restricción<span className={styles.wideOnly}> anterior</span>.
            </p>
          </div>
          <Link to="/banlist" className={styles.primaryLink}>Ver Ban List completa</Link>
        </div>
        <FormatSummaryRow summaries={summaries} month={monthLabel} />
        <Link to="/banlist" className={`${styles.primaryLink} ${styles.bottomLink}`}>Ver Ban List completa</Link>
      </section>

      <section className={styles.lower}>
        <OfficialDocuments />
        {user && (
          <Link to="/mitoxicos" className={styles.communityCard}>
            <img
              src={`${import.meta.env.BASE_URL}assets/images/mitoxicos_logo_color.webp`}
              alt=""
              width={120}
              height={120}
              className={styles.communityLogo}
            />
            <h2 className={styles.communityTitle}>Comunidad Mitóxicos</h2>
            <p className={styles.communityText}>
              Torneo Premier del grupo, tabla en vivo, jugadores e historial de torneos.
            </p>
            <span className={styles.communityCta}>Entrar a la comunidad →</span>
          </Link>
        )}
      </section>
    </div>
  );
};

export default HomePage;
