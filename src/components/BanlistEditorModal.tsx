import { useEffect, useMemo, useState } from 'react';
import { FaRegCopy, FaSearch, FaTimes } from 'react-icons/fa';
import { BanListCard, BanListCategory, BanListData, BanListFormat } from '../types/banlist';
import { CollectionCard, CollectionFormat } from '../types/collection';
import { loadCollectionCards } from '../services/collectionService';
import { getMonthlyBanlistByMonth, upsertMonthlyBanlist } from '../services/monthlyBanlistService';
import { cardKindLabel } from '../utils/cardLabels';
import styles from './BanlistEditorModal.module.css';

type Props = {
  format: BanListFormat;
  initialCategory: BanListCategory;
  baseData: BanListData;
  onClose: () => void;
  onSaved: () => void;
};

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const monthName = (month: number) => MONTHS[month - 1] ?? String(month);
const capitalized = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const CATEGORIES: { key: BanListCategory; label: string; group: string; short: string; className: string }[] = [
  { key: BanListCategory.BANNED, label: 'Baneada', group: 'Baneadas', short: 'baneada', className: styles.catBanned },
  { key: BanListCategory.LIMITED_X1, label: 'Limitada x1', group: 'Limitadas x1', short: 'x1', className: styles.catX1 },
  { key: BanListCategory.LIMITED_X2, label: 'Limitada x2', group: 'Limitadas x2', short: 'x2', className: styles.catX2 },
];

const FORMAT_LABELS: Record<BanListFormat, string> = {
  [BanListFormat.PRIMER_BLOQUE_LIBRE]: 'Primer Bloque · Racial Libre',
  [BanListFormat.PRIMER_BLOQUE_EDICION]: 'Primer Bloque · Racial Edición',
  [BanListFormat.BLOQUE_FURIA_LIBRE]: 'Furia Extendido · Racial Libre',
  [BanListFormat.BLOQUE_FURIA_RAGNAROK]: 'Furia Extendido · Racial Ragnarok',
};

const getCollectionFormat = (format: BanListFormat): CollectionFormat =>
  format === BanListFormat.PRIMER_BLOQUE_LIBRE || format === BanListFormat.PRIMER_BLOQUE_EDICION
    ? CollectionFormat.PRIMER_BLOQUE
    : CollectionFormat.FURIA_EXTENDIDO;

const getPreviousMonth = (year: number, month: number) => (month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 });

const nameKey = (card: Pick<BanListCard, 'name'>) => card.name.toLowerCase();

type Lists = Record<BanListCategory, BanListCard[]>;

const listsFrom = (data: BanListData | null): Lists => ({
  [BanListCategory.BANNED]: data?.banned ?? [],
  [BanListCategory.LIMITED_X1]: data?.limitedX1 ?? [],
  [BanListCategory.LIMITED_X2]: data?.limitedX2 ?? [],
});

function statusByName(data: BanListData | null): Map<string, BanListCategory> {
  const map = new Map<string, BanListCategory>();
  if (!data) return map;
  data.limitedX2.forEach((card) => map.set(nameKey(card), BanListCategory.LIMITED_X2));
  data.limitedX1.forEach((card) => map.set(nameKey(card), BanListCategory.LIMITED_X1));
  data.banned.forEach((card) => map.set(nameKey(card), BanListCategory.BANNED));
  return map;
}

export default function BanlistEditorModal({ format, initialCategory, baseData, onClose, onSaved }: Props) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [lists, setLists] = useState<Lists>(() => listsFrom(baseData));
  const [addAs, setAddAs] = useState<BanListCategory>(initialCategory);
  const [search, setSearch] = useState('');
  const [allCards, setAllCards] = useState<CollectionCard[]>([]);
  const [loadingCards, setLoadingCards] = useState(true);
  const [loadingMonth, setLoadingMonth] = useState(true);
  const [monthSaved, setMonthSaved] = useState(false);
  const [previousData, setPreviousData] = useState<BanListData | null>(null);
  const [loadingPrevious, setLoadingPrevious] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'list' | 'add'>('list');

  const previous = useMemo(() => getPreviousMonth(year, month), [year, month]);
  const previousLabel = `${monthName(previous.month)} ${previous.year}`;
  const monthLabel = `${monthName(month)} ${year}`;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose, saving]);

  useEffect(() => {
    let cancelled = false;
    loadCollectionCards(getCollectionFormat(format))
      .then((data) => { if (!cancelled) setAllCards(data.data.CardCatalog.cards); })
      .catch((err) => {
        console.error('Error loading card catalog:', err);
        if (!cancelled) setError('No se pudo cargar el catálogo de cartas.');
      })
      .finally(() => { if (!cancelled) setLoadingCards(false); });
    return () => { cancelled = true; };
  }, [format]);

  useEffect(() => {
    let cancelled = false;
    setLoadingMonth(true);
    getMonthlyBanlistByMonth(format, year, month)
      .then((data) => {
        if (cancelled) return;
        setMonthSaved(Boolean(data));
        setLists(listsFrom(data));
      })
      .finally(() => { if (!cancelled) setLoadingMonth(false); });
    return () => { cancelled = true; };
  }, [format, year, month]);

  useEffect(() => {
    let cancelled = false;
    setLoadingPrevious(true);
    getMonthlyBanlistByMonth(format, previous.year, previous.month)
      .then((data) => { if (!cancelled) setPreviousData(data); })
      .catch(() => { if (!cancelled) setPreviousData(null); })
      .finally(() => { if (!cancelled) setLoadingPrevious(false); });
    return () => { cancelled = true; };
  }, [format, previous.year, previous.month]);

  const cardsById = useMemo(() => new Map(allCards.map((card) => [card.id, card])), [allCards]);
  const inList = useMemo(() => {
    const names = new Set<string>();
    Object.values(lists).flat().forEach((card) => names.add(nameKey(card)));
    return names;
  }, [lists]);
  const previousStatus = useMemo(() => statusByName(previousData), [previousData]);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    const seen = new Set<string>();
    return allCards
      .filter((card) => card.name.toLowerCase().includes(q) && !inList.has(nameKey(card)))
      .filter((card) => {
        // One row per card name: the ban list goes by name.
        const key = nameKey(card);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 30);
  }, [allCards, inList, search]);

  const changes = useMemo(() => {
    if (!previousData) return null;
    let added = 0;
    let moved = 0;
    for (const category of CATEGORIES) {
      for (const card of lists[category.key]) {
        const before = previousStatus.get(nameKey(card));
        if (!before) added += 1;
        else if (before !== category.key) moved += 1;
      }
    }
    const removed = [...previousStatus.keys()].filter((key) => !inList.has(key)).length;
    return { added, moved, removed, total: added + moved + removed };
  }, [inList, lists, previousData, previousStatus]);

  const addCard = (card: CollectionCard) => {
    const entry: BanListCard = {
      id: card.id,
      name: card.name,
      type: card.type,
      imageUrl: card.imageUrl,
      cardUrl: `https://mazos.cl/card/${card.id}/${card.slug}`,
    };
    setLists((prev) => ({ ...prev, [addAs]: [...prev[addAs], entry] }));
    setSearch('');
  };

  const moveCard = (card: BanListCard, from: BanListCategory, to: BanListCategory) => {
    if (from === to) return;
    setLists((prev) => ({
      ...prev,
      [from]: prev[from].filter((item) => nameKey(item) !== nameKey(card)),
      [to]: [...prev[to], card],
    }));
  };

  const removeCard = (card: BanListCard, from: BanListCategory) => {
    setLists((prev) => ({ ...prev, [from]: prev[from].filter((item) => nameKey(item) !== nameKey(card)) }));
  };

  const copyPrevious = () => {
    if (!previousData) return;
    setError(null);
    setLists(listsFrom(previousData));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    const payload: BanListData = {
      format,
      lastUpdated: `${year}-${String(month).padStart(2, '0')}-01`,
      banned: lists[BanListCategory.BANNED],
      limitedX1: lists[BanListCategory.LIMITED_X1],
      limitedX2: lists[BanListCategory.LIMITED_X2],
    };
    const result = await upsertMonthlyBanlist(format, year, month, payload);
    setSaving(false);
    if (!result.success) {
      setError(result.error ?? 'No se pudo guardar la ban list.');
      return;
    }
    onSaved();
  };

  const total = Object.values(lists).reduce((sum, list) => sum + list.length, 0);
  const addCategory = CATEGORIES.find((category) => category.key === addAs) ?? CATEGORIES[0];
  const years = [...new Set([now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1, year])].sort();

  const changeBadge = (card: BanListCard, category: BanListCategory) => {
    if (!previousData) return null;
    const before = previousStatus.get(nameKey(card));
    if (!before) return <span className={`${styles.badge} ${styles.badgeNew}`}>Nueva</span>;
    if (before !== category) {
      const label = CATEGORIES.find((item) => item.key === before)?.short ?? '';
      return <span className={styles.badge}>Antes: {label}</span>;
    }
    return null;
  };

  const addPanel = (
    <section className={styles.addPanel} aria-label="Agregar cartas">
      <h3 className={styles.sectionTitle}>Agregar cartas</h3>
      <div className={styles.addAs}>
        <span>Se agregan como</span>
        <div className={styles.segmented} role="group" aria-label="Estado al agregar">
          {CATEGORIES.map((category) => (
            <button
              key={category.key}
              type="button"
              aria-pressed={addAs === category.key}
              className={addAs === category.key ? category.className : ''}
              onClick={() => setAddAs(category.key)}
            >
              {category.label}
            </button>
          ))}
        </div>
      </div>
      <label className={styles.search}>
        <FaSearch aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={loadingCards ? 'Cargando catálogo…' : 'Busca una carta por nombre'}
          aria-label="Buscar carta"
          disabled={loadingCards}
        />
      </label>
      {search.trim().length >= 2 && (
        results.length === 0 ? (
          <p className={styles.hint}>No hay cartas con ese nombre fuera de la lista.</p>
        ) : (
          <ul className={styles.results}>
            {results.map((card) => (
              <li key={card.id}>
                <button type="button" className={styles.result} onClick={() => addCard(card)}>
                  {card.imageUrl ? <img src={card.imageUrl} alt="" className={styles.thumb} loading="lazy" /> : <span className={styles.thumb} aria-hidden="true" />}
                  <span className={styles.rowText}>
                    <b>{card.name}</b>
                    <span>{cardKindLabel(card.type, card.race)}{card.collectorCode ? ` · ${card.collectorCode}` : ''}</span>
                  </span>
                  <span className={`${styles.addChip} ${addCategory.className}`}>+ {addCategory.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}
      <p className={styles.hint}>Las cartas que ya están en la lista no aparecen en la búsqueda.</p>
    </section>
  );

  const listPanel = (
    <section className={styles.listPanel} aria-label={`Lista de ${monthLabel}`}>
      <h3 className={styles.sectionTitle}>Lista de {monthLabel} · {total} {total === 1 ? 'carta' : 'cartas'}</h3>
      <div className={styles.catTabs} role="tablist" aria-label="Estado">
        {CATEGORIES.map((category) => (
          <button
            key={category.key}
            type="button"
            role="tab"
            aria-selected={addAs === category.key}
            className={`${styles.catTab} ${addAs === category.key ? category.className : ''}`}
            onClick={() => setAddAs(category.key)}
          >
            {category.key === BanListCategory.BANNED ? category.group : (
              <><span className={styles.hideOnPhone}>Limitadas </span>{category.short}</>
            )}
            <span className={styles.catTabCount}>{lists[category.key].length}</span>
          </button>
        ))}
      </div>
      {loadingMonth ? (
        <p className={styles.hint}>Cargando la lista del mes…</p>
      ) : (
        CATEGORIES.filter((category) => category.key === addAs).map((category) => (
          <div key={category.key} className={styles.group} role="tabpanel" aria-label={category.group}>
            {lists[category.key].length === 0 ? (
              <p className={styles.empty}>No hay cartas {category.key === BanListCategory.BANNED ? 'baneadas' : `${category.group.toLowerCase()}`} este mes. Agrégalas desde la búsqueda.</p>
            ) : (
              <ul className={styles.rows}>
                {lists[category.key].map((card) => {
                  const catalogCard = card.id ? cardsById.get(card.id) : undefined;
                  return (
                    <li key={card.id ?? card.name} className={styles.row}>
                      {card.imageUrl ? <img src={card.imageUrl} alt="" className={styles.thumb} loading="lazy" /> : <span className={styles.thumb} aria-hidden="true" />}
                      <span className={styles.rowText}>
                        <span className={styles.rowName}>{card.name}{changeBadge(card, category.key)}</span>
                        <span>{cardKindLabel(card.type, catalogCard?.race)}</span>
                      </span>
                      <select
                        className={styles.moveSelect}
                        value={category.key}
                        onChange={(event) => moveCard(card, category.key, event.target.value as BanListCategory)}
                        aria-label={`Estado de ${card.name}`}
                      >
                        {CATEGORIES.map((option) => (
                          <option key={option.key} value={option.key}>{option.label}</option>
                        ))}
                      </select>
                      <button type="button" className={styles.remove} onClick={() => removeCard(card, category.key)} aria-label={`Quitar ${card.name}`}>
                        <FaTimes aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))
      )}
    </section>
  );

  return (
    <div className={styles.overlay} onClick={() => !saving && onClose()}>
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="banlist-editor-title" onClick={(event) => event.stopPropagation()}>
        <span className={styles.handle} aria-hidden="true" />
        <div className={styles.header}>
          <div className={styles.headerText}>
            <span className={styles.kicker}>Editar ban list mensual</span>
            <h2 id="banlist-editor-title" className={styles.title}>{FORMAT_LABELS[format] ?? format}</h2>
            <span className={styles.status}>
              {loadingMonth ? 'Cargando…' : monthSaved ? `Lista guardada de ${monthLabel}` : (
                <>Nueva lista<span className={styles.hideOnPhone}> · {monthLabel} aún no tiene una guardada</span></>
              )}
            </span>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar" disabled={saving}>
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className={styles.monthRow}>
          <label className={styles.field}>
            <span>Mes</span>
            <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
              {MONTHS.map((name, index) => <option key={name} value={index + 1}>{capitalized(name)}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span>Año</span>
            <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {years.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <button type="button" className={styles.button} onClick={copyPrevious} disabled={loadingPrevious || !previousData}>
            <FaRegCopy aria-hidden="true" />
            {loadingPrevious ? 'Buscando la lista anterior…' : previousData ? (
              <>Copiar lista de <span className={styles.hideOnPhone}>{previousLabel}</span><span className={styles.onlyOnPhone}>{monthName(previous.month)}</span></>
            ) : `No hay lista de ${previousLabel}`}
          </button>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Secciones">
          <button type="button" role="tab" aria-selected={tab === 'list'} onClick={() => setTab('list')}>Lista · {total}</button>
          <button type="button" role="tab" aria-selected={tab === 'add'} onClick={() => setTab('add')}>Agregar cartas</button>
        </div>

        <div className={styles.body}>
          <div className={`${styles.addColumn} ${tab === 'add' ? styles.tabOn : ''}`}>{addPanel}</div>
          <div className={`${styles.listColumn} ${tab === 'list' ? styles.tabOn : ''}`}>{listPanel}</div>
        </div>

        {error && <p className={styles.error} role="alert">{error}</p>}

        <div className={styles.footer}>
          <span className={styles.summary}>
            {changes === null
              ? `${total} ${total === 1 ? 'carta' : 'cartas'} en la lista`
              : changes.total === 0
                ? `Igual que ${previousLabel}`
                : (
                  <>
                    <b>{changes.total} {changes.total === 1 ? 'cambio' : 'cambios'}</b> respecto a {monthName(previous.month)}
                    <span className={styles.hideOnPhone}>
                      {': '}
                      {[
                        changes.added ? `${changes.added} ${changes.added === 1 ? 'nueva' : 'nuevas'}` : '',
                        changes.moved ? `${changes.moved} ${changes.moved === 1 ? 'cambió' : 'cambiaron'} de estado` : '',
                        changes.removed ? `${changes.removed} ${changes.removed === 1 ? 'sale' : 'salen'}` : '',
                      ].filter(Boolean).join(', ')}
                    </span>
                  </>
                )}
          </span>
          <div className={styles.actions}>
            <button type="button" className={styles.button} onClick={onClose} disabled={saving}>Cancelar</button>
            <button type="button" className={`${styles.button} ${styles.primary}`} onClick={save} disabled={saving || loadingMonth}>
              {saving ? 'Guardando…' : 'Guardar ban list'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
