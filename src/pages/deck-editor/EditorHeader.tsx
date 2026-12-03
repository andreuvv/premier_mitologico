import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowLeft, FaCheck, FaCog, FaExclamationTriangle, FaPen, FaTimes } from 'react-icons/fa';
import { Format } from '../../config/deckFormats';
import { editionLabel } from '../../utils/editionName';
import { getSubformatLabel } from '../../utils/deckSubformatLabel';
import { DECK_SIZE } from './deckEditorUtils';
import styles from './DeckEditor.module.css';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | string;

interface EditorHeaderProps {
  name: string;
  onNameChange: (name: string) => void;
  isNew: boolean;
  formatParam: Format;
  subformat: string;
  race: string;
  isDraft: boolean;
  onDraftChange: (value: boolean) => void;
  isPublic: boolean;
  onPublicChange: (value: boolean) => void;
  lockedEdition: string | null;
  onLockedEditionChange: (value: string | null) => void;
  editionLocked: boolean;
  editionOptions: { slug: string; name: string }[];
  saveStatus: SaveStatus;
  saveError: string | null | undefined;
  canSave: boolean;
  hasUser: boolean;
  totalDeckCount: number;
  deckIsValid: boolean;
  issueCount: number;
  onShowIssues: () => void;
  onChangeSection: () => void;
  onExit: () => void;
  onSave: () => void;
}

function Switch({ checked, onChange, disabled, label }: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={styles.switch}
      onClick={() => onChange(!checked)}
    >
      <span className={checked ? `${styles.switchTrack} ${styles.switchOn}` : styles.switchTrack} aria-hidden="true">
        <span className={styles.switchThumb} />
      </span>
      {label}
    </button>
  );
}

export default function EditorHeader({
  name, onNameChange, isNew, formatParam, subformat, race,
  isDraft, onDraftChange, isPublic, onPublicChange,
  lockedEdition, onLockedEditionChange, editionLocked, editionOptions,
  saveStatus, saveError, canSave, hasUser, totalDeckCount, deckIsValid, issueCount, onShowIssues,
  onChangeSection, onExit, onSave,
}: EditorHeaderProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isFx = formatParam === 'fx';
  const formatLabel = isFx ? 'Furia Extendido' : 'Primer Bloque';
  const subformatLabel = getSubformatLabel(subformat);
  const publicNow = !isDraft && isPublic;

  useEffect(() => {
    if (!settingsOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen]);

  const saveTitle = !hasUser
    ? 'Inicia sesión para guardar'
    : !isDraft && totalDeckCount !== DECK_SIZE
      ? 'El mazo debe tener 50 cartas (o activa Borrador)'
      : saveError ?? undefined;
  const saveLabel = saveStatus === 'saving' ? 'Guardando…' : saveStatus === 'saved' ? 'Guardado' : saveStatus === 'error' ? 'Reintentar' : 'Guardar';

  const editionPicker = subformat === 'pb-edicion' && (
    <label className={styles.editionChip}>
      Edición:
      <select
        value={lockedEdition ?? ''}
        onChange={(event) => onLockedEditionChange(event.target.value || null)}
        disabled={editionLocked}
      >
        <option value="">Elige una</option>
        {editionOptions.map((edition) => (
          <option key={edition.slug} value={edition.slug}>{editionLabel(edition.name)}</option>
        ))}
      </select>
    </label>
  );

  const validity = deckIsValid ? (
    <span className={styles.validBadge}><FaCheck aria-hidden="true" /> Mazo válido</span>
  ) : (
    <button type="button" className={styles.invalidBadge} onClick={onShowIssues}>
      <FaExclamationTriangle aria-hidden="true" />
      {totalDeckCount !== DECK_SIZE ? `${totalDeckCount}/${DECK_SIZE} cartas` : `${issueCount} ${issueCount === 1 ? 'problema' : 'problemas'}`}
    </button>
  );

  return (
    <>
      <nav aria-label="Ruta" className={styles.breadcrumb}>
        <Link to="/deck-builder/mis-mazos">Mis mazos</Link> <span aria-hidden="true">/</span> {isNew ? 'Nuevo mazo' : 'Editando'}
      </nav>

      {/* Wide screens */}
      <section aria-label="Datos del mazo" className={styles.headCard}>
        <div className={styles.headMain}>
          <label className={styles.nameRow}>
            <input
              className={styles.nameInput}
              type="text"
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="Dale un nombre a tu mazo"
              maxLength={100}
              aria-label="Nombre del mazo"
            />
            <FaPen aria-hidden="true" className={styles.namePen} />
          </label>
          <div className={styles.headChips}>
            <span className={isFx ? styles.formatChipFx : styles.formatChipPb}>{formatLabel}</span>
            <span className={styles.plainChip}>{subformatLabel}</span>
            {race && <span className={styles.plainChip}>Raza: <b>{race}</b></span>}
            {editionPicker}
            <button type="button" className={styles.linkButton} onClick={onChangeSection}>
              Cambiar formato
            </button>
          </div>
        </div>
        <div className={styles.headControls}>
          {validity}
          <Switch checked={publicNow} onChange={onPublicChange} disabled={saveStatus === 'saving' || isDraft} label="Público" />
          <Switch checked={isDraft} onChange={onDraftChange} disabled={saveStatus === 'saving'} label="Borrador" />
          <button type="button" className={styles.ghostButton} onClick={onExit}>Salir</button>
          <button
            type="button"
            className={saveStatus === 'error' ? `${styles.saveButton} ${styles.saveButtonError}` : styles.saveButton}
            onClick={onSave}
            disabled={!canSave}
            title={saveTitle}
          >
            {saveLabel}
          </button>
        </div>
      </section>

      {/* Phones */}
      <section aria-label="Datos del mazo" className={styles.headMobile}>
        <button type="button" className={styles.iconButton} onClick={onExit} aria-label="Salir del editor">
          <FaArrowLeft aria-hidden="true" />
        </button>
        <div className={styles.headMobileText}>
          <input
            className={styles.nameInputMobile}
            type="text"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="Nombre del mazo"
            maxLength={100}
            aria-label="Nombre del mazo"
          />
          <span className={styles.headMobileMeta}>
            <b className={isFx ? styles.toneFx : styles.tonePb}>{isFx ? 'FX' : 'PB'}</b>
            {' · '}{subformatLabel}{race ? ` · ${race}` : ''} · {isDraft ? 'Borrador' : publicNow ? 'Público' : 'Privado'}
          </span>
        </div>
        <button
          type="button"
          className={styles.iconButton}
          onClick={() => setSettingsOpen(true)}
          aria-label="Ajustes del mazo"
          aria-haspopup="dialog"
        >
          <FaCog aria-hidden="true" />
        </button>
      </section>

      {settingsOpen && (
        <div className={styles.sheetBackdrop} onClick={() => setSettingsOpen(false)}>
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-settings-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.sheetHead}>
              <h2 id="deck-settings-title">Ajustes del mazo</h2>
              <button type="button" className={styles.iconButtonPlain} onClick={() => setSettingsOpen(false)} aria-label="Cerrar">
                <FaTimes aria-hidden="true" />
              </button>
            </div>
            <div className={styles.settingsChips}>
              <span className={isFx ? styles.formatChipFx : styles.formatChipPb}>{formatLabel}</span>
              <span className={styles.plainChip}>{subformatLabel}</span>
              {race && <span className={styles.plainChip}>Raza: <b>{race}</b></span>}
            </div>
            {editionPicker}
            {validity}
            <Switch checked={publicNow} onChange={onPublicChange} disabled={saveStatus === 'saving' || isDraft} label="Público (visible en Explorar)" />
            <Switch checked={isDraft} onChange={onDraftChange} disabled={saveStatus === 'saving'} label="Borrador (puede tener más o menos de 50)" />
            <button
              type="button"
              className={styles.ghostButtonWide}
              onClick={() => {
                setSettingsOpen(false);
                onChangeSection();
              }}
            >
              Cambiar formato, subformato o raza
            </button>
          </div>
        </div>
      )}
    </>
  );
}
