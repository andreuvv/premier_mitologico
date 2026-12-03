// Applies the admin's card edits (Supabase tables card_overrides and
// card_rework_overrides) to a catalog. Mirrors src/services/collectionService.ts
// so the consolidated JSON shows exactly what the web showed.

export function slugify(name) {
  return (
    String(name ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'carta'
  );
}

function newCard(id, data, sample) {
  return {
    id,
    slug: slugify(data.name),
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
  };
}

/**
 * @param {object[]} cards       catalog cards (changed in place)
 * @param {object[]} cardRows    card_overrides rows: { card_id, data, is_new, hidden }
 * @param {object[]} reworkRows  card_rework_overrides rows: { card_id, is_rework }
 * @param {{ dropHidden?: boolean }} options
 * @returns {{ cards: object[], consolidated: { cards: object[], reworks: object[] }, report: object }}
 *   `consolidated` lists the rows now baked into the catalog (safe to delete).
 */
export function applyCardEdits(cards, cardRows, reworkRows, { dropHidden = false } = {}) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const report = { edited: [], created: [], skippedNew: [], hiddenKept: [], hiddenDropped: [], reworks: [], missing: [] };
  const consolidated = { cards: [], reworks: [] };
  const added = [];
  const drop = new Set();

  for (const row of cardRows) {
    const id = row.card_id;
    let card = byId.get(id);

    if (row.hidden && !dropHidden) {
      // Hiding stays in Supabase (reversible from the web); its row is left alone.
      report.hiddenKept.push(id);
      continue;
    }

    if (row.is_new) {
      if (card) {
        report.skippedNew.push(id); // the catalog already has that id: keep the catalog's card
        continue;
      }
      card = newCard(id, row.data ?? {}, cards[0]);
      added.push(card);
      byId.set(id, card);
      report.created.push(id);
    } else if (card) {
      Object.assign(card, row.data ?? {});
      if (row.data?.name) card.slug = slugify(row.data.name);
      if (Object.keys(row.data ?? {}).length > 0) report.edited.push(id);
    } else {
      report.missing.push(id); // edit for a card the catalog no longer has
      continue;
    }

    if (row.hidden) {
      drop.add(id);
      report.hiddenDropped.push(id);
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
    report.reworks.push(row.card_id);
    consolidated.reworks.push(row);
  }

  const result = [...added, ...cards].filter((card) => !drop.has(card.id));
  return { cards: result, consolidated, report };
}
