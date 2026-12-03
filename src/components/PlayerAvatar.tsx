import styles from './PlayerAvatar.module.css';

interface PlayerAvatarProps {
  name: string;
  url?: string | null;
  size?: number;
  highlight?: boolean;
}

/** Foto del jugador, o su inicial si no tiene foto pública. */
export default function PlayerAvatar({ name, url, size = 32, highlight = false }: PlayerAvatarProps) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.45) };
  const className = `${styles.avatar} ${highlight ? styles.highlight : ''}`;
  if (url) {
    return <img src={url} alt="" className={className} style={style} loading="lazy" />;
  }
  return (
    <span className={className} style={style} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
