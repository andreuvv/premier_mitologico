import { useState } from 'react';
import { FaCheck, FaExclamationTriangle, FaRegStar, FaStar, FaTimes } from 'react-icons/fa';
import { CollectionCard } from '../../types/collection';
import {
  COST_CHART_TYPES,
  CostBucket,
  CostChartType,
  DECK_SIZE,
  DeckGroups,
  getCoverImageStyle,
  normalizeChartType,
  sortedTypeKeys,
} from './deckEditorUtils';
import styles from './DeckEditor.module.css';

export type CoverSettings = {
  imageUrl?: string;
  zoom: number;
  posX: number;
  posY: number;
};

export type PanelTab = 'main' | 'side' | 'analysis';

const TYPE_INFO: Record<CostChartType, { label: string; plural: string; tone: string }> = {
  Aliado: { label: 'Aliado', plural: 'Aliados', tone: styles.toneAliado },
  Talisman: { label: 'Talismán', plural: 'Talismanes', tone: styles.toneTalisman },
  Totem: { label: 'Tótem', plural: 'Tótems', tone: styles.toneTotem },
  Oro: { label: 'Oro', plural: 'Oros', tone: styles.toneOro },
  Arma: { label: 'Arma', plural: 'Armas', tone: styles.toneArma },
};

const TILE_ORDER: CostChartType[] = ['Aliado', 'Talisman', 'Totem', 'Oro', 'Arma'];
const CURVE_STACK: CostChartType[] = ['Oro', 'Aliado', 'Totem', 'Talisman', 'Arma'];

interface DeckPanelProps {
  name: string;
  tab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  deckIsValid: boolean;
  deckByType: DeckGroups;
  sideByType: DeckGroups;
  totalDeckCount: number;
  totalSideCount: number;
  sideMax: number;
  isDraft: boolean;
  errors: string[];
  warnings: string[];
  costDistribution: CostBucket[];
  cover: CoverSettings;
  onCoverImageChange: (url: string | undefined) => void;
  onZoomChange: (zoom: number) => void;
  onPosXChange: (posX: number) => void;
  onPosYChange: (posY: number) => void;
  canAddToSide: (card: CollectionCard) => boolean;
  canAddToMain: (card: CollectionCard) => boolean;
  onSelectCard: (card: CollectionCard) => void;
  onAddMain: (card: CollectionCard) => void;
  onRemoveMain: (cardId: number) => void;
  onAddSide: (card: CollectionCard) => void;
  onRemoveSide: (cardId: number) => void;
  onClose: () => void;
}

const sumGroup = (groups: DeckGroups, type: string) =>
  Object.entries(groups)
    .filter(([key]) => normalizeChartType(key) === type)
    .reduce((total, [, items]) => total + items.reduce((s, i) => s + i.count, 0), 0);

function CardRow({ card, count, onSelect, onAdd, onRemove, addDisabled, cover }: {
  card: CollectionCard;
  count: number;
  onSelect: (card: CollectionCard) => void;
  onAdd: (card: CollectionCard) => void;
  onRemove: (cardId: number) => void;
  addDisabled?: boolean;
  cover?: { isCover: boolean; onToggle: () => void };
}) {
  const isAlly = (card.type ?? '').toUpperCase() === 'ALIADO';
  return (
    <li className={styles.deckRow}>
      <span className={styles.rowCost} aria-label={`Coste ${card.cost ?? '–'}`}>{card.cost ?? '–'}</span>
      <button type="button" className={styles.rowName} onClick={() => onSelect(card)} title="Ver detalle">
        {card.name}
      </button>
      {isAlly && card.attack != null && (
        <span className={styles.rowForce} role="img" aria-label={`Fuerza ${card.attack}`}>{card.attack}</span>
      )}
      {cover && (
        <button
          type="button"
          className={cover.isCover ? `${styles.rowStar} ${styles.rowStarOn}` : styles.rowStar}
          onClick={cover.onToggle}
          aria-pressed={cover.isCover}
          aria-label={cover.isCover ? `Quitar ${card.name} como portada` : `Usar ${card.name} como portada`}
          title={cover.isCover ? 'Quitar portada' : 'Usar como portada'}
        >
          {cover.isCover ? <FaStar aria-hidden="true" /> : <FaRegStar aria-hidden="true" />}
        </button>
      )}
      <span className={styles.rowStepper}>
        <button type="button" onClick={() => onRemove(card.id)} aria-label={`Quitar una ${card.name}`}>−</button>
        <b>{count}</b>
        <button type="button" onClick={() => onAdd(card)} disabled={addDisabled} aria-label={`Agregar una ${card.name}`}>+</button>
      </span>
    </li>
  );
}

function GroupedList({ groups, empty, ...rowProps }: {
  groups: DeckGroups;
  empty: string;
  onSelect: (card: CollectionCard) => void;
  onAdd: (card: CollectionCard) => void;
  onRemove: (cardId: number) => void;
  canAdd: (card: CollectionCard) => boolean;
  coverUrl?: string;
  onCoverChange?: (url: string | undefined) => void;
}) {
  const keys = sortedTypeKeys(groups);
  if (keys.length === 0) return <p className={styles.panelEmpty}>{empty}</p>;
  return (
    <>
      {keys.map((type) => {
        const items = groups[type];
        const chartType = normalizeChartType(type);
        const info = chartType ? TYPE_INFO[chartType] : null;
        const total = items.reduce((s, i) => s + i.count, 0);
        return (
          <section key={type} className={`${styles.typeGroup} ${info?.tone ?? ''}`} aria-label={info?.plural ?? type}>
            <h3 className={styles.typeHead}>
              <span><span className={styles.typeSwatch} aria-hidden="true" />{info?.plural ?? type}</span>
              <span>{total}</span>
            </h3>
            <ul className={styles.rows}>
              {items.map(({ card, count }) => {
                const isCover = Boolean(rowProps.coverUrl) && rowProps.coverUrl === card.imageUrl;
                return (
                  <CardRow
                    key={card.id}
                    card={card}
                    count={count}
                    onSelect={rowProps.onSelect}
                    onAdd={rowProps.onAdd}
                    onRemove={rowProps.onRemove}
                    addDisabled={!rowProps.canAdd(card)}
                    cover={rowProps.onCoverChange ? {
                      isCover,
                      onToggle: () => rowProps.onCoverChange?.(isCover ? undefined : card.imageUrl),
                    } : undefined}
                  />
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function CostCurve({ costDistribution }: { costDistribution: CostBucket[] }) {
  const buckets = [0, 1, 2, 3, 4, 5].map((cost) => {
    const byType: Record<CostChartType, number> = { Oro: 0, Aliado: 0, Totem: 0, Talisman: 0, Arma: 0 };
    let count = 0;
    costDistribution
      .filter((bucket) => (cost === 5 ? bucket.cost >= 5 : bucket.cost === cost))
      .forEach((bucket) => {
        count += bucket.count;
        COST_CHART_TYPES.forEach((type) => { byType[type] += bucket.byType[type]; });
      });
    return { label: cost === 5 ? '5+' : String(cost), count, byType };
  });
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const totals = TILE_ORDER.map((type) => ({ type, count: buckets.reduce((s, b) => s + b.byType[type], 0) }));
  const description = buckets.filter((b) => b.count > 0).map((b) => `${b.count} de coste ${b.label}`).join(', ');
  return (
    <div className={styles.curve}>
      <h3 className={styles.curveTitle}>Curva de coste</h3>
      <div className={styles.curveBars} role="img" aria-label={`Curva de coste: ${description || 'sin cartas'}`}>
        {buckets.map((bucket) => (
          <div key={bucket.label} className={styles.curveCol}>
            <span className={bucket.count > 0 ? styles.curveCount : `${styles.curveCount} ${styles.curveZero}`}>{bucket.count}</span>
            <div className={styles.curveTrack}>
              {CURVE_STACK.filter((type) => bucket.byType[type] > 0).map((type) => (
                <div
                  key={type}
                  className={`${styles.curveSeg} ${TYPE_INFO[type].tone}`}
                  style={{ height: `${(bucket.byType[type] / max) * 100}%` }}
                  title={`${TYPE_INFO[type].label}: ${bucket.byType[type]}`}
                />
              ))}
            </div>
            <span className={styles.curveLabel}>{bucket.label}</span>
          </div>
        ))}
      </div>
      <div className={styles.curveLegend}>
        {totals.map(({ type, count }) => (
          <span key={type} className={TYPE_INFO[type].tone}>
            <span className={styles.typeSwatch} aria-hidden="true" />
            {TYPE_INFO[type].label} {count}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function DeckPanel(props: DeckPanelProps) {
  const {
    name, tab, onTabChange, deckIsValid, deckByType, sideByType, totalDeckCount, totalSideCount, sideMax,
    isDraft, errors, warnings, costDistribution, cover, onCoverImageChange, onZoomChange, onPosXChange, onPosYChange,
    canAddToSide, canAddToMain, onSelectCard, onAddMain, onRemoveMain, onAddSide, onRemoveSide, onClose,
  } = props;
  const [framing, setFraming] = useState(false);
  const coverCard = cover.imageUrl
    ? Object.values(deckByType).flat().find(({ card }) => card.imageUrl === cover.imageUrl)?.card
    : undefined;
  const issues = errors.length + (totalDeckCount !== DECK_SIZE && !isDraft ? 1 : 0);
  const nonGold = Object.entries(deckByType)
    .filter(([type]) => normalizeChartType(type) !== 'Oro')
    .flatMap(([, items]) => items);
  const nonGoldCount = nonGold.reduce((s, i) => s + i.count, 0);
  const averageCost = nonGoldCount > 0
    ? nonGold.reduce((s, { card, count }) => s + (card.cost ?? 0) * count, 0) / nonGoldCount
    : null;

  return (
    <>
      <div className={styles.panelSheetHead}>
        <span className={styles.sheetHandle} aria-hidden="true" />
        <div className={styles.panelSheetTitle}>
          <h2>{name || 'Tu mazo'}</h2>
          {deckIsValid && <span className={styles.validBadge}><FaCheck aria-hidden="true" /> Mazo válido</span>}
          <button type="button" className={styles.iconButtonPlain} onClick={onClose} aria-label="Cerrar">
            <FaTimes aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={styles.coverBox}>
        {cover.imageUrl && (
          <div
            className={styles.coverImage}
            style={{ backgroundImage: `url(${cover.imageUrl})`, ...getCoverImageStyle(cover.zoom, cover.posX, cover.posY) }}
            aria-hidden="true"
          />
        )}
        <span className={styles.coverName}>
          {coverCard ? <>★ Portada: {coverCard.name}</> : cover.imageUrl ? '★ Portada elegida' : 'Toca ☆ en una carta para usarla de portada'}
        </span>
        {cover.imageUrl && (
          <button type="button" className={styles.coverButton} onClick={() => setFraming((v) => !v)} aria-expanded={framing}>
            {framing ? 'Listo' : 'Ajustar encuadre'}
          </button>
        )}
      </div>
      {framing && cover.imageUrl && (
        <div className={styles.framing}>
          <label>
            <span>Zoom <b>{cover.zoom.toFixed(2)}×</b></span>
            <input type="range" min={1} max={2} step={0.01} value={cover.zoom} onChange={(e) => onZoomChange(Number(e.target.value))} />
          </label>
          <label>
            <span>Horizontal <b>{Math.round(cover.posX)}%</b></span>
            <input type="range" min={0} max={100} step={1} value={cover.posX} onChange={(e) => onPosXChange(Number(e.target.value))} />
          </label>
          <label>
            <span>Vertical <b>{Math.round(cover.posY)}%</b></span>
            <input type="range" min={0} max={100} step={1} value={cover.posY} onChange={(e) => onPosYChange(Number(e.target.value))} />
          </label>
          <div className={styles.framingActions}>
            <button type="button" className={styles.ghostButton} onClick={() => { onZoomChange(1); onPosXChange(50); onPosYChange(50); }}>
              Centrar
            </button>
            <button type="button" className={styles.ghostButton} onClick={() => { onCoverImageChange(undefined); setFraming(false); }}>
              Quitar portada
            </button>
          </div>
        </div>
      )}

      <div role="tablist" aria-label="Contenido del mazo" className={styles.panelTabs}>
        <button type="button" role="tab" aria-selected={tab === 'main'} className={tab === 'main' ? `${styles.panelTab} ${styles.panelTabOn}` : styles.panelTab} onClick={() => onTabChange('main')}>
          Mazo <span>{totalDeckCount}/{DECK_SIZE}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'side'} className={tab === 'side' ? `${styles.panelTab} ${styles.panelTabOn}` : styles.panelTab} onClick={() => onTabChange('side')}>
          Sidedeck <span>{totalSideCount}/{sideMax}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'analysis'} className={tab === 'analysis' ? `${styles.panelTab} ${styles.panelTabOn}` : styles.panelTab} onClick={() => onTabChange('analysis')}>
          Análisis {issues > 0 && <span className={styles.issueDot}>{issues}</span>}
        </button>
      </div>

      {tab === 'main' && (
        <>
          <div className={styles.tiles}>
            {TILE_ORDER.map((type) => {
              const count = sumGroup(deckByType, type);
              return (
                <div key={type} className={`${styles.tile} ${TYPE_INFO[type].tone}`}>
                  <b className={count === 0 ? styles.tileZero : undefined}>{count}</b>
                  <span>{TYPE_INFO[type].label}</span>
                </div>
              );
            })}
          </div>
          <CostCurve costDistribution={costDistribution} />
          {errors.length > 0 && (
            <button type="button" className={styles.issueStrip} onClick={() => onTabChange('analysis')}>
              <FaExclamationTriangle aria-hidden="true" /> {errors[0]}{errors.length > 1 ? ` (+${errors.length - 1})` : ''}
            </button>
          )}
          <GroupedList
            groups={deckByType}
            empty="Agrega cartas desde la grilla con +."
            onSelect={onSelectCard}
            onAdd={onAddMain}
            onRemove={onRemoveMain}
            canAdd={canAddToMain}
            coverUrl={cover.imageUrl}
            onCoverChange={onCoverImageChange}
          />
        </>
      )}

      {tab === 'side' && (
        <>
          <p className={styles.panelHint}>
            Cartas de cambio, de cualquier tipo. No cuentan en la curva ni en los totales del mazo.
          </p>
          {totalSideCount > sideMax && (
            <p className={styles.issueStrip}>El sidedeck supera el máximo de {sideMax} cartas.</p>
          )}
          <GroupedList
            groups={sideByType}
            empty="Elige «Sidedeck» sobre la grilla y agrega cartas con +."
            onSelect={onSelectCard}
            onAdd={onAddSide}
            onRemove={onRemoveSide}
            canAdd={canAddToSide}
          />
        </>
      )}

      {tab === 'analysis' && (
        <div className={styles.analysis}>
          {deckIsValid ? (
            <p className={styles.analysisOk}><FaCheck aria-hidden="true" /> El mazo cumple las reglas del formato.</p>
          ) : (
            <ul className={styles.analysisList}>
              {totalDeckCount < DECK_SIZE && <li className={styles.analysisError}>Faltan {DECK_SIZE - totalDeckCount} cartas para llegar a {DECK_SIZE}.</li>}
              {totalDeckCount > DECK_SIZE && <li className={styles.analysisError}>Sobran {totalDeckCount - DECK_SIZE} cartas.</li>}
              {errors.map((error) => <li key={error} className={styles.analysisError}>{error}</li>)}
            </ul>
          )}
          {warnings.length > 0 && (
            <ul className={styles.analysisList}>
              {warnings.map((warning) => <li key={warning} className={styles.analysisWarning}>{warning}</li>)}
            </ul>
          )}
          {isDraft && (
            <p className={styles.panelHint}>Borrador: puedes guardar con más o menos de {DECK_SIZE} cartas, pero el mazo queda privado.</p>
          )}
          <dl className={styles.analysisFacts}>
            <div><dt>Cartas</dt><dd>{totalDeckCount}/{DECK_SIZE}</dd></div>
            <div><dt>Sidedeck</dt><dd>{totalSideCount}/{sideMax}</dd></div>
            <div><dt>Coste medio sin oros</dt><dd>{averageCost === null ? '–' : averageCost.toFixed(2)}</dd></div>
            <div><dt>Oros</dt><dd>{sumGroup(deckByType, 'Oro')}</dd></div>
          </dl>
        </div>
      )}
    </>
  );
}
