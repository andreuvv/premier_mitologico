// Writes the admin's card edits (Supabase tables card_overrides and
// card_rework_overrides) into a catalog. The same logic runs in
// scripts/lib/cardEdits.mjs, for consolidating from the command line: keep both in step.
import type { CollectionCard } from '../types/collection';

export interface CardEditRow {
  card_id: number;
  data: Partial<CollectionCard>;
  is_new: boolean;
  hidden: boolean;
  updated_at: string;
}

export interface ReworkEditRow {
  card_id: number;
  is_rework: boolean;
  updated_at: string;
}

export interface CardEditsReport {
  edited: number[];
  created: number[];
  skippedNew: number[];
  hiddenKept: number[];
  reworks: number[];
  missing: number[];
}

export function cardSlug(name: string | undefined): string {
  return (
    String(name ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'carta'
  );
}

export function buildNewCard(id: number, data: Partial<CollectionCard>, sample: CollectionCard | undefined): CollectionCard {
  return {
    id,
    slug: cardSlug(data.name),
    name: '',
    gameId: sample?.gameId ?? 1,
    collectorCode: '',
    type: 'ALIADO',
    cost: 0,
    attack: 0,
    imageUrl: '',
    artist: '',
    frequency: '',
    race: [],
    edition: { name: '', slug: '', __typename: 'Edition' },
    game: sample?.game ?? { name: '', slug: '', __typename: 'Game' },
    cardCategory: null,
    __typename: 'Card',
    ...data,
  } as CollectionCard;
}

/**
 * Applies the edits to `cards` (changed in place; new cards go first).
 * Hidden cards are left as they are: hiding stays in Supabase, where the web can undo it.
 * Returns the cards and the rows now written into them (safe to delete).
 */
export function applyCardEdits(cards: CollectionCard[], cardRows: CardEditRow[], reworkRows: ReworkEditRow[]) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const report: CardEditsReport = { edited: [], created: [], skippedNew: [], hiddenKept: [], reworks: [], missing: [] };
  const consolidated = { cards: [] as CardEditRow[], reworks: [] as ReworkEditRow[] };
  const added: CollectionCard[] = [];

  for (const row of cardRows) {
    if (row.hidden) {
      report.hiddenKept.push(row.card_id);
      continue;
    }
    const card = byId.get(row.card_id);
    if (row.is_new) {
      if (card) {
        report.skippedNew.push(row.card_id);
        continue;
      }
      const created = buildNewCard(row.card_id, row.data ?? {}, cards[0]);
      added.push(created);
      byId.set(created.id, created);
      report.created.push(created.id);
    } else if (card) {
      Object.assign(card, row.data ?? {});
      if (row.data?.name) card.slug = cardSlug(row.data.name);
      report.edited.push(card.id);
    } else {
      report.missing.push(row.card_id);
      continue;
    }
    consolidated.cards.push(row);
  }

  for (const row of reworkRows) {
    const card = byId.get(row.card_id);
    if (!card) {
      report.missing.push(row.card_id);
      continue;
    }
    card.isRework = row.is_rework;
    if (!row.is_rework) delete card.isReworked;
    report.reworks.push(card.id);
    consolidated.reworks.push(row);
  }

  return { cards: [...added, ...cards], consolidated, report };
}
