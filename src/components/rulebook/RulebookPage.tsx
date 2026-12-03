import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { FaCheck, FaChevronDown, FaPen, FaRegClock, FaTimes } from 'react-icons/fa';
import { getIcon } from '../../utils/iconMapper';
import { extractHeadings, flattenRulebook, updatedLabel, type RulebookGroup } from './rulebookUtils';
import styles from './Rulebook.module.css';

interface RulebookPageProps {
  /** Page title, e.g. "Info Torneo". */
  title: string;
  lede: string;
  groups: RulebookGroup[];
  activeGroup: string;
  activeChild: string | null;
  onSelect: (groupId: string, childId: string | null) => void;
  /** The markdown shown, for the "En esta página" index; empty while editing. */
  markdown: string;
  updatedAt?: string | null;
  onEdit?: () => void;
  children: ReactNode;
}

/** Shared layout of the rulebook pages (Info Torneo and Formatos). */
export default function RulebookPage({
  title,
  lede,
  groups,
  activeGroup,
  activeChild,
  onSelect,
  markdown,
  updatedAt,
  onEdit,
  children,
}: RulebookPageProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const entries = useMemo(() => flattenRulebook(groups), [groups]);
  const index = entries.findIndex((entry) => entry.groupId === activeGroup && entry.childId === activeChild);
  const current = entries[index];
  const prev = index > 0 ? entries[index - 1] : null;
  const next = index >= 0 && index < entries.length - 1 ? entries[index + 1] : null;
  const group = groups.find((item) => item.id === activeGroup);
  const headings = useMemo(() => extractHeadings(markdown), [markdown]);
  const updated = updatedLabel(updatedAt);

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheetOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [sheetOpen]);

  const select = (groupId: string, childId: string | null) => {
    setSheetOpen(false);
    onSelect(groupId, childId);
  };

  const navList = (inSheet: boolean) => (
    <ul className={styles.navList}>
      {groups.map((item) => {
        const Icon = item.icon ? getIcon(item.icon) : null;
        const groupActive = item.id === activeGroup && activeChild === null;
        return (
          <li key={item.id}>
            <button
              type="button"
              className={`${styles.navGroup} ${groupActive ? styles.navActive : ''}`}
              aria-current={groupActive ? 'page' : undefined}
              onClick={() => select(item.id, null)}
            >
              {Icon && !inSheet && <Icon className={styles.navIcon} aria-hidden="true" />}
              <span className={styles.navLabel}>{item.title}</span>
              {inSheet && groupActive && <FaCheck aria-hidden="true" />}
            </button>
            {item.children.length > 0 && (
              <ul className={styles.navChildren}>
                {item.children.map((child) => {
                  const childActive = item.id === activeGroup && child.id === activeChild;
                  return (
                    <li key={child.id}>
                      <button
                        type="button"
                        className={`${styles.navChild} ${childActive ? styles.navChildActive : ''}`}
                        aria-current={childActive ? 'page' : undefined}
                        onClick={() => select(item.id, child.id)}
                      >
                        <span className={styles.navLabel}>{child.title}</span>
                        {inSheet && childActive && <FaCheck aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <main className={styles.page}>
      <header className={styles.pageHead}>
        <span className={styles.kicker}>Reglamento</span>
        <h1 className={styles.pageTitle}>{title}</h1>
        <p className={styles.lede}>{lede}</p>
      </header>

      <button type="button" className={styles.picker} aria-haspopup="dialog" onClick={() => setSheetOpen(true)}>
        <span className={styles.pickerText}>
          <span className={styles.pickerLabel}>Sección</span>
          <span className={styles.pickerValue}>{current?.title ?? title}</span>
        </span>
        <span className={styles.pickerAction}>Cambiar <FaChevronDown aria-hidden="true" /></span>
      </button>

      <div className={styles.layout}>
        <nav className={styles.sidebar} aria-label={`Secciones de ${title}`}>
          {navList(false)}
        </nav>

        <article className={styles.article}>
          <div className={styles.articleHead}>
            <div className={styles.articleHeadText}>
              <nav aria-label="Ruta" className={styles.crumbs}>
                <span>{title}</span>
                {activeChild && group && (
                  <>
                    <span aria-hidden="true" className={styles.crumbSep}>›</span>
                    <span>{group.title}</span>
                  </>
                )}
                <span aria-hidden="true" className={styles.crumbSep}>›</span>
                <span className={styles.crumbCurrent}>{current?.title}</span>
              </nav>
              <h2 className={styles.articleTitle}>{current?.title}</h2>
              {updated && <span className={styles.updated}><FaRegClock aria-hidden="true" />{updated}</span>}
            </div>
            {onEdit && (
              <button type="button" className={styles.button} onClick={onEdit}>
                <FaPen aria-hidden="true" /> Editar
              </button>
            )}
          </div>
          <hr className={styles.rule} />
          {children}
          {(prev || next) && (
            <>
              <hr className={styles.rule} />
              <nav aria-label="Secciones" className={styles.pager}>
                {prev ? (
                  <button type="button" className={styles.pagerCard} onClick={() => select(prev.groupId, prev.childId)}>
                    <span className={styles.pagerLabel}>← Anterior</span>
                    <b>{prev.title}</b>
                  </button>
                ) : <span className={styles.pagerSpacer} />}
                {next ? (
                  <button type="button" className={`${styles.pagerCard} ${styles.pagerNext}`} onClick={() => select(next.groupId, next.childId)}>
                    <span className={styles.pagerLabel}>Siguiente →</span>
                    <b>{next.title}</b>
                  </button>
                ) : <span className={styles.pagerSpacer} />}
              </nav>
            </>
          )}
        </article>

        <aside className={styles.toc} aria-label="En esta página">
          {headings.length > 1 && (
            <>
              <span className={styles.tocTitle}>En esta página</span>
              <ul className={styles.tocList}>
                {headings.map((heading) => (
                  <li key={heading.id}>
                    <a href={`#${heading.id}`} className={styles.tocLink}>{heading.title}</a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>

      {sheetOpen && (
        <div className={styles.sheetBackdrop} onClick={() => setSheetOpen(false)}>
          <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="rulebook-sheet-title" onClick={(event) => event.stopPropagation()}>
            <span className={styles.sheetHandle} aria-hidden="true" />
            <div className={styles.sheetHead}>
              <h2 id="rulebook-sheet-title" className={styles.sheetTitle}>Secciones</h2>
              <button type="button" className={styles.sheetClose} aria-label="Cerrar" onClick={() => setSheetOpen(false)}>
                <FaTimes aria-hidden="true" />
              </button>
            </div>
            <div className={styles.sheetBody}>{navList(true)}</div>
          </div>
        </div>
      )}
    </main>
  );
}
