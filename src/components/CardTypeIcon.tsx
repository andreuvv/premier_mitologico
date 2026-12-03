import { FaChessRook, FaCoins, FaRegStar, FaRegUser } from 'react-icons/fa';
import { GiCrossedSwords } from 'react-icons/gi';

const ICONS: Record<string, typeof FaRegUser> = {
  ALIADO: FaRegUser,
  TALISMAN: FaRegStar,
  TOTEM: FaChessRook,
  ARMA: GiCrossedSwords,
  ORO: FaCoins,
};

/** Small icon for a card type (Aliado, Talismán, Tótem, Arma, Oro). */
export default function CardTypeIcon({ type, className }: { type?: string | null; className?: string }) {
  const key = (type ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const Icon = ICONS[key];
  return Icon ? <Icon aria-hidden="true" className={className} /> : null;
}
