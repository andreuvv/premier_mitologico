import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FaArrowLeft, FaArrowRight, FaLink, FaPen } from 'react-icons/fa';
import { CollectionFormat, type CollectionCard } from '../types/collection';
import { loadCollectionCards } from '../services/collectionService';
import CardDetailContent from '../components/card-detail/CardDetailContent';
import CardCollectionActions from '../components/card-detail/CardCollectionActions';
import CardEditorDialog, { type CardEditResult } from '../components/card-editor/CardEditorDialog';
import { useIsAdmin } from '../hooks/useIsAdmin';
import styles from '../components/card-detail/CardDetail.module.css';

interface Loaded {
  key: string;
  cards: CollectionCard[];
  error: boolean;
}

const cardPath = (format: CollectionFormat, card: CollectionCard) => `/coleccion/carta/${format}/${card.id}/${card.slug}`;

export default function CardDetailPage() {
  const { format: formatParam, id, slug: slugParam } = useParams<{ format: string; id: string; slug: string }>();
  const format = formatParam === CollectionFormat.FURIA_EXTENDIDO ? CollectionFormat.FURIA_EXTENDIDO : CollectionFormat.PRIMER_BLOQUE;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    loadCollectionCards(format)
      .then((data) => {
        if (!cancelled) setLoaded({ key: format, cards: data.data.CardCatalog.cards, error: false });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: format, cards: [], error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [format]);

  const formatLabel = format === CollectionFormat.PRIMER_BLOQUE ? 'Primer Bloque' : 'Furia Extendido';
  const listPath = `/coleccion?format=${format}`;

  if (!loaded || loaded.key !== format) {
    return <div className={styles.state}>Cargando carta…</div>;
  }

  const index = loaded.cards.findIndex((item) => item.id === Number(id));
  const card = index >= 0 ? loaded.cards[index] : null;

  if (!card) {
    return (
      <div className={styles.state}>
        <p>No encontramos esa carta.</p>
        <Link to={listPath} className={styles.textLink}>Volver a Cartas</Link>
      </div>
    );
  }

  const prev = index > 0 ? loaded.cards[index - 1] : null;
  const next = index < loaded.cards.length - 1 ? loaded.cards[index + 1] : null;
  const hasRework = card.isRework || card.isReworked;

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };

  const links = (
    <div className={styles.linkRow}>
      <button type="button" className={styles.button} onClick={copyLink}>
        <FaLink aria-hidden="true" /> {copied ? 'Enlace copiado' : 'Copiar enlace'}
      </button>
      {isAdmin && (
        <button type="button" className={styles.button} onClick={() => setEditing(true)}>
          <FaPen aria-hidden="true" /> Editar carta
        </button>
      )}
      {hasRework && (
        <Link to={`/reworks?q=${encodeURIComponent(card.name)}`} className={styles.textLink}>
          Ver en Reworks <FaArrowRight aria-hidden="true" />
        </Link>
      )}
    </div>
  );

  return (
    <main className={styles.page}>
      <div className={styles.topRow}>
        <nav aria-label="Ruta" className={styles.crumbs}>
          <Link to={listPath}>Cartas</Link>
          <span className={styles.crumbSep} aria-hidden="true">›</span>
          <Link to={listPath}>{formatLabel}</Link>
          <span className={styles.crumbSep} aria-hidden="true">›</span>
          <span className={styles.crumbCurrent} aria-current="page">{card.name}</span>
        </nav>
        <div className={styles.pager}>
          {prev && (
            <Link to={cardPath(format, prev)} className={styles.button} aria-label={`Carta anterior: ${prev.name}`}>
              <FaArrowLeft aria-hidden="true" /> Anterior
            </Link>
          )}
          {next && (
            <Link to={cardPath(format, next)} className={styles.button} aria-label={`Carta siguiente: ${next.name}`}>
              Siguiente <FaArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      <Link to={listPath} className={styles.backLink}>
        <FaArrowLeft aria-hidden="true" /> Cartas
      </Link>

      <div className={styles.layout}>
        <div className={styles.media}>
          {card.imageUrl ? (
            <img src={card.imageUrl} alt={card.name} className={styles.image} />
          ) : (
            <div className={`${styles.image} ${styles.imagePlaceholder}`}>Sin imagen</div>
          )}
          {links}
        </div>
        <div>
          <CardDetailContent
            card={card}
            format={format === CollectionFormat.PRIMER_BLOQUE ? 'pb' : 'fx'}
            actions={<CardCollectionActions card={card} format={format} />}
          />
          <div className={styles.mobileOnly} style={{ marginTop: 18 }}>{links}</div>
        </div>
      </div>

      {editing && (
        <CardEditorDialog
          format={format}
          formatName={formatLabel}
          card={card}
          cards={loaded.cards}
          onClose={() => setEditing(false)}
          onDone={(edited, result: CardEditResult) => {
            setEditing(false);
            if (result === 'hidden') {
              navigate(listPath);
              return;
            }
            loadCollectionCards(format).then((data) => {
              setLoaded({ key: format, cards: [...data.data.CardCatalog.cards], error: false });
              if (edited.slug !== slugParam) navigate(cardPath(format, edited), { replace: true });
            });
          }}
        />
      )}
    </main>
  );
}
