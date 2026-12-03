import { useState } from 'react';
import { FaChevronDown, FaFileAlt } from 'react-icons/fa';
import { OFFICIAL_DOCUMENTS, OfficialDocument } from '../data/officialDocuments';
import styles from './OfficialDocuments.module.css';

function DocLink({ doc }: { doc: OfficialDocument }) {
  return (
    <a href={doc.link} target="_blank" rel="noopener noreferrer" className={styles.docLink}>
      <FaFileAlt className={styles.docIcon} aria-hidden="true" />
      <span>{doc.name.replace(' - ', ' · ')}</span>
    </a>
  );
}

function DocGroup({ id, label, docs }: { id: string; label: string; docs: OfficialDocument[] }) {
  const [open, setOpen] = useState(false);
  if (docs.length === 0) return null;
  return (
    <li>
      <button
        type="button"
        className={styles.groupButton}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        <FaFileAlt className={styles.docIcon} aria-hidden="true" />
        <span>{label}</span>
        <FaChevronDown className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <ul id={id} className={styles.subList}>
          {docs.map((doc) => <li key={doc.link}><DocLink doc={doc} /></li>)}
        </ul>
      )}
    </li>
  );
}

export default function OfficialDocuments() {
  // En celular cada formato se despliega por separado; el primero parte abierto.
  const [openFamily, setOpenFamily] = useState<string | null>(OFFICIAL_DOCUMENTS[0]?.family ?? null);
  return (
    <section className={styles.card} aria-labelledby="official-docs-title">
      <h2 id="official-docs-title" className={styles.title}>Documentos oficiales</h2>
      <div className={styles.columns}>
        {OFFICIAL_DOCUMENTS.map((section) => {
          const isOracle = (doc: OfficialDocument) => doc.name.startsWith('Oráculo');
          const mainDocs = section.documents.filter((doc) => !isOracle(doc));
          const oracleDocs = section.documents.filter(isOracle);
          const [firstDoc, ...otherDocs] = mainDocs;
          return (
            <div key={section.title} className={styles.section}>
              <h3 className={`${styles.sectionTitle} ${section.family === 'pb' ? styles.pb : styles.fx}`}>
                <button
                  type="button"
                  className={styles.sectionToggle}
                  aria-expanded={openFamily === section.family}
                  onClick={() => setOpenFamily(openFamily === section.family ? null : section.family)}
                >
                  <span className={styles.toggleCaret} aria-hidden="true">▸</span>
                  {section.title}
                  <span className={styles.toggleCount}> · {section.documents.length + section.faqDocuments.length} documentos</span>
                </button>
              </h3>
              <ul className={`${styles.list} ${openFamily === section.family ? '' : styles.listClosed}`}>
                {firstDoc && <li><DocLink doc={firstDoc} /></li>}
                <DocGroup id={`faq-${section.family}`} label="Preguntas Frecuentes (F.A.Q.)" docs={section.faqDocuments} />
                <DocGroup id={`oraculo-${section.family}`} label="Documentos Oráculo" docs={oracleDocs} />
                {otherDocs.map((doc) => <li key={doc.link}><DocLink doc={doc} /></li>)}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
