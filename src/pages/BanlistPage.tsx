import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FaArrowRight, FaEye, FaSearch } from 'react-icons/fa';
import { BanListFormat, BanListCategory, BanListData, BanListCard } from '../types/banlist';
import { CollectionCard, CollectionFormat } from '../types/collection';
import { loadBanlist } from '../services/banlistService';
import { loadCollectionCards } from '../services/collectionService';
import { getLatestTwoMonthlyBanlists, MonthlyBanlistSnapshot } from '../services/monthlyBanlistService';
import { useIsAdmin } from '../hooks/useIsAdmin';
import BanlistEditorModal from '../components/BanlistEditorModal';
import CardDetailModal from '../components/CardDetailModal';
import SectionLoader from '../components/loading/SectionLoader';
import { banlistSummaries, ChangeType, FormatSummary, lastUpdateMonth } from '../data/banlistSummary';
import { cardKindLabel } from '../utils/cardLabels';
import CardTypeIcon from '../components/CardTypeIcon';
import styles from './BanlistPage.module.css';

const formatToSlug: Record<BanListFormat, string> = {
  [BanListFormat.PRIMER_BLOQUE_LIBRE]: 'pb-libre',
  [BanListFormat.PRIMER_BLOQUE_EDICION]: 'pb-edition',
  [BanListFormat.BLOQUE_FURIA_LIBRE]: 'bf-libre',
  [BanListFormat.BLOQUE_FURIA_RAGNAROK]: 'bf-ragnarok',
};

const slugToFormat = Object.entries(formatToSlug).reduce((acc, [format, slug]) => {
  acc[slug] = format as BanListFormat;
  return acc;
}, {} as Record<string, BanListFormat>);

const FORMAT_TABS: {
  format: BanListFormat;
  label: string;
  labelLine1: string;
  labelLine2: string;
  isPb: boolean;
}[] = [
  {
    format: BanListFormat.PRIMER_BLOQUE_EDICION,
    label: 'Primer Bloque Racial Edición',
    labelLine1: 'PB Racial',
    labelLine2: 'Edición',
    isPb: true,
  },
  {
    format: BanListFormat.PRIMER_BLOQUE_LIBRE,
    label: 'Primer Bloque Racial Libre',
    labelLine1: 'PB Racial',
    labelLine2: 'Libre',
    isPb: true,
  },
  {
    format: BanListFormat.BLOQUE_FURIA_LIBRE,
    label: 'Furia Extendido Racial Libre',
    labelLine1: 'FX Racial',
    labelLine2: 'Libre',
    isPb: false,
  },
  {
    format: BanListFormat.BLOQUE_FURIA_RAGNAROK,
    label: 'Furia Extendido Racial Ragnarok',
    labelLine1: 'FX Racial',
    labelLine2: 'Ragnarok',
    isPb: false,
  },
];

const CATEGORY_SECTIONS: {
  category: BanListCategory;
  label: string;
  key: keyof Pick<BanListData, 'banned' | 'limitedX1' | 'limitedX2'>;
  panelClass: string;
  hint: string;
}[] = [
  { category: BanListCategory.BANNED, label: 'Baneadas', key: 'banned', panelClass: 'categoryBanned', hint: 'No se pueden usar' },
  { category: BanListCategory.LIMITED_X1, label: 'Limitadas x1', key: 'limitedX1', panelClass: 'categoryX1', hint: 'Máximo 1 copia por mazo' },
  { category: BanListCategory.LIMITED_X2, label: 'Limitadas x2', key: 'limitedX2', panelClass: 'categoryX2', hint: 'Máximo 2 copias por mazo' },
];

const statusClass = (label: string): string => {
  const normalized = label.toLowerCase();
  if (normalized.includes('banead')) return styles.statusBanned;
  if (normalized.includes('x1')) return styles.statusX1;
  if (normalized.includes('x2')) return styles.statusX2;
  return styles.statusFree;
};

const getMonthYearLabel = (lastUpdated: string): string => {
  const monthMatch = lastUpdated.match(/^(\d{4})-(\d{2})/);
  if (monthMatch) {
    const year = Number(monthMatch[1]);
    const month = Number(monthMatch[2]);
    const safeLocalDate = new Date(year, month - 1, 15);
    return safeLocalDate
      .toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
      .replace(/^\w/, c => c.toUpperCase());
  }

  return new Date(lastUpdated)
    .toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
    .replace(/^\w/, c => c.toUpperCase());
};

const formatDateFromYearMonth = (year: number, month: number): string => {
  return getMonthYearLabel(`${year}-${String(month).padStart(2, '0')}-01`);
};

type RestrictionStatus = 'banned' | 'limitedX1' | 'limitedX2';

const getRestrictionLabel = (status?: RestrictionStatus): string => {
  if (!status) return 'Liberada';
  if (status === 'banned') return 'Baneada';
  if (status === 'limitedX1') return 'Limitada x1';
  return 'Limitada x2';
};

const getStatusRank = (status?: RestrictionStatus): number => {
  if (!status) return 0;
  if (status === 'limitedX2') return 1;
  if (status === 'limitedX1') return 2;
  return 3;
};

const buildStatusMap = (banlist: BanListData): Map<string, { status: RestrictionStatus; card: BanListCard }> => {
  const map = new Map<string, { status: RestrictionStatus; card: BanListCard }>();

  banlist.banned.forEach(card => {
    map.set(card.name.toLowerCase(), { status: 'banned', card });
  });
  banlist.limitedX1.forEach(card => {
    map.set(card.name.toLowerCase(), { status: 'limitedX1', card });
  });
  banlist.limitedX2.forEach(card => {
    map.set(card.name.toLowerCase(), { status: 'limitedX2', card });
  });

  return map;
};

const compareBanlistChanges = (previous: BanListData, current: BanListData): FormatSummary[] => {
  const previousMap = buildStatusMap(previous);
  const currentMap = buildStatusMap(current);
  const allNames = new Set<string>([...previousMap.keys(), ...currentMap.keys()]);

  const changes: FormatSummary[] = [];

  allNames.forEach(nameKey => {
    const prevEntry = previousMap.get(nameKey);
    const currEntry = currentMap.get(nameKey);

    if (prevEntry?.status === currEntry?.status) {
      return;
    }

    let changeType: ChangeType;

    if (!currEntry) {
      changeType = 'positive';
    } else if (currEntry.status === 'banned') {
      changeType = 'negative';
    } else if (!prevEntry && currEntry.status === 'limitedX2') {
      changeType = 'neutral';
    } else if (!prevEntry && currEntry.status === 'limitedX1') {
      changeType = 'negativeSoft';
    } else {
      const prevRank = getStatusRank(prevEntry?.status);
      const currRank = getStatusRank(currEntry.status);
      const diff = currRank - prevRank;

      if (diff > 0) {
        changeType = diff > 1 ? 'negative' : 'negativeSoft';
      } else if (diff < 0) {
        changeType = Math.abs(diff) > 1 ? 'positive' : 'positiveSoft';
      } else {
        changeType = 'neutral';
      }
    }

    const banListCard = currEntry?.card ?? prevEntry?.card;

    changes.push({
      card: banListCard?.name ?? nameKey,
      pastMonth: getRestrictionLabel(prevEntry?.status),
      currentMonth: getRestrictionLabel(currEntry?.status),
      changeType,
      imageUrl: currEntry?.card.imageUrl || prevEntry?.card.imageUrl,
      cardId: banListCard?.id,
      cardType: banListCard?.type,
    });
  });

  changes.sort((a, b) => a.card.localeCompare(b.card, 'es'));
  return changes;
};

const BanlistPage = () => {
  const { format: formatSlug } = useParams<{ format?: string; category?: string }>();
  const navigate = useNavigate();

  const [selectedFormat, setSelectedFormat] = useState<BanListFormat>(
    formatSlug && slugToFormat[formatSlug] ? slugToFormat[formatSlug] : BanListFormat.PRIMER_BLOQUE_EDICION,
  );
  const [query, setQuery] = useState('');
  const [openPreview, setOpenPreview] = useState<string | null>(null);
  // En celular las categorías se despliegan de a una; la primera parte abierta.
  const [openCategory, setOpenCategory] = useState<string | null>('banned');
  const [banlistData, setBanlistData] = useState<BanListData | null>(null);
  const [loading, setLoading] = useState(true);
  const { isAdmin } = useIsAdmin();
  const [showEditor, setShowEditor] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [computedSummaries, setComputedSummaries] = useState<Record<BanListFormat, FormatSummary[]>>(banlistSummaries);
  const [computedSummaryMonth, setComputedSummaryMonth] = useState<string>(lastUpdateMonth);
  const [allCards, setAllCards] = useState<CollectionCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<CollectionCard | null>(null);
  const [modalCards, setModalCards] = useState<CollectionCard[]>([]);

  const cardsById = useMemo(
    () => new Map(allCards.map((card) => [card.id, card])),
    [allCards],
  );

  const cardsByName = useMemo(() => {
    const map = new Map<string, CollectionCard>();
    allCards.forEach((card) => {
      map.set(card.name.toLowerCase(), card);
    });
    return map;
  }, [allCards]);

  const resolveCollectionCard = useCallback(
    (card: BanListCard): CollectionCard | null => {
      if (card.id) {
        const byId = cardsById.get(card.id);
        if (byId) return byId;
      }

      const byName = cardsByName.get(card.name.toLowerCase());
      if (byName) return byName;

      if (card.imageUrl) {
        const byImage = allCards.find((collectionCard) => collectionCard.imageUrl === card.imageUrl);
        if (byImage) return byImage;
      }

      return null;
    },
    [allCards, cardsById, cardsByName],
  );

  useEffect(() => {
    if (formatSlug && slugToFormat[formatSlug]) {
      setSelectedFormat(slugToFormat[formatSlug]);
    }
  }, [formatSlug]);


  useEffect(() => {
    let cancelled = false;

    Promise.all([
      loadCollectionCards(CollectionFormat.PRIMER_BLOQUE),
      loadCollectionCards(CollectionFormat.FURIA_EXTENDIDO),
    ])
      .then(([pbCatalog, fxCatalog]) => {
        if (cancelled) return;
        setAllCards([
          ...pbCatalog.data.CardCatalog.cards,
          ...fxCatalog.data.CardCatalog.cards,
        ]);
      })
      .catch((error) => {
        console.error('Error loading collection cards for banlist page:', error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setLoading(true);
    loadBanlist(selectedFormat)
      .then(data => {
        setBanlistData(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading banlist:', err);
        setLoading(false);
      });
  }, [selectedFormat, refreshKey]);

  useEffect(() => {
    const formats = Object.values(BanListFormat);

    Promise.all(formats.map(async (format) => {
      const snapshots = await getLatestTwoMonthlyBanlists(format);
      return { format, snapshots };
    }))
      .then((results) => {
        const nextSummaries: Record<BanListFormat, FormatSummary[]> = {
          [BanListFormat.PRIMER_BLOQUE_LIBRE]: banlistSummaries[BanListFormat.PRIMER_BLOQUE_LIBRE],
          [BanListFormat.PRIMER_BLOQUE_EDICION]: banlistSummaries[BanListFormat.PRIMER_BLOQUE_EDICION],
          [BanListFormat.BLOQUE_FURIA_LIBRE]: banlistSummaries[BanListFormat.BLOQUE_FURIA_LIBRE],
          [BanListFormat.BLOQUE_FURIA_RAGNAROK]: banlistSummaries[BanListFormat.BLOQUE_FURIA_RAGNAROK],
        };

        const latestByFormat = new Map<BanListFormat, MonthlyBanlistSnapshot>();

        results.forEach(({ format, snapshots }) => {
          if (snapshots.length > 0) {
            latestByFormat.set(format, snapshots[0]);
          }

          if (snapshots.length < 2) {
            return;
          }

          nextSummaries[format] = compareBanlistChanges(snapshots[1].data, snapshots[0].data);
        });

        setComputedSummaries(nextSummaries);

        const selectedLatest = latestByFormat.get(selectedFormat);
        if (selectedLatest) {
          setComputedSummaryMonth(formatDateFromYearMonth(selectedLatest.year, selectedLatest.month));
        } else {
          setComputedSummaryMonth(lastUpdateMonth);
        }
      })
      .catch((err) => {
        console.error('Error loading dynamic banlist summaries:', err);
        setComputedSummaries(banlistSummaries);
        setComputedSummaryMonth(lastUpdateMonth);
      });
  }, [refreshKey, selectedFormat]);

  const handleFormatChange = (format: BanListFormat) => {
    setSelectedFormat(format);
    navigate(`/banlist/${formatToSlug[format]}`);
  };

  const handleCardClick = (card: BanListCard, sectionCards: BanListCard[]) => {
    const resolved = resolveCollectionCard(card);
    if (!resolved) return;

    const resolvedSectionCards = sectionCards
      .map((sectionCard) => resolveCollectionCard(sectionCard))
      .filter((sectionResolved): sectionResolved is CollectionCard => sectionResolved !== null);

    setModalCards(resolvedSectionCards);
    setSelectedCard(resolved);
  };

  const handleCloseModal = () => {
    setSelectedCard(null);
    setModalCards([]);
  };

  const kindOf = (card: { name: string; id?: number; type?: string; imageUrl?: string }): string => {
    const resolved = resolveCollectionCard({ name: card.name, id: card.id, type: card.type ?? '', imageUrl: card.imageUrl ?? '' });
    return cardKindLabel(resolved?.type ?? card.type, resolved?.race);
  };

  const currentTab = FORMAT_TABS.find((tab) => tab.format === selectedFormat) ?? FORMAT_TABS[0];
  const changes = computedSummaries[selectedFormat] ?? [];
  const changedBefore = new Map(changes.map((change) => [change.card.toLowerCase(), change.pastMonth] as const));
  // The summary's cards, so the card modal can move through them.
  const changeCards: BanListCard[] = changes.map((change) => ({ name: change.card, id: change.cardId, type: change.cardType ?? '', imageUrl: change.imageUrl ?? '' }));
  const typeOf = (card: { name: string; id?: number; type?: string; imageUrl?: string }): string | undefined =>
    resolveCollectionCard({ name: card.name, id: card.id, type: card.type ?? '', imageUrl: card.imageUrl ?? '' })?.type ?? card.type;
  const changesMonth = computedSummaryMonth.replace(/\s+de\s+\d{4}$/i, '').replace(/\s+\d{4}$/, '').toLowerCase();
  const normalizedQuery = query.trim().toLocaleLowerCase('es');
  const updatedLabel = banlistData ? getMonthYearLabel(banlistData.lastUpdated).toLowerCase() : '';

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Ban List</h1>
          {updatedLabel && <p className={styles.subtitle}>Actualizada en {updatedLabel}</p>}
        </div>
        <div className={styles.headerActions}>
          {isAdmin && banlistData && (
            <button type="button" className={styles.secondaryButton} onClick={() => setShowEditor(true)}>
              Editar este formato
            </button>
          )}
          <label className={styles.search}>
            <FaSearch aria-hidden="true" className={styles.searchIcon} />
            <span className={styles.srOnly}>Buscar en la lista</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar una carta en la lista"
            />
          </label>
        </div>
      </div>

      <div className={styles.formatTabs} role="tablist" aria-label="Formato">
        {FORMAT_TABS.map(({ format, labelLine2, isPb }) => {
          const selected = selectedFormat === format;
          return (
            <button
              key={format}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`${styles.formatTab} ${selected ? styles.formatTabActive : ''}`}
              onClick={() => handleFormatChange(format)}
            >
              <span className={`${styles.formatFamily} ${isPb ? styles.pb : styles.fx}`}>
                <span className={styles.formatDot} aria-hidden="true" />
                {isPb ? 'Primer Bloque' : 'Furia Extendido'}
              </span>
              <span className={styles.formatName}>Racial {labelLine2}</span>
            </button>
          );
        })}
      </div>

      {changes.length > 0 && (
        <section className={styles.changes} aria-labelledby="banlist-changes-title">
          <div className={styles.changesHeader}>
            <h2 id="banlist-changes-title" className={styles.sectionTitle}>Cambios de {changesMonth}</h2>
            <span className={styles.changesLead}>
              <span className={styles.leadLong}>
                {changes.length} {changes.length === 1 ? 'carta cambió' : 'cartas cambiaron'} su restricción en Racial {currentTab.labelLine2}
              </span>
              <span className={styles.leadShort}>{changes.length} {changes.length === 1 ? 'carta' : 'cartas'}</span>
            </span>
          </div>
          <ul className={styles.changesGrid}>
            {changes.map((change) => {
              const card: BanListCard = { name: change.card, id: change.cardId, type: change.cardType ?? '', imageUrl: change.imageUrl ?? '' };
              return (
                <li key={change.card} className={styles.changeItem}>
                  <button
                    type="button"
                    className={styles.changeButton}
                    onClick={() => handleCardClick(card, changeCards)}
                    aria-label={`Ver la carta ${change.card}: ${change.pastMonth} pasa a ${change.currentMonth}`}
                  >
                    {change.imageUrl ? (
                      <img src={change.imageUrl} alt="" className={styles.changeThumb} loading="lazy" />
                    ) : (
                      <span className={`${styles.changeThumb} ${styles.changeThumbEmpty}`} aria-hidden="true">
                        <CardTypeIcon type={typeOf(card)} />
                      </span>
                    )}
                    <span className={styles.changeText}>
                      <span className={styles.changeName}>{change.card}</span>
                      <span className={styles.kind}>
                        <CardTypeIcon type={typeOf(card)} className={styles.typeIcon} />
                        {kindOf(card)}
                      </span>
                      <span className={styles.changeStatuses}>
                        <span className={`${styles.status} ${statusClass(change.pastMonth)}`}>{change.pastMonth}</span>
                        <FaArrowRight className={styles.changeArrow} aria-hidden="true" />
                        <span className={`${styles.status} ${statusClass(change.currentMonth)}`}>{change.currentMonth}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <details className={styles.howTo}>
        <summary>Cómo se leen las restricciones</summary>
        <ul>
          <li>Baneada: no puede estar en tu mazo.</li>
          <li>Limitada x1 / x2: puedes llevar como máximo 1 o 2 copias.</li>
          <li>Una carta que no aparece en la lista no tiene restricción en este formato.</li>
          <li>En todos los formatos no se pueden usar Aliados sin raza ni cartas con «SP» en su nombre; en Primer Bloque tampoco las cartas con ★.</li>
          <li>Las restricciones aplican a cualquier versión de la carta; las imágenes son referenciales.</li>
        </ul>
      </details>

      {loading ? (
        <SectionLoader message="Cargando lista..." />
      ) : banlistData ? (
        <div className={styles.categories}>
          {CATEGORY_SECTIONS.map(({ label, key, panelClass, hint }) => {
            const sectionCards = banlistData[key];
            const visibleCards = normalizedQuery
              ? sectionCards.filter((card) => card.name.toLocaleLowerCase('es').includes(normalizedQuery))
              : sectionCards;
            const expanded = Boolean(normalizedQuery) || openCategory === key;
            return (
              <section
                key={key}
                className={`${styles.category} ${styles[panelClass as keyof typeof styles]} ${expanded ? '' : styles.categoryClosed}`}
                aria-labelledby={`cat-${key}`}
              >
                <h2 className={styles.categoryHeading}>
                  <button
                    type="button"
                    className={styles.categoryHeader}
                    aria-expanded={expanded}
                    onClick={() => setOpenCategory(openCategory === key ? null : key)}
                  >
                    <span className={styles.categorySwatch} aria-hidden="true" />
                    <span id={`cat-${key}`} className={styles.categoryTitle}>{label}</span>
                    <span className={styles.categoryCount}>{sectionCards.length}</span>
                    <span className={styles.categoryHintInline}>{hint}</span>
                  </button>
                </h2>
                <p className={styles.categoryHint}>{hint}</p>
                {visibleCards.length === 0 ? (
                  <p className={styles.emptySection}>{normalizedQuery ? 'Ninguna carta coincide.' : 'Sin cartas'}</p>
                ) : (
                  <ul className={styles.cardList}>
                    {visibleCards.map((card, index) => {
                      const previewKey = `${key}-${card.name}`;
                      const isOpen = openPreview === previewKey;
                      return (
                        <li key={`${card.name}-${index}`} className={`${styles.cardRow} ${isOpen ? styles.cardRowOpen : ''}`}>
                          <div className={styles.cardRowTop}>
                            <button
                              type="button"
                              className={styles.cardButton}
                              onClick={() => handleCardClick(card, sectionCards)}
                              aria-label={`Ver la carta ${card.name}`}
                            >
                              <span className={styles.cardName}>{card.name}</span>
                              <span className={styles.kind}>
                                <CardTypeIcon type={typeOf(card)} className={styles.typeIcon} />
                                {kindOf(card)}
                              </span>
                            </button>
                            {card.imageUrl && (
                              <button
                                type="button"
                                className={styles.eyeButton}
                                aria-label={isOpen ? `Ocultar imagen de ${card.name}` : `Ver imagen de ${card.name}`}
                                aria-pressed={isOpen}
                                onClick={() => setOpenPreview(isOpen ? null : previewKey)}
                              >
                                <FaEye aria-hidden="true" />
                              </button>
                            )}
                            {changedBefore.has(card.name.toLowerCase()) && (
                              <span className={styles.changedBadge}>Cambió · antes {changedBefore.get(card.name.toLowerCase())}</span>
                            )}
                          </div>
                          {card.imageUrl && (
                            <span className={styles.preview} aria-hidden="true">
                              <img src={card.imageUrl} alt="" loading="lazy" />
                              <span className={styles.previewLabel}>{label}</span>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      ) : null}

      <p className={styles.footNote}>Pasa el mouse sobre un nombre para ver la carta.</p>

      {showEditor && banlistData && (
        <BanlistEditorModal
          format={selectedFormat}
          initialCategory={BanListCategory.BANNED}
          baseData={banlistData}
          onClose={() => setShowEditor(false)}
          onSaved={() => {
            setShowEditor(false);
            setRefreshKey(prev => prev + 1);
          }}
        />
      )}

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          cards={modalCards.length > 1 ? modalCards : undefined}
          onNavigate={modalCards.length > 1 ? setSelectedCard : undefined}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
};

export default BanlistPage;
