// Detects cards that look like reworks but are not marked yet, so an admin can review them.
import type { CollectionCard } from '../types/collection';
import { groupKey } from './cardGrouping';
import { changeKinds, plainEffect, similarity, type ChangeKind } from './textDiff';

export type SuggestionReason =
  /** Same text as a version of the card that is already marked as rework. */
  | 'sameAsRework'
  /** The card has versions with different cost, force or ability, and none is marked. */
  | 'newVersion';

export interface ReworkSuggestion {
  /** Stable id: changes when the set of cards to mark changes. */
  id: string;
  name: string;
  type: string;
  reason: SuggestionReason;
  /** Versions the suggestion would mark as rework. */
  cards: CollectionCard[];
  /** Version they are compared against (an old one, or the marked rework). */
  reference: CollectionCard;
  kinds: ChangeKind[];
}

const isMarked = (card: CollectionCard) => Boolean(card.isRework || card.isReworked);
const isAlly = (card: CollectionCard) => card.type.toUpperCase().trim() === 'ALIADO';
/** Effect text without punctuation, so "Oros." and "Oros" count as the same word. */
const effectWords = (card: CollectionCard) => plainEffect(card.effect).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

/** Same game text: equal cost and force, and at least 85% of the ability's words in common. */
function sameGameText(a: CollectionCard, b: CollectionCard, words: Map<number, string>): boolean {
  if (a.cost !== b.cost) return false;
  if (isAlly(a) && isAlly(b) && a.attack !== b.attack) return false;
  return similarity(words.get(a.id) ?? '', words.get(b.id) ?? '') >= 0.85;
}

const maxId = (cards: CollectionCard[]) => Math.max(...cards.map((card) => card.id));
const suggestionId = (cards: CollectionCard[]) => cards.map((card) => card.id).sort((a, b) => a - b).join('-');

/**
 * Looks at every card with two or more versions and suggests:
 * - marking versions that have the same text as a version already marked as rework;
 * - when no version is marked and the texts differ, marking the newest text (highest id).
 * It never suggests unmarking: the admin decides that by hand.
 */
export function detectReworks(cards: CollectionCard[]): ReworkSuggestion[] {
  const byGroup = new Map<string, CollectionCard[]>();
  for (const card of cards) {
    const key = groupKey(card.name, card.type);
    const list = byGroup.get(key) ?? [];
    list.push(card);
    byGroup.set(key, list);
  }

  const suggestions: ReworkSuggestion[] = [];
  for (const versions of byGroup.values()) {
    if (versions.length < 2) continue;
    const sorted = [...versions].sort((a, b) => a.id - b.id);
    const words = new Map(sorted.map((card) => [card.id, effectWords(card)]));

    // Versions with the same game text form one "variant".
    const variants: CollectionCard[][] = [];
    for (const card of sorted) {
      const variant = variants.find((v) => sameGameText(v[0], card, words));
      if (variant) variant.push(card);
      else variants.push([card]);
    }

    const name = sorted[sorted.length - 1].name.trim();
    const type = sorted[0].type;

    for (const variant of variants) {
      const marked = variant.filter(isMarked);
      const unmarked = variant.filter((card) => !isMarked(card));
      if (marked.length === 0 || unmarked.length === 0) continue;
      const reference = [...marked].sort((a, b) => b.id - a.id)[0];
      suggestions.push({ id: suggestionId(unmarked), name, type, reason: 'sameAsRework', cards: unmarked, reference, kinds: [] });
    }

    if (variants.length >= 2 && !sorted.some(isMarked)) {
      const newest = variants.reduce((best, variant) => (maxId(variant) > maxId(best) ? variant : best));
      const older = variants.filter((variant) => variant !== newest);
      const reference = older.reduce((best, variant) => (maxId(variant) > maxId(best) ? variant : best));
      const oldCard = reference.reduce((a, b) => (b.id > a.id ? b : a));
      const newCard = newest.reduce((a, b) => (b.id > a.id ? b : a));
      suggestions.push({
        id: suggestionId(newest),
        name,
        type,
        reason: 'newVersion',
        cards: [...newest].sort((a, b) => b.id - a.id),
        reference: oldCard,
        kinds: changeKinds(oldCard, newCard),
      });
    }
  }

  // Surest first: same text as a marked rework, then cost or force changes, then text-only changes.
  const priority = (s: ReworkSuggestion) =>
    s.reason === 'sameAsRework' ? 0 : s.kinds.includes('Coste') || s.kinds.includes('Fuerza') ? 1 : 2;
  return suggestions.sort((a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name, 'es'));
}
