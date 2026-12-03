import { FaGithub } from 'react-icons/fa';
import styles from './Footer.module.css';

const Footer = () => {
  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <p className={styles.text}>
          Plataforma independiente de una comunidad de jugadores de Mitos y Leyendas. No está asociada a
          Fenix Entertainment S.P.A.; Mitos y Leyendas es marca registrada de sus dueños.
        </p>
        <a
          href="https://github.com/andreuvv"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.githubLink}
        >
          <FaGithub aria-hidden="true" />
          GitHub
        </a>
      </div>
    </footer>
  );
};

export default Footer;
