import { useEffect, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import NewDeckModal from '../../components/NewDeckModal';
import type { Format, Subformat } from '../../config/deckFormats';
import { IMPORT_STORAGE_KEY, countLines, parseDeckList, type ImportedList } from './importDeckList';
import styles from './DeckHome.module.css';

interface ImportDeckModalProps {
  onClose: () => void;
  /** Called with the chosen section once the list is saved for the editor. */
  onImport: (format: Format, subformat: Subformat, race: string, name: string) => void;
}

const EXAMPLE = '3 Amón\n2 Anshar el Patriarca\n3 Ra Dios Solar\n…\n\nSidedeck\n2 Hadas';

/**
 * "Importar lista": paste a list, then pick format, subformat, race and name.
 * The editor reads the list from sessionStorage and fills the deck.
 */
export default function ImportDeckModal({ onClose, onImport }: ImportDeckModalProps) {
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ImportedList | null>(null);
  const preview = parseDeckList(text);
  const mainCount = countLines(preview.main);
  const sideCount = countLines(preview.side);

  useEffect(() => {
    if (parsed) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [parsed, onClose]);

  if (parsed) {
    return (
      <NewDeckModal
        title="Importar mazo"
        submitLabel="Abrir en el editor"
        onClose={onClose}
        onSubmit={(format, subformat, race, name) => {
          try {
            sessionStorage.setItem(IMPORT_STORAGE_KEY, JSON.stringify(parsed));
          } catch {
            // Sin almacenamiento no hay importación posible
            return;
          }
          onImport(format, subformat, race, name);
        }}
      />
    );
  }

  return (
    <div className={styles.dialogBackdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.dialogHead}>
          <h2 id="import-title">Importar lista</h2>
          <button type="button" className={styles.dialogClose} onClick={onClose} aria-label="Cerrar">
            <FaTimes aria-hidden="true" />
          </button>
        </div>
        <p className={styles.dialogText}>
          Pega tu lista, una carta por línea («3 Amón», «Amón x3»). Escribe «Sidedeck» antes de las cartas de cambio.
        </p>
        <label className={styles.srOnly} htmlFor="import-text">Lista de cartas</label>
        <textarea
          id="import-text"
          className={styles.importText}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={EXAMPLE}
          rows={12}
          autoFocus
        />
        <p className={styles.dialogText} aria-live="polite">
          {mainCount > 0 || sideCount > 0
            ? `${mainCount} cartas en el mazo${sideCount > 0 ? ` · ${sideCount} en el sidedeck` : ''}`
            : 'Aún no hay cartas.'}
        </p>
        <div className={styles.dialogActions}>
          <button type="button" className={styles.secondaryButton} onClick={onClose}>Cancelar</button>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={mainCount === 0 && sideCount === 0}
            onClick={() => setParsed(preview)}
          >
            Continuar
          </button>
        </div>
      </div>
    </div>
  );
}
