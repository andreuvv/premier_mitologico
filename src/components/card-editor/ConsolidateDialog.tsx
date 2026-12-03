import { useEffect, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import type { CollectionFormat } from '../../types/collection';
import { consolidateCatalog, type ConsolidateResult, type PendingCardEdits } from '../../services/collectionService';
import styles from './CardEditor.module.css';

interface ConsolidateDialogProps {
  format: CollectionFormat;
  formatName: string;
  pending: PendingCardEdits;
  onClose: () => void;
  /** Called after the catalog file was rewritten, to reload it. */
  onDone: (result: ConsolidateResult) => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Admin: write the pending card edits into the catalog file (cartas_<format>.json). */
export default function ConsolidateDialog({ format, formatName, pending, onClose, onDone }: ConsolidateDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConsolidateResult | null>(null);
  const file = `cartas_${format}.json`;
  const total = pending.cards + pending.reworks;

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

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const done = await consolidateCatalog(format);
      setResult(done);
      onDone(done);
    } catch (err) {
      console.error('Consolidation failed:', err);
      setError('No se pudo guardar en el catálogo. No se borró ninguna edición; puedes intentarlo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const report = result?.report;

  return (
    <div className={styles.backdrop} onClick={() => !busy && onClose()}>
      <div className={`${styles.dialog} ${styles.dialogNarrow}`} role="dialog" aria-modal="true" aria-labelledby="consolidate-title" onClick={(event) => event.stopPropagation()}>
        <div className={styles.head}>
          <div>
            <h2 id="consolidate-title" className={styles.title}>Guardar en el catálogo</h2>
            <p className={styles.subtitle}>{formatName} · {file}</p>
          </div>
          <button type="button" className={styles.close} aria-label="Cerrar" onClick={onClose} disabled={busy}>
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        {!result ? (
          <div className={styles.consolidateBody}>
            {total === 0 ? (
              <p className={styles.note}>No hay ediciones pendientes en {formatName}: el catálogo ya está al día.</p>
            ) : (
              <>
                <p className={styles.consolidateText}>
                  Las ediciones hechas en la web se escriben en <b>{file}</b>, el archivo del que carga el sitio. Después ya no
                  quedan pendientes en Supabase; la web se ve igual.
                </p>
                <ul className={styles.consolidateList}>
                  <li>{plural(pending.cards, 'carta editada o creada', 'cartas editadas o creadas')}</li>
                  <li>{plural(pending.reworks, 'marca de rework', 'marcas de rework')}</li>
                  {pending.hidden > 0 && <li>{plural(pending.hidden, 'carta oculta queda', 'cartas ocultas quedan')} en Supabase, para poder volver a mostrarlas</li>}
                </ul>
                <p className={styles.note}>Antes de escribir se guarda una copia del archivo actual en <code>backups/</code> del mismo bucket.</p>
              </>
            )}
          </div>
        ) : (
          <div className={styles.consolidateBody} role="status">
            {result.backup === null ? (
              <p className={styles.consolidateText}>No había nada que escribir: el catálogo ya estaba al día.</p>
            ) : (
              <>
                <p className={styles.consolidateText}><b>{file} actualizado.</b></p>
                <ul className={styles.consolidateList}>
                  <li>{plural(report!.edited.length, 'carta editada', 'cartas editadas')}, {plural(report!.created.length, 'nueva', 'nuevas')}</li>
                  <li>{plural(report!.reworks.length, 'marca de rework', 'marcas de rework')}</li>
                  <li>{plural(result.cleared, 'edición pendiente resuelta', 'ediciones pendientes resueltas')}</li>
                  {result.keptNewer > 0 && <li>{plural(result.keptNewer, 'edición cambió', 'ediciones cambiaron')} mientras se guardaba y sigue pendiente</li>}
                  {report!.missing.length > 0 && <li>Sin carta en el catálogo, siguen pendientes: ids {report!.missing.join(', ')}</li>}
                </ul>
                <p className={styles.note}>Copia anterior: <code>{result.backup}</code></p>
                <p className={styles.note}>
                  Para tener el mismo archivo en el repo, corre <code>node scripts/consolidate-card-edits.mjs {format} --pull</code> antes de usar <code>merge-cards.mjs</code>.
                </p>
              </>
            )}
          </div>
        )}

        {error && <p className={styles.error} role="alert">{error}</p>}

        <div className={styles.footer}>
          <span />
          <div className={styles.footerEnd}>
            {result || total === 0 ? (
              <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onClose}>Listo</button>
            ) : (
              <>
                <button type="button" className={styles.button} onClick={onClose} disabled={busy}>Cancelar</button>
                <button type="button" className={`${styles.button} ${styles.primary}`} onClick={run} disabled={busy}>
                  {busy ? 'Guardando…' : 'Guardar en el catálogo'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
