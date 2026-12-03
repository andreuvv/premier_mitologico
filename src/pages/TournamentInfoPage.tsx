import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import SectionLoader from '../components/loading/SectionLoader';
import { infoSectionConfig, tournamentSubsectionConfig } from '../config/constants';
import {
  getInfoDocument,
  infoDocumentSlug,
  saveInfoDocument,
} from '../services/infoDocumentService';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { InfoSection, TournamentSubsection } from '../types';
import styles from './GameFormatsPage.module.css';
import RulebookPage from '../components/rulebook/RulebookPage';
import { rulebookHeadingComponents, type RulebookGroup } from '../components/rulebook/rulebookUtils';
import rulebookStyles from '../components/rulebook/Rulebook.module.css';
import copyStyles from './TournamentInfoPage.module.css';

const BANK_DETAILS_MARKER = 'ANDRE VERA VEAS';

const getInitialState = (sectionParam?: string, subsectionParam?: string) => {
  if (subsectionParam) {
    const subsection = Object.values(TournamentSubsection).find((value) => value === subsectionParam);
    if (subsection) {
      const sectionEntry = Object.entries(infoSectionConfig).find(([, config]) =>
        config.subsections?.includes(subsection),
      );
      if (sectionEntry) {
        return {
          section: sectionEntry[0] as InfoSection,
          subsection,
        };
      }
    }
  } else if (sectionParam) {
    const section = Object.values(InfoSection).find((value) => value === sectionParam);
    if (section) {
      return { section, subsection: null };
    }
  }

  return { section: InfoSection.GENERAL, subsection: null };
};

const TournamentInfoPage: React.FC = () => {
  const { section: sectionParam, subsection: subsectionParam } = useParams<{
    section?: string;
    subsection?: string;
  }>();
  const navigate = useNavigate();
  const initialState = getInitialState(sectionParam, subsectionParam);
  const [selectedSection, setSelectedSection] = useState<InfoSection>(initialState.section);
  const [selectedSubsection, setSelectedSubsection] = useState<TournamentSubsection | null>(
    initialState.subsection,
  );
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const { isAdmin } = useIsAdmin();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  const slug = infoDocumentSlug(selectedSection, selectedSubsection);
  const showBankCopy = selectedSection === InfoSection.PRIZES_AND_FUNDING && !selectedSubsection;




  useEffect(() => {
    if (subsectionParam) {
      const subsection = Object.values(TournamentSubsection).find((value) => value === subsectionParam);
      if (subsection) {
        setSelectedSubsection(subsection);
        const sectionEntry = Object.entries(infoSectionConfig).find(([, config]) =>
          config.subsections?.includes(subsection),
        );
        if (sectionEntry) {
          setSelectedSection(sectionEntry[0] as InfoSection);
        }
      }
    } else if (sectionParam) {
      const section = Object.values(InfoSection).find((value) => value === sectionParam);
      if (section) {
        setSelectedSection(section);
        setSelectedSubsection(null);
      }
    } else {
      setSelectedSection(InfoSection.GENERAL);
      setSelectedSubsection(null);
    }
  }, [sectionParam, subsectionParam]);

  useEffect(() => {
    let cancelled = false;

    const fetchContent = async () => {
      setLoading(true);
      setLoadError(false);
      setEditing(false);
      setSaveError(null);

      const result = await getInfoDocument(selectedSection, selectedSubsection);
      if (cancelled) return;

      setContent(result.content);
      setUpdatedAt(result.updatedAt ?? null);
      setDraft(result.content);
      setLoadError(result.error);
      setLoading(false);
    };

    fetchContent();

    return () => {
      cancelled = true;
    };
  }, [selectedSection, selectedSubsection]);

  const handleSectionClick = (section: InfoSection) => {
    setSelectedSection(section);
    setSelectedSubsection(null);
    navigate(`/tournament-info/${section}`);
  };

  const handleSubsectionClick = (subsection: TournamentSubsection, section: InfoSection) => {
    setSelectedSection(section);
    setSelectedSubsection(subsection);
    navigate(`/tournament-info/${section}/${subsection}`);
  };

  const handleCopyClick = () => {
    const textToCopy = `ANDRE VERA VEAS
18.537.438-6
Banco Itaú
Cuenta Corriente
0222946443
VEANVE@GMAIL.COM`;

    navigator.clipboard.writeText(textToCopy).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  const handleStartEdit = () => {
    setDraft(content);
    setSaveError(null);
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setDraft(content);
    setSaveError(null);
    setEditing(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    const result = await saveInfoDocument(slug, draft);
    setSaving(false);

    if (!result.success) {
      setSaveError(result.error ?? 'No se pudo guardar la sección.');
      return;
    }

    setContent(draft);
    setUpdatedAt(new Date().toISOString());
    setLoadError(false);
    setEditing(false);
  };

  const markdownComponents = {
    code: ({ className, children, ...props }: React.ComponentPropsWithoutRef<'code'>) => {
      const codeText = String(children).replace(/\n$/, '');

      if (showBankCopy && codeText.includes(BANK_DETAILS_MARKER)) {
        return (
          <div className={copyStyles.copyContainer}>
            <pre className={copyStyles.copyData}>
              <code>{codeText}</code>
            </pre>
            <button type="button" className={copyStyles.copyButton} onClick={handleCopyClick}>
              {copySuccess ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        );
      }

      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    },
  };

  const renderMarkdown = (markdown: string) => (
    <div className={rulebookStyles.markdown}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ ...rulebookHeadingComponents, ...markdownComponents }}>
        {markdown}
      </ReactMarkdown>
    </div>
  );

  const groups: RulebookGroup[] = Object.entries(infoSectionConfig).map(([id, config]) => ({
    id,
    title: config.title,
    icon: config.icon,
    children: (config.subsections ?? []).map((sub) => ({ id: sub, title: tournamentSubsectionConfig[sub].title })),
  }));

  return (
    <RulebookPage
      title="Info Torneo"
      lede="Sistema de juego, reglas, premios, participantes y cronograma del torneo."
      groups={groups}
      activeGroup={selectedSection}
      activeChild={selectedSubsection}
      onSelect={(groupId, childId) => {
        if (childId) handleSubsectionClick(childId as TournamentSubsection, groupId as InfoSection);
        else handleSectionClick(groupId as InfoSection);
      }}
      markdown={editing || loading ? '' : content}
      updatedAt={updatedAt}
      onEdit={isAdmin && !loading && !editing ? handleStartEdit : undefined}
    >
      {loading ? (
        <SectionLoader message="Cargando sección" />
      ) : editing ? (
        <div className={styles.editor}>
          <div className={styles.editorGrid}>
            <label className={styles.editorPane}>
              <span className={styles.paneLabel}>Markdown</span>
              <textarea
                className={styles.textarea}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                spellCheck={false}
                aria-label="Contenido de la sección en Markdown"
              />
            </label>
            <div className={styles.previewPane}>
              <span className={styles.paneLabel}>Vista previa</span>
              <div className={styles.previewScroll}>
                {draft.trim() ? (
                  renderMarkdown(draft)
                ) : (
                  <p className={styles.empty}>La vista previa está vacía.</p>
                )}
              </div>
            </div>
          </div>
          {saveError && <p className={styles.saveError}>{saveError}</p>}
          <div className={styles.editorActions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={handleCancelEdit}
              disabled={saving}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={styles.saveButton}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      ) : loadError ? (
        <div className={styles.status}>
          <h3>No se pudo cargar esta sección</h3>
          <p>Intenta de nuevo en un momento. Si el problema sigue, avísanos.</p>
        </div>
      ) : content.trim() ? (
        renderMarkdown(content)
      ) : (
        <div className={styles.status}>
          <h3>Esta sección todavía no tiene contenido</h3>
          <p>
            {isAdmin
              ? 'Usa Editar para escribir el markdown de esta página.'
              : 'Vuelve más tarde para leer la información.'}
          </p>
        </div>
      )}
    </RulebookPage>
  );
};

export default TournamentInfoPage;
