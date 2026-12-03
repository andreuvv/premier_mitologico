import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import SectionLoader from '../components/loading/SectionLoader';
import { formatSectionConfig, formatVariantConfig } from '../config/constants';
import {
  formatDocumentSlug,
  getFormatDocument,
  saveFormatDocument,
} from '../services/formatDocumentService';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { FormatSection, FormatVariant } from '../types';
import styles from './GameFormatsPage.module.css';
import RulebookPage from '../components/rulebook/RulebookPage';
import { rulebookHeadingComponents, type RulebookGroup } from '../components/rulebook/rulebookUtils';
import rulebookStyles from '../components/rulebook/Rulebook.module.css';

const getInitialState = (sectionParam?: string, variantParam?: string) => {
  if (variantParam) {
    const variant = Object.values(FormatVariant).find((value) => value === variantParam);
    if (variant) {
      const sectionEntry = Object.entries(formatSectionConfig).find(([, config]) =>
        config.variants?.includes(variant),
      );
      if (sectionEntry) {
        return {
          section: sectionEntry[0] as FormatSection,
          variant,
        };
      }
    }
  } else if (sectionParam) {
    const section = Object.values(FormatSection).find((value) => value === sectionParam);
    if (section) {
      return { section, variant: null };
    }
  }

  return { section: FormatSection.PRIMER_BLOQUE, variant: null };
};

const MarkdownBody: React.FC<{ content: string }> = ({ content }) => (
  <div className={rulebookStyles.markdown}>
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={rulebookHeadingComponents}>{content}</ReactMarkdown>
  </div>
);

const GameFormatsPage: React.FC = () => {
  const { section: sectionParam, variant: variantParam } = useParams<{
    section?: string;
    variant?: string;
  }>();
  const navigate = useNavigate();
  const initialState = getInitialState(sectionParam, variantParam);
  const [selectedSection, setSelectedSection] = useState<FormatSection>(initialState.section);
  const [selectedVariant, setSelectedVariant] = useState<FormatVariant | null>(initialState.variant);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const { isAdmin } = useIsAdmin();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const slug = formatDocumentSlug(selectedSection, selectedVariant);




  useEffect(() => {
    if (variantParam) {
      const variant = Object.values(FormatVariant).find((value) => value === variantParam);
      if (variant) {
        setSelectedVariant(variant);
        const sectionEntry = Object.entries(formatSectionConfig).find(([, config]) =>
          config.variants?.includes(variant),
        );
        if (sectionEntry) {
          setSelectedSection(sectionEntry[0] as FormatSection);
        }
      }
    } else if (sectionParam) {
      const section = Object.values(FormatSection).find((value) => value === sectionParam);
      if (section) {
        setSelectedSection(section);
        setSelectedVariant(null);
      }
    } else {
      setSelectedSection(FormatSection.PRIMER_BLOQUE);
      setSelectedVariant(null);
    }
  }, [sectionParam, variantParam]);

  useEffect(() => {
    let cancelled = false;

    const fetchContent = async () => {
      setLoading(true);
      setLoadError(false);
      setEditing(false);
      setSaveError(null);

      const result = await getFormatDocument(selectedSection, selectedVariant);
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
  }, [selectedSection, selectedVariant]);

  const handleSectionClick = (section: FormatSection) => {
    setSelectedSection(section);
    setSelectedVariant(null);
    navigate(`/game-formats/${section}`);
  };

  const handleVariantClick = (variant: FormatVariant, section: FormatSection) => {
    setSelectedSection(section);
    setSelectedVariant(variant);
    navigate(`/game-formats/${section}/${variant}`);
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
    const result = await saveFormatDocument(slug, draft);
    setSaving(false);

    if (!result.success) {
      setSaveError(result.error ?? 'No se pudo guardar el formato.');
      return;
    }

    setContent(draft);
    setUpdatedAt(new Date().toISOString());
    setLoadError(false);
    setEditing(false);
  };

  const groups: RulebookGroup[] = Object.entries(formatSectionConfig).map(([id, config]) => ({
    id,
    title: config.title,
    icon: config.icon,
    children: (config.variants ?? []).map((sub) => ({ id: sub, title: formatVariantConfig[sub].title })),
  }));

  return (
    <RulebookPage
      title="Formatos"
      lede="Reglas de construcción y variantes de Primer Bloque, Furia Extendido y formatos especiales."
      groups={groups}
      activeGroup={selectedSection}
      activeChild={selectedVariant}
      onSelect={(groupId, childId) => {
        if (childId) handleVariantClick(childId as FormatVariant, groupId as FormatSection);
        else handleSectionClick(groupId as FormatSection);
      }}
      markdown={editing || loading ? '' : content}
      updatedAt={updatedAt}
      onEdit={isAdmin && !loading && !editing ? handleStartEdit : undefined}
    >
      {loading ? (
        <SectionLoader message="Cargando formato" />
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
                aria-label="Contenido del formato en Markdown"
              />
            </label>
            <div className={styles.previewPane}>
              <span className={styles.paneLabel}>Vista previa</span>
              <div className={styles.previewScroll}>
                {draft.trim() ? (
                  <MarkdownBody content={draft} />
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
          <h3>No se pudo cargar este formato</h3>
          <p>Intenta de nuevo en un momento. Si el problema sigue, avísanos.</p>
        </div>
      ) : content.trim() ? (
        <MarkdownBody content={content} />
      ) : (
        <div className={styles.status}>
          <h3>Este formato todavía no tiene contenido</h3>
          <p>
            {isAdmin
              ? 'Usa Editar para escribir el markdown de esta página.'
              : 'Vuelve más tarde para leer las reglas.'}
          </p>
        </div>
      )}
    </RulebookPage>
  );
};

export default GameFormatsPage;
