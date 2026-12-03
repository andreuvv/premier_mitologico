import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FaTimes } from 'react-icons/fa';
import type { CollectionCard, CollectionFormat } from '../../types/collection';
import {
  createCard,
  getOriginalCard,
  isCreatedCard,
  resetCardEdit,
  saveCardEdit,
  saveReworkFlag,
  setCardHidden,
  type CardEditableFields,
} from '../../services/collectionService';
import { CARD_TYPES, stripHtml, textToHtml, titleCase } from './cardEditorUtils';
import styles from './CardEditor.module.css';

export type CardEditResult = 'saved' | 'created' | 'hidden' | 'reset';

interface CardEditorDialogProps {
  format: CollectionFormat;
  formatName: string;
  /** The card to edit; null creates a new one. */
  card: CollectionCard | null;
  /** The format's cards, for the edition, frequency and race lists. */
  cards: CollectionCard[];
  onClose: () => void;
  onDone: (card: CollectionCard, result: CardEditResult) => void;
}

interface FormState {
  name: string;
  type: string;
  races: string;
  cost: string;
  attack: string;
  effect: string;
  flavor: string;
  frequency: string;
  edition: string;
  collectorCode: string;
  artist: string;
  unique: boolean;
  isRework: boolean;
  imageUrl: string;
}

function toForm(card: CollectionCard | null): FormState {
  return {
    name: card?.name ?? '',
    type: card?.type?.toUpperCase() ?? 'ALIADO',
    races: (card?.race ?? []).map(titleCase).join(', '),
    cost: card ? String(card.cost ?? 0) : '0',
    attack: card ? String(card.attack ?? 0) : '0',
    effect: stripHtml(card?.effect),
    flavor: stripHtml(card?.flavor),
    frequency: card?.frequency ?? '',
    edition: card?.edition?.name ?? '',
    collectorCode: card?.collectorCode ?? '',
    artist: card?.artist ?? '',
    unique: Boolean(card?.unique),
    isRework: Boolean(card?.isRework || card?.isReworked),
    imageUrl: card?.imageUrl ?? '',
  };
}

const isWholeNumber = (value: string) => /^\d{1,2}$/.test(value.trim());

export default function CardEditorDialog({ format, formatName, card, cards, onClose, onDone }: CardEditorDialogProps) {
  const [form, setForm] = useState<FormState>(() => toForm(card));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'hide' | 'reset' | null>(null);
  const isNew = card === null;
  const created = card ? isCreatedCard(format, card.id) : false;
  const original = card ? getOriginalCard(format, card.id) : null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [busy, onClose]);

  const options = useMemo(() => {
    const editions = new Map<string, CollectionCard['edition']>();
    const frequencies = new Set<string>();
    const races = new Set<string>();
    for (const item of cards) {
      if (item.edition?.name && !editions.has(item.edition.name)) editions.set(item.edition.name, item.edition);
      if (item.frequency) frequencies.add(item.frequency);
      (item.race ?? []).forEach((race) => race && races.add(titleCase(race)));
    }
    return {
      editions,
      editionNames: [...editions.keys()].sort((a, b) => a.localeCompare(b, 'es')),
      frequencies: [...frequencies].sort(),
      races: [...races].sort((a, b) => a.localeCompare(b, 'es')),
    };
  }, [cards]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setConfirm(null);
  };

  const isAliado = form.type === 'ALIADO';
  const isOro = form.type === 'ORO';

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      console.error('Card edit failed:', err);
      setError('No se pudo guardar. Revisa tu conexión y que tu sesión de admin siga abierta.');
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError('La carta necesita un nombre.');
      return;
    }
    if (!isOro && !isWholeNumber(form.cost)) {
      setError('El coste debe ser un número entero de 0 a 99.');
      return;
    }
    if (isAliado && !isWholeNumber(form.attack)) {
      setError('La fuerza debe ser un número entero de 0 a 99.');
      return;
    }
    const fields: CardEditableFields = {
      name: form.name.trim(),
      type: form.type,
      race: isAliado ? form.races.split(',').map((race) => race.trim().toUpperCase()).filter(Boolean) : [],
      cost: isOro ? 0 : Number(form.cost),
      attack: isAliado ? Number(form.attack) : 0,
      effect: textToHtml(form.effect, card?.effect),
      flavor: textToHtml(form.flavor, card?.flavor, true),
      frequency: form.frequency,
      edition: options.editions.get(form.edition) ?? card?.edition ?? { name: form.edition, slug: '', __typename: 'Edition' },
      collectorCode: form.collectorCode.trim(),
      artist: form.artist.trim(),
      unique: form.unique,
      imageUrl: form.imageUrl.trim(),
    };
    run(async () => {
      const wasRework = Boolean(card?.isRework || card?.isReworked);
      if (card) {
        await saveCardEdit(format, card, fields);
        if (form.isRework !== wasRework) await saveReworkFlag(format, card, form.isRework);
        onDone(card, 'saved');
      } else {
        const createdCard = await createCard(format, fields);
        if (form.isRework) await saveReworkFlag(format, createdCard, true);
        onDone(createdCard, 'created');
      }
    });
  };

  const hide = () => {
    if (!card) return;
    if (confirm !== 'hide') {
      setConfirm('hide');
      return;
    }
    run(async () => {
      await setCardHidden(format, card, true);
      onDone(card, 'hidden');
    });
  };

  const reset = () => {
    if (!card) return;
    if (confirm !== 'reset') {
      setConfirm('reset');
      return;
    }
    run(async () => {
      await resetCardEdit(format, card);
      onDone(card, 'reset');
    });
  };

  return (
    <div className={styles.backdrop} onClick={() => !busy && onClose()}>
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-editor-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={submit}
        noValidate
      >
        <div className={styles.head}>
          <div>
            <h2 id="card-editor-title" className={styles.title}>{isNew ? 'Nueva carta' : 'Editar carta'}</h2>
            <p className={styles.subtitle}>
              {formatName}
              {original && ' · editada, distinta del catálogo'}
              {created && ' · creada aquí, no está en el catálogo'}
              {!isNew && ` · id ${card.id}`}
            </p>
          </div>
          <button type="button" className={styles.close} aria-label="Cerrar" onClick={onClose} disabled={busy}>
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className={styles.body}>
          <div className={styles.preview}>
            {form.imageUrl.trim() ? (
              <img src={form.imageUrl.trim()} alt={`Imagen de ${form.name || 'la carta'}`} className={styles.previewImage} />
            ) : (
              <span className={`${styles.previewImage} ${styles.previewEmpty}`}>Sin imagen</span>
            )}
          </div>

          <div className={styles.fields}>
            <fieldset className={styles.group}>
              <legend className={styles.legend}>Datos de juego</legend>
              <label className={`${styles.field} ${styles.span2}`}>
                <span>Nombre</span>
                <input value={form.name} onChange={(e) => set('name', e.target.value)} required />
              </label>
              <label className={styles.field}>
                <span>Tipo</span>
                <select value={form.type} onChange={(e) => set('type', e.target.value)}>
                  {CARD_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </label>
              {isAliado && (
                <label className={styles.field}>
                  <span>Raza</span>
                  <input value={form.races} onChange={(e) => set('races', e.target.value)} list="card-editor-races" placeholder="Ej.: Caballero" />
                  <datalist id="card-editor-races">
                    {options.races.map((race) => <option key={race} value={race} />)}
                  </datalist>
                </label>
              )}
              {!isOro && (
                <label className={styles.field}>
                  <span>Coste</span>
                  <input inputMode="numeric" value={form.cost} onChange={(e) => set('cost', e.target.value)} />
                </label>
              )}
              {isAliado && (
                <label className={styles.field}>
                  <span>Fuerza</span>
                  <input inputMode="numeric" value={form.attack} onChange={(e) => set('attack', e.target.value)} />
                </label>
              )}
              <label className={`${styles.field} ${styles.span2}`}>
                <span>Habilidad</span>
                <textarea rows={4} value={form.effect} onChange={(e) => set('effect', e.target.value)} />
              </label>
              <label className={`${styles.field} ${styles.span2}`}>
                <span>Texto de ambientación</span>
                <textarea rows={2} value={form.flavor} onChange={(e) => set('flavor', e.target.value)} />
              </label>
            </fieldset>

            <fieldset className={styles.group}>
              <legend className={styles.legend}>Marcas y clasificación</legend>
              <label className={styles.field}>
                <span>Frecuencia</span>
                <select value={form.frequency} onChange={(e) => set('frequency', e.target.value)}>
                  <option value="">Sin frecuencia</option>
                  {[...new Set([...options.frequencies, form.frequency].filter(Boolean))].map((value) => (
                    <option key={value} value={value}>{titleCase(value)}</option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span>Edición</span>
                <select value={form.edition} onChange={(e) => set('edition', e.target.value)}>
                  <option value="">Sin edición</option>
                  {[...new Set([...options.editionNames, form.edition].filter(Boolean))].map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span>Código</span>
                <input value={form.collectorCode} onChange={(e) => set('collectorCode', e.target.value)} />
              </label>
              <label className={styles.field}>
                <span>Artista</span>
                <input value={form.artist} onChange={(e) => set('artist', e.target.value)} />
              </label>
              <label className={styles.check}>
                <input type="checkbox" checked={form.unique} onChange={(e) => set('unique', e.target.checked)} />
                <span>Única</span>
              </label>
              <label className={styles.check}>
                <input type="checkbox" checked={form.isRework} onChange={(e) => set('isRework', e.target.checked)} />
                <span>Es rework (aparece en Reworks)</span>
              </label>
            </fieldset>

            <fieldset className={styles.group}>
              <legend className={styles.legend}>Imagen</legend>
              <label className={`${styles.field} ${styles.span2}`}>
                <span>URL de la imagen</span>
                <input type="url" value={form.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} placeholder="https://…" />
              </label>
            </fieldset>
          </div>
        </div>

        {error && <p className={styles.error} role="alert">{error}</p>}

        <div className={styles.footer}>
          <div className={styles.footerStart}>
            {!isNew && (
              <button type="button" className={`${styles.button} ${styles.danger}`} onClick={hide} disabled={busy}>
                {confirm === 'hide' ? '¿Seguro? Ocultar' : 'Ocultar carta'}
              </button>
            )}
            {original && (
              <button type="button" className={styles.button} onClick={reset} disabled={busy}>
                {confirm === 'reset' ? '¿Seguro? Restablecer' : 'Volver al original'}
              </button>
            )}
          </div>
          <div className={styles.footerEnd}>
            <button type="button" className={styles.button} onClick={onClose} disabled={busy}>Cancelar</button>
            <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
              {busy ? 'Guardando…' : isNew ? 'Crear carta' : 'Guardar'}
            </button>
          </div>
        </div>
        {confirm === 'hide' && <p className={styles.note}>La carta dejará de aparecer en Cartas, mazos y Reworks para todos. Podrás volver a mostrarla desde «Ocultas».</p>}
        {confirm === 'reset' && <p className={styles.note}>Se borran tus cambios y la carta vuelve a los datos del catálogo.</p>}
      </form>
    </div>
  );
}
