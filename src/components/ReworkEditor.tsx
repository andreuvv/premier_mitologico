import { useEffect, useMemo, useRef, useState } from 'react';
import { FaCheck, FaChevronLeft, FaChevronRight, FaMagic, FaSearch, FaTimes } from 'react-icons/fa';
import type { CollectionCard, CollectionFormat } from '../types/collection';
import { saveReworkFlag } from '../services/collectionService';
import { groupKey, normalizeName } from '../utils/cardGrouping';
import { detectReworks, type ReworkSuggestion } from '../utils/reworkDetection';
import { diffWords, plainEffect } from '../utils/textDiff';
import styles from './ReworkEditor.module.css';

interface ReworkEditorProps {
  format: CollectionFormat;
  formatName: string;
  cards: CollectionCard[];
  initialQuery?: string;
  onClose: () => void;
  /** Called after a card's mark is saved, so the page rebuilds its list. */
  onChanged: () => void;
}

interface Group {
  key: string;
  name: string;
  /** Name without accents, for search and order. */
  plain: string;
  type: string;
  versions: CollectionCard[];
}

type Show = 'all' | 'rework' | 'plain';
type Mode = 'browse' | 'suggest';

const PAGE_SIZE = 25;
const SHOW_LABELS: Record<Show, string> = { all: 'Todas', rework: 'En Reworks', plain: 'Sin rework' };

function capitalize(value: string): string {
  const lower = value.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

const isReworkCard = (card: CollectionCard) => Boolean(card.isRework || card.isReworked);
/** Name used for alphabetical order: no leading spaces or ¡¿ signs. */
const sortName = (name: string) => name.trim().replace(/^[¡¿"'«(]+/, '');
const byName = (a: Group, b: Group) => sortName(a.name).localeCompare(sortName(b.name), 'es');
const dismissedKey = (format: CollectionFormat) => `mitoxicos.reworkDismissed.${format}`;

function readDismissed(format: CollectionFormat): Set<string> {
  try {
    const raw = window.localStorage.getItem(dismissedKey(format));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeDismissed(format: CollectionFormat, ids: Set<string>) {
  try {
    window.localStorage.setItem(dismissedKey(format), JSON.stringify([...ids]));
  } catch {
    // Storage can be full or blocked; dismissing still works until the modal closes.
  }
}

const editionOf = (card: CollectionCard) => card.product?.productName ?? card.edition?.name ?? 'Sin edición';

/**
 * Admin tool: go through the format's cards (all of them, or the ones found by
 * name) and mark which versions are reworks. Each change is saved right away.
 * Hovering a version shows it large next to the list.
 */
export default function ReworkEditor({ format, formatName, cards, initialQuery = '', onClose, onChanged }: ReworkEditorProps) {
  const [query, setQuery] = useState(initialQuery);
  const [show, setShow] = useState<Show>('all');
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<CollectionCard | null>(null);
  const [zoomed, setZoomed] = useState<CollectionCard | null>(null);
  const [version, setVersion] = useState(0);
  const [mode, setMode] = useState<Mode>('browse');
  const [dismissed, setDismissed] = useState<Set<string>>(() => readDismissed(format));
  const [approving, setApproving] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (zoomed) setZoomed(null);
      else onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, zoomed]);

  // Every card of the format, one group per name and type, versions newest first.
  const allGroups = useMemo(() => {
    const byKey = new Map<string, Group>();
    for (const card of cards) {
      const key = groupKey(card.name, card.type);
      const group = byKey.get(key) ?? { key, name: card.name.trim(), plain: normalizeName(card.name), type: card.type, versions: [] };
      group.versions.push(card);
      byKey.set(key, group);
    }
    return [...byKey.values()]
      .map((group) => ({ ...group, versions: [...group.versions].sort((a, b) => b.id - a.id) }))
      .sort(byName);
  }, [cards]);

  const needle = normalizeName(query);
  const filtered = useMemo(() => {
    let result = allGroups;
    if (needle.length >= 2) {
      result = result.filter((group) => group.plain.includes(needle));
      const rank = (group: Group) => (group.plain === needle ? 0 : group.plain.startsWith(needle) ? 1 : 2);
      result = [...result].sort((a, b) => rank(a) - rank(b) || byName(a, b));
    }
    if (show === 'rework') result = result.filter((group) => group.versions.some(isReworkCard));
    if (show === 'plain') result = result.filter((group) => !group.versions.some(isReworkCard));
    return result;
    // `saving` changes after each save, so the "En Reworks" / "Sin rework" lists follow the marks.
  }, [allGroups, needle, show, saving]); // eslint-disable-line react-hooks/exhaustive-deps

  // Suggestions are worked out again after each saved mark, so approved ones drop out.
  const allSuggestions = useMemo(() => detectReworks(cards), [cards, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const pending = useMemo(() => allSuggestions.filter((s) => !dismissed.has(s.id)), [allSuggestions, dismissed]);
  const dismissedCount = allSuggestions.length - pending.length;
  const suggestions = useMemo(
    () => (needle.length >= 2 ? pending.filter((s) => normalizeName(s.name).includes(needle)) : pending),
    [pending, needle],
  );

  const total = mode === 'browse' ? filtered.length : suggestions.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const visibleSuggestions = suggestions.slice(start, start + PAGE_SIZE);
  const from = total === 0 ? 0 : start + 1;
  const to = Math.min(total, start + PAGE_SIZE);

  const goToPage = (next: number) => {
    setPage(Math.max(0, Math.min(pageCount - 1, next)));
    listRef.current?.scrollTo({ top: 0 });
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    setPage(0);
  };

  const changeMode = (value: Mode) => {
    setMode(value);
    setPage(0);
    setPreview(null);
    listRef.current?.scrollTo({ top: 0 });
  };

  const approve = async (suggestion: ReworkSuggestion) => {
    setError(null);
    setApproving((prev) => new Set(prev).add(suggestion.id));
    try {
      for (const card of suggestion.cards) {
        await saveReworkFlag(format, card, true);
      }
      setVersion((v) => v + 1);
      onChanged();
    } catch (err) {
      console.error('Could not approve rework suggestion:', err);
      setVersion((v) => v + 1);
      setError(`No se pudo aprobar «${suggestion.name}». Revisa tu conexión e intenta de nuevo.`);
    } finally {
      setApproving((prev) => {
        const next = new Set(prev);
        next.delete(suggestion.id);
        return next;
      });
    }
  };

  const dismiss = (suggestion: ReworkSuggestion) => {
    setDismissed((prev) => {
      const next = new Set(prev).add(suggestion.id);
      writeDismissed(format, next);
      return next;
    });
  };

  const restoreDismissed = () => {
    setDismissed(new Set());
    writeDismissed(format, new Set());
  };

  const changeShow = (value: Show) => {
    setShow(value);
    setPage(0);
  };

  const toggle = async (card: CollectionCard, isRework: boolean) => {
    setError(null);
    setSaving((prev) => new Set(prev).add(card.id));
    try {
      await saveReworkFlag(format, card, isRework);
      setVersion((v) => v + 1);
      onChanged();
    } catch (err) {
      console.error('Could not save rework mark:', err);
      setError(`No se pudo guardar «${card.name}». Revisa tu conexión e intenta de nuevo.`);
    } finally {
      setSaving((prev) => {
        const next = new Set(prev);
        next.delete(card.id);
        return next;
      });
    }
  };

  const pager = (
    <div className={styles.pager}>
      <button type="button" className={styles.pagerButton} onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 0}>
        <FaChevronLeft aria-hidden="true" /> Anterior
      </button>
      <span className={styles.pagerText} aria-live="polite">
        {total === 0 ? (mode === 'browse' ? 'Sin cartas' : 'Sin sugerencias') : `${from}–${to} de ${total.toLocaleString('es-CL')}`}
      </span>
      <button type="button" className={styles.pagerButton} onClick={() => goToPage(currentPage + 1)} disabled={currentPage >= pageCount - 1}>
        Siguiente <FaChevronRight aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="rework-editor-title" onClick={(event) => event.stopPropagation()}>
        <div className={styles.head}>
          <div>
            <h2 id="rework-editor-title" className={styles.title}>Editar reworks</h2>
            <p className={styles.subtitle}>{formatName} · los cambios se guardan al instante y los ve todo el mundo.</p>
          </div>
          <button type="button" className={styles.close} aria-label="Cerrar" onClick={onClose}>
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className={styles.modeTabs} role="tablist" aria-label="Vista">
          <button type="button" role="tab" aria-selected={mode === 'browse'} onClick={() => changeMode('browse')}>
            Todas las cartas
          </button>
          <button type="button" role="tab" aria-selected={mode === 'suggest'} onClick={() => changeMode('suggest')}>
            <FaMagic aria-hidden="true" /> Detectados
            <span className={styles.modeCount}>{pending.length}</span>
          </button>
        </div>

        <div className={styles.tools}>
          <label className={styles.search}>
            <FaSearch aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              placeholder={mode === 'browse' ? 'Filtra por nombre, o recorre todas las cartas' : 'Filtra los detectados por nombre'}
              aria-label="Buscar carta por nombre"
            />
          </label>
          {mode === 'browse' ? (
          <div className={styles.segmented} role="group" aria-label="Mostrar">
            {(Object.keys(SHOW_LABELS) as Show[]).map((key) => (
              <button key={key} type="button" aria-pressed={show === key} onClick={() => changeShow(key)}>
                {SHOW_LABELS[key]}
              </button>
            ))}
          </div>
          ) : (
            dismissedCount > 0 && (
              <button type="button" className={styles.restoreButton} onClick={restoreDismissed}>
                Ver descartados ({dismissedCount})
              </button>
            )
          )}
        </div>
        {mode === 'suggest' && (
          <p className={styles.suggestIntro}>
            Cartas que parecen rework y no están marcadas: versiones con el mismo texto que un rework ya marcado, o con coste, fuerza o
            habilidad distinta a la versión anterior. Revisa cada una y apruébala o descártala.
          </p>
        )}

        {error && <p className={styles.error} role="alert">{error}</p>}

        <div className={styles.layout}>
          <div className={styles.listColumn}>
            <div className={styles.body} ref={listRef}>
              {mode === 'suggest' ? (
                visibleSuggestions.length === 0 ? (
                  <p className={styles.hint}>
                    {needle.length >= 2 ? 'Ningún detectado con ese nombre.' : 'No hay cartas por revisar. Todo está al día.'}
                  </p>
                ) : (
                  <ul className={styles.groups}>
                    {visibleSuggestions.map((suggestion) => (
                      <SuggestionItem
                        key={suggestion.id}
                        suggestion={suggestion}
                        busy={approving.has(suggestion.id)}
                        activeId={preview?.id ?? null}
                        onPreview={setPreview}
                        onZoom={(card) => (window.matchMedia('(hover: hover) and (min-width: 900px)').matches ? setPreview(card) : setZoomed(card))}
                        onApprove={() => approve(suggestion)}
                        onDismiss={() => dismiss(suggestion)}
                      />
                    ))}
                  </ul>
                )
              ) : filtered.length === 0 ? (
                <p className={styles.hint}>
                  {needle.length >= 2 ? `No hay cartas de ${formatName} con ese nombre.` : 'No hay cartas en esta lista.'}
                </p>
              ) : (
                <ul className={styles.groups}>
                  {visible.map((group) => {
                    const reworks = group.versions.filter(isReworkCard).length;
                    return (
                      <li key={group.key} className={styles.group}>
                        <div className={styles.groupHead}>
                          <b>{group.name}</b>
                          <span className={styles.groupMeta}>
                            {capitalize(group.type)} · {group.versions.length} {group.versions.length === 1 ? 'versión' : 'versiones'}
                            {reworks > 0 && <span className={styles.inReworks}>En Reworks</span>}
                          </span>
                        </div>
                        <ul className={styles.versions}>
                          {group.versions.map((card) => {
                            const isRework = isReworkCard(card);
                            const busy = saving.has(card.id);
                            return (
                              <li
                                key={card.id}
                                className={`${styles.version} ${preview?.id === card.id ? styles.versionActive : ''}`}
                                onMouseEnter={() => setPreview(card)}
                                onFocus={() => setPreview(card)}
                              >
                                <button
                                  type="button"
                                  className={styles.thumbButton}
                                  onClick={() => (window.matchMedia('(hover: hover) and (min-width: 900px)').matches ? setPreview(card) : setZoomed(card))}
                                  aria-label={`Ver en grande ${card.name}, ${card.collectorCode}`}
                                >
                                  {card.imageUrl ? (
                                    <img src={card.imageUrl} alt="" className={styles.thumb} loading="lazy" />
                                  ) : (
                                    <span className={`${styles.thumb} ${styles.thumbEmpty}`} aria-hidden="true" />
                                  )}
                                </button>
                                <span className={styles.versionText}>
                                  <span className={styles.versionEdition}>{editionOf(card)}</span>
                                  <span className={styles.versionCode}>{card.collectorCode} · id {card.id}</span>
                                </span>
                                <label className={`${styles.switch} ${busy ? styles.switchBusy : ''}`}>
                                  <input
                                    type="checkbox"
                                    role="switch"
                                    checked={isRework}
                                    disabled={busy}
                                    onChange={(event) => toggle(card, event.target.checked)}
                                    aria-label={`${card.name}, ${card.collectorCode}: es rework`}
                                  />
                                  <span className={styles.switchTrack} aria-hidden="true"><span className={styles.switchThumb} /></span>
                                  <span className={styles.switchLabel}>{busy ? 'Guardando…' : isRework ? 'Rework' : 'Antigua'}</span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {pager}
          </div>

          <aside className={styles.preview} aria-label="Vista previa">
            {preview ? (
              <>
                {preview.imageUrl ? (
                  <img src={preview.imageUrl} alt={preview.name} className={styles.previewImage} />
                ) : (
                  <span className={`${styles.previewImage} ${styles.thumbEmpty}`}>Sin imagen</span>
                )}
                <b className={styles.previewName}>{preview.name}</b>
                <span className={styles.previewMeta}>{editionOf(preview)} · {preview.collectorCode}</span>
                <span className={`${styles.previewState} ${isReworkCard(preview) ? styles.previewRework : ''}`}>
                  {isReworkCard(preview) ? 'Marcada como rework' : 'Versión antigua'}
                </span>
              </>
            ) : (
              <p className={styles.previewHint}>Pasa el mouse sobre una carta para verla en grande.</p>
            )}
          </aside>
        </div>
      </div>

      {zoomed && (
        <div className={styles.zoom} onClick={(event) => { event.stopPropagation(); setZoomed(null); }} role="dialog" aria-modal="true" aria-label={`${zoomed.name} en grande`}>
          {zoomed.imageUrl && <img src={zoomed.imageUrl} alt={zoomed.name} className={styles.zoomImage} />}
          <span className={styles.zoomCaption}>{zoomed.name} · {zoomed.collectorCode} · toca para cerrar</span>
        </div>
      )}
    </div>
  );
}

interface SuggestionItemProps {
  suggestion: ReworkSuggestion;
  busy: boolean;
  activeId: number | null;
  onPreview: (card: CollectionCard) => void;
  onZoom: (card: CollectionCard) => void;
  onApprove: () => void;
  onDismiss: () => void;
}

function SuggestionItem({ suggestion, busy, activeId, onPreview, onZoom, onApprove, onDismiss }: SuggestionItemProps) {
  const { reference, cards, reason, kinds } = suggestion;
  const newest = cards[0];
  const isAlly = reference.type.toUpperCase().trim() === 'ALIADO';
  const parts = reason === 'newVersion' ? diffWords(plainEffect(reference.effect), plainEffect(newest.effect)) : [];
  const textChanged = parts.some((part) => part.type !== 'same');

  const thumb = (card: CollectionCard, label: string) => (
    <button
      key={card.id}
      type="button"
      className={`${styles.suggestCard} ${activeId === card.id ? styles.suggestCardActive : ''}`}
      onMouseEnter={() => onPreview(card)}
      onFocus={() => onPreview(card)}
      onClick={() => onZoom(card)}
      aria-label={`Ver en grande ${card.name}, ${card.collectorCode}`}
    >
      {card.imageUrl ? (
        <img src={card.imageUrl} alt="" className={styles.suggestThumb} loading="lazy" />
      ) : (
        <span className={`${styles.suggestThumb} ${styles.thumbEmpty}`} aria-hidden="true" />
      )}
      <span className={styles.suggestCode}>{label}</span>
      <span className={styles.suggestCodeSub}>{card.collectorCode}</span>
    </button>
  );

  return (
    <li className={`${styles.group} ${styles.suggestion}`}>
      <div className={styles.groupHead}>
        <b>{suggestion.name}</b>
        <span className={styles.groupMeta}>
          {capitalize(suggestion.type)}
          <span className={reason === 'sameAsRework' ? styles.reasonStrong : styles.reason}>
            {reason === 'sameAsRework' ? 'Mismo texto que un rework marcado' : `Cambió: ${kinds.join(', ') || 'texto'}`}
          </span>
        </span>
      </div>

      <div className={styles.suggestCompare}>
        {thumb(reference, reason === 'sameAsRework' ? 'Rework marcado' : 'Antigua')}
        <span className={styles.suggestArrow} aria-hidden="true">→</span>
        <div className={styles.suggestTargets}>
          {cards.slice(0, 4).map((card) => thumb(card, 'Marcar rework'))}
          {cards.length > 4 && <span className={styles.suggestMore}>+{cards.length - 4}</span>}
        </div>
      </div>

      {reason === 'newVersion' && (
        <div className={styles.suggestDiff}>
          {(reference.cost !== newest.cost || (isAlly && reference.attack !== newest.attack)) && (
            <p className={styles.suggestStats}>
              {reference.cost !== newest.cost && <span>Coste {reference.cost} → <b>{newest.cost}</b></span>}
              {isAlly && reference.attack !== newest.attack && <span>Fuerza {reference.attack} → <b>{newest.attack}</b></span>}
            </p>
          )}
          {textChanged && (
            <p className={styles.suggestText}>
              {parts.map((part, i) => {
                const node = part.type === 'removed'
                  ? <del key={i} className={styles.removed}>{part.text}</del>
                  : part.type === 'added'
                    ? <ins key={i} className={styles.added}>{part.text}</ins>
                    : <span key={i}>{part.text}</span>;
                return i === 0 ? node : [' ', node];
              })}
            </p>
          )}
        </div>
      )}

      <div className={styles.suggestActions}>
        <button type="button" className={styles.approveButton} onClick={onApprove} disabled={busy}>
          <FaCheck aria-hidden="true" />
          {busy ? 'Guardando…' : cards.length === 1 ? 'Aprobar' : `Aprobar ${cards.length} versiones`}
        </button>
        <button type="button" className={styles.dismissButton} onClick={onDismiss} disabled={busy}>
          No es rework
        </button>
      </div>
    </li>
  );
}
