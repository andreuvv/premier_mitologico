import { useEffect, useState } from 'react';
import { FaArrowRight, FaEye } from 'react-icons/fa';
import CardTypeIcon from './CardTypeIcon';
import styles from './FormatSummaryRow.module.css';
import { BanListFormat } from '../types/banlist';
import { FormatSummary } from '../data/banlistSummary';
import CardDetailModal from './CardDetailModal';
import { CollectionCard, CollectionFormat } from '../types/collection';
import { loadCollectionCards } from '../services/collectionService';
import { cardKindLabel } from '../utils/cardLabels';

type Props = {
  summaries: Record<BanListFormat, FormatSummary[]>;
  /** Mes del resumen, para la vista previa de la carta */
  month?: string;
};

const FORMATS: { key: BanListFormat; label: string; short: string; family: 'pb' | 'fx' }[] = [
  { key: BanListFormat.PRIMER_BLOQUE_LIBRE, label: 'PB Racial Libre', short: 'PB Libre', family: 'pb' },
  { key: BanListFormat.PRIMER_BLOQUE_EDICION, label: 'PB Racial Edición', short: 'PB Edición', family: 'pb' },
  { key: BanListFormat.BLOQUE_FURIA_LIBRE, label: 'FX Racial Libre', short: 'FX Libre', family: 'fx' },
  { key: BanListFormat.BLOQUE_FURIA_RAGNAROK, label: 'FX Racial Ragnarok', short: 'FX Ragnarok', family: 'fx' },
];

const statusClass = (label: string): string => {
  const normalized = label.toLowerCase();
  if (normalized.includes('banead')) return styles.statusBanned;
  if (normalized.includes('x1')) return styles.statusX1;
  if (normalized.includes('x2')) return styles.statusX2;
  return styles.statusFree;
};

type CardLookup = {
  all: CollectionCard[];
  byId: Map<CollectionCard['id'], CollectionCard>;
  byName: Map<string, CollectionCard>;
};

// Los catálogos completos pesan varios MB: solo se descargan al abrir el detalle de una carta.
let cardLookupRequest: Promise<CardLookup> | null = null;

function loadCardLookup(): Promise<CardLookup> {
  if (!cardLookupRequest) {
    cardLookupRequest = Promise.all([
      loadCollectionCards(CollectionFormat.PRIMER_BLOQUE),
      loadCollectionCards(CollectionFormat.FURIA_EXTENDIDO),
    ]).then(([pbCatalog, fxCatalog]) => {
      const all = [...pbCatalog.data.CardCatalog.cards, ...fxCatalog.data.CardCatalog.cards];
      const byId = new Map(all.map((card) => [card.id, card] as const));
      const byName = new Map<string, CollectionCard>();
      all.forEach((card) => byName.set(card.name.toLowerCase(), card));
      return { all, byId, byName };
    });
    cardLookupRequest.catch(() => {
      cardLookupRequest = null;
    });
  }
  return cardLookupRequest;
}

function resolveCollectionCard(item: FormatSummary, lookup: CardLookup): CollectionCard | null {
  if (item.cardId) {
    const byId = lookup.byId.get(item.cardId);
    if (byId) return byId;
  }
  const byName = lookup.byName.get(item.card.toLowerCase());
  if (byName) return byName;
  if (item.imageUrl) {
    return lookup.all.find((card) => card.imageUrl === item.imageUrl) ?? null;
  }
  return null;
}

export default function FormatSummaryRow({ summaries, month }: Props) {
  const [openPreview, setOpenPreview] = useState<string | null>(null);
  // En celular se ve un formato a la vez, elegido con las pestañas
  const [activeFormat, setActiveFormat] = useState<BanListFormat>(
    () => FORMATS.find(({ key }) => (summaries[key] ?? []).length > 0)?.key ?? FORMATS[0].key,
  );
  const [selectedCard, setSelectedCard] = useState<CollectionCard | null>(null);
  const [modalCards, setModalCards] = useState<CollectionCard[]>([]);
  const [loadingCard, setLoadingCard] = useState(false);
  // Razas de las cartas: los catálogos se piden cuando la página ya está quieta
  const [lookup, setLookup] = useState<CardLookup | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      loadCardLookup()
        .then((result) => {
          if (!cancelled) setLookup(result);
        })
        .catch(() => undefined);
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const openCard = async (item: FormatSummary, formatItems: FormatSummary[]) => {
    if (loadingCard) return;
    setLoadingCard(true);
    try {
      const lookup = await loadCardLookup();
      const card = resolveCollectionCard(item, lookup);
      if (!card) return;
      setModalCards(
        formatItems
          .map((formatItem) => resolveCollectionCard(formatItem, lookup))
          .filter((formatCard): formatCard is CollectionCard => formatCard !== null),
      );
      setSelectedCard(card);
    } catch (error) {
      console.error('Error loading collection cards for banlist summary:', error);
    } finally {
      setLoadingCard(false);
    }
  };

  return (
    <div className={styles.wrapper} aria-busy={loadingCard}>
      <div className={styles.tabs} role="tablist" aria-label="Formato">
        {FORMATS.map(({ key, label, short, family }) => {
          const selected = activeFormat === key;
          const total = (summaries[key] ?? []).length;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`${styles.tab} ${selected ? styles.tabOn : ''}`}
              onClick={() => setActiveFormat(key)}
              aria-label={`${label}: ${total} ${total === 1 ? 'cambio' : 'cambios'}`}
            >
              <span className={`${styles.dot} ${family === 'pb' ? styles.dotPb : styles.dotFx}`} aria-hidden="true" />
              <span>{short}</span>
              <span className={styles.tabCount}>{total}</span>
            </button>
          );
        })}
      </div>
      <div className={styles.columns}>
        {FORMATS.map(({ key, label, family }) => {
          const items = summaries[key] ?? [];
          return (
            <section
              key={key}
              className={`${styles.column} ${activeFormat === key ? '' : styles.columnInactive}`}
              aria-label={label}
            >
              <div className={styles.columnHeader}>
                <span className={`${styles.dot} ${family === 'pb' ? styles.dotPb : styles.dotFx}`} aria-hidden="true" />
                <h3 className={styles.columnTitle}>{label}</h3>
                <span className={styles.count}>
                  {items.length} {items.length === 1 ? 'cambio' : 'cambios'}
                </span>
              </div>

              {items.length === 0 ? (
                <p className={styles.empty}>Sin cambios este mes.</p>
              ) : (
                <ul className={styles.list}>
                  {items.map((item) => {
                    const previewKey = `${key}-${item.card}`;
                    const isOpen = openPreview === previewKey;
                    return (
                      <li key={previewKey} className={`${styles.item} ${isOpen ? styles.itemOpen : ''}`}>
                        <div className={styles.itemTop}>
                          <button
                            type="button"
                            className={styles.cardButton}
                            onClick={() => openCard(item, items)}
                            aria-label={`Ver la carta ${item.card}`}
                          >
                            <span className={styles.cardName}>{item.card}</span>
                            {item.cardType && (
                              <span className={styles.cardType}>
                                <CardTypeIcon type={item.cardType} className={styles.typeIcon} />
                                {cardKindLabel(item.cardType, lookup ? resolveCollectionCard(item, lookup)?.race : undefined)}
                              </span>
                            )}
                          </button>
                          {item.imageUrl && (
                            <button
                              type="button"
                              className={styles.eyeButton}
                              aria-label={isOpen ? `Ocultar imagen de ${item.card}` : `Ver imagen de ${item.card}`}
                              aria-pressed={isOpen}
                              onClick={() => setOpenPreview(isOpen ? null : previewKey)}
                            >
                              <FaEye aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        {item.imageUrl && (
                          <span className={`${styles.preview} ${family === 'pb' ? styles.previewPb : styles.previewFx}`} aria-hidden="true">
                            <img src={item.imageUrl} alt="" loading="lazy" />
                            {month && <span className={styles.previewMonth}>Ban List · {month}</span>}
                          </span>
                        )}

                        <span className={styles.change}>
                          <span className={`${styles.status} ${statusClass(item.pastMonth)}`}>{item.pastMonth}</span>
                          <FaArrowRight className={styles.changeArrow} aria-label="pasa a" />
                          <span className={`${styles.status} ${statusClass(item.currentMonth)}`}>{item.currentMonth}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          cards={modalCards.length > 1 ? modalCards : undefined}
          onNavigate={modalCards.length > 1 ? setSelectedCard : undefined}
          onClose={() => { setSelectedCard(null); setModalCards([]); }}
        />
      )}
    </div>
  );
}

