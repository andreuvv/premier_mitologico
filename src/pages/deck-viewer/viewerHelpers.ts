import type { DeckEntry } from './deckViewerUtils';
import styles from './DeckViewer.module.css';

/** Card type key ("Aliado", "Talisman", …) → CSS colour class. */
const TYPE_CLASS: Record<string, string> = {
  Aliado: styles.tAliado,
  Talisman: styles.tTalisman,
  Totem: styles.tTotem,
  Oro: styles.tOro,
  Arma: styles.tArma,
};

export function typeClass(type: string): string {
  return TYPE_CLASS[type] ?? '';
}

export const groupTotal = (items: DeckEntry[]) => items.reduce((sum, item) => sum + item.count, 0);
