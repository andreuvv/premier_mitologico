import { useState } from 'react';
import { CollectionCard } from '../types/collection';
import { ReworkGroup } from '../hooks/useReworkGroups';
import { changeKinds, diffWords, plainEffect } from '../utils/textDiff';
import ReworkVersionColumn from './ReworkVersionColumn';
import styles from './ReworkComparisonRow.module.css';

interface ReworkComparisonRowProps {
  group: ReworkGroup;
  onViewCard?: (card: CollectionCard) => void;
}

const TYPE_LABELS: Record<string, string> = {
  ALIADO: 'Aliado',
  ARMA: 'Arma',
  TOTEM: 'Tótem',
  TALISMAN: 'Talismán',
  ORO: 'Oro',
};

const RACE_LABELS: Record<string, string> = {
  DRAGON: 'Dragón',
  FARAON: 'Faraón',
  HEROE: 'Héroe',
  TITAN: 'Titán',
  OLIMPICO: 'Olímpico',
  BARBARO: 'Bárbaro',
};

const titleCase = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

const typeLabel = (type?: string) => TYPE_LABELS[(type ?? '').toUpperCase()] ?? titleCase(type ?? '');
const raceLabel = (race: string) => RACE_LABELS[race.toUpperCase()] ?? titleCase(race);

function StatChange({ label, before, after, lowerIsBetter }: {
  label: string;
  before: number;
  after: number;
  lowerIsBetter: boolean;
}) {
  if (before === after) {
    return (
      <span className={`${styles.stat} ${styles.statSame}`}>
        {label} <b>{after}</b> sin cambio
      </span>
    );
  }
  const improved = lowerIsBetter ? after < before : after > before;
  return (
    <span className={`${styles.stat} ${improved ? styles.statBetter : styles.statWorse}`}>
      {label} <s>{before}</s> → <b>{after}</b> <span aria-hidden="true">{after < before ? '↓' : '↑'}</span>
      <span className={styles.srOnly}>{improved ? '(mejoró)' : '(empeoró)'}</span>
    </span>
  );
}

export default function ReworkComparisonRow({ group, onViewCard }: ReworkComparisonRowProps) {
  const [oldIndex, setOldIndex] = useState(0);
  const [newIndex, setNewIndex] = useState(0);

  const oldCard = group.oldVersions[Math.min(oldIndex, group.oldVersions.length - 1)];
  const newCard = group.reworkVersions[Math.min(newIndex, group.reworkVersions.length - 1)];
  const reference = newCard ?? oldCard;

  const races = (reference?.race ?? []).filter(Boolean).map(raceLabel);
  const subtitle = [typeLabel(reference?.type), ...races].filter(Boolean).join(' · ');
  const kinds = oldCard && newCard ? changeKinds(oldCard, newCard) : [];
  const parts = oldCard && newCard ? diffWords(plainEffect(oldCard.effect), plainEffect(newCard.effect)) : [];
  const isAlly = (reference?.type ?? '').toUpperCase() === 'ALIADO';

  return (
    <article className={styles.row}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h3 className={styles.name}>{reference?.name ?? group.name}</h3>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {kinds.length > 0 && (
          <ul className={styles.tags} aria-label="Qué cambió">
            {kinds.map((kind) => <li key={kind} className={styles.tag}>{kind}</li>)}
          </ul>
        )}
      </header>

      <div className={styles.body}>
        <div className={styles.versions}>
          <ReworkVersionColumn
            title="Antigua"
            versions={group.oldVersions}
            onViewCard={onViewCard}
            index={oldIndex}
            onIndexChange={setOldIndex}
          />

          <div className={styles.arrow} aria-hidden="true">→</div>

          <ReworkVersionColumn
            title="Rework"
            versions={group.reworkVersions}
            onViewCard={onViewCard}
            index={newIndex}
            onIndexChange={setNewIndex}
            showNewestBadge
          />
        </div>

        {oldCard && newCard && (
          <div className={styles.changes}>
            <div className={styles.stats}>
              <StatChange label="Coste" before={oldCard.cost} after={newCard.cost} lowerIsBetter />
              {isAlly && (
                <StatChange label="Fuerza" before={oldCard.attack} after={newCard.attack} lowerIsBetter={false} />
              )}
            </div>
            {parts.length > 0 && parts.every((p) => p.type === 'same') && (
              <div className={styles.textBlock}>
                <span className={styles.textLabel}>Habilidad sin cambios</span>
                <p className={styles.textBefore}>{parts.map((p) => p.text).join(' ')}</p>
              </div>
            )}
            {parts.some((p) => p.type !== 'same') && (
              <div className={styles.texts}>
                <div className={styles.textBlock}>
                  <span className={styles.textLabel}>Antes</span>
                  <p className={styles.textBefore}>
                    {parts.filter((p) => p.type !== 'added').map((p, i) => (
                      p.type === 'removed'
                        ? <del key={i} className={styles.removed}>{p.text}</del>
                        : <span key={i}>{p.text}</span>
                    )).flatMap((node, i) => (i === 0 ? [node] : [' ', node]))}
                  </p>
                </div>
                <div className={styles.textBlock}>
                  <span className={`${styles.textLabel} ${styles.textLabelNow}`}>Ahora</span>
                  <p className={styles.textAfter}>
                    {parts.filter((p) => p.type !== 'removed').map((p, i) => (
                      p.type === 'added'
                        ? <ins key={i} className={styles.added}>{p.text}</ins>
                        : <span key={i}>{p.text}</span>
                    )).flatMap((node, i) => (i === 0 ? [node] : [' ', node]))}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
