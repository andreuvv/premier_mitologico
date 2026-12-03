
import { CollectionCard, CollectionCatalog, CollectionFormat } from '../types/collection';
import { supabase } from '../config/supabase';
import type { Json } from '../types/database';
import { applyCardEdits, buildNewCard, cardSlug, type CardEditRow, type CardEditsReport, type ReworkEditRow } from '../utils/cardEdits';

const BUCKET = 'card-catalogs';

const formatToFile: Record<CollectionFormat, string> = {
  [CollectionFormat.PRIMER_BLOQUE]: 'cartas_pb.json',
  [CollectionFormat.FURIA_EXTENDIDO]: 'cartas_fx.json',
};

// Catalogs are several MB each. Instead of busting the cache on every page load,
// the URL is versioned with the object's eTag from Storage: the browser reuses
// its cached copy until the catalog is re-uploaded, and a new upload changes the
// URL, so users get it on their next load.
const catalogRequests = new Map<CollectionFormat, Promise<CollectionCatalog>>();
let catalogVersionsRequest: Promise<Map<string, string>> | null = null;

function getLocalCatalogUrl(filename: string): string {
  return `${import.meta.env.BASE_URL}assets/json/${filename}`;
}

function loadCatalogVersions(): Promise<Map<string, string>> {
  if (!catalogVersionsRequest) {
    catalogVersionsRequest = (async () => {
      const versions = new Map<string, string>();
      const { data, error } = await supabase.storage.from(BUCKET).list('', { limit: 100 });
      if (error) throw error;
      for (const item of data ?? []) {
        const tag = (item.metadata?.eTag as string | undefined) ?? item.updated_at ?? '';
        if (tag) versions.set(item.name, tag.replace(/"/g, ''));
      }
      return versions;
    })();
    catalogVersionsRequest.catch(() => {
      catalogVersionsRequest = null;
    });
  }
  return catalogVersionsRequest;
}

async function getSupabaseCatalogRequest(filename: string): Promise<{ url: string; init: RequestInit }> {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename);
  try {
    const version = (await loadCatalogVersions()).get(filename);
    if (version) {
      return { url: `${data.publicUrl}?v=${encodeURIComponent(version)}`, init: {} };
    }
  } catch (error) {
    console.warn('Could not read catalog versions, revalidating instead:', error);
  }
  // No version available: let the browser revalidate (ETag → 304 when unchanged).
  return { url: data.publicUrl, init: { cache: 'no-cache' } };
}

async function fetchCatalog(url: string, init: RequestInit = {}): Promise<CollectionCatalog> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Failed to load collection: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

async function loadCatalogFile(format: CollectionFormat): Promise<CollectionCatalog> {
  const filename = formatToFile[format];

  try {
    const { url, init } = await getSupabaseCatalogRequest(filename);
    return await fetchCatalog(url, init);
  } catch (error) {
    console.warn('Supabase catalog load failed, falling back to local JSON:', error);
    return fetchCatalog(getLocalCatalogUrl(filename), { cache: 'no-cache' });
  }
}

/** Rework marks the admin set from the Reworks page (table card_rework_overrides). */
async function loadReworkOverrides(format: CollectionFormat): Promise<Map<number, boolean>> {
  const { data, error } = await supabase
    .from('card_rework_overrides')
    .select('card_id, is_rework')
    .eq('format', format);
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.card_id as number, row.is_rework as boolean]));
}

function applyReworkFlag(card: CollectionCard, isRework: boolean) {
  card.isRework = isRework;
  if (!isRework) card.isReworked = false;
}

// --- Admin card edits (table card_overrides) ------------------------------

/** Card fields the admin can change. */
export type CardEditableFields = Pick<
  CollectionCard,
  'name' | 'type' | 'race' | 'cost' | 'attack' | 'effect' | 'flavor' | 'frequency' | 'edition' | 'collectorCode' | 'artist' | 'unique' | 'imageUrl'
>;

interface CardOverrideRow {
  card_id: number;
  data: Partial<CollectionCard>;
  is_new: boolean;
  hidden: boolean;
}

/** Catalog values of cards the admin edited, to show and restore the original. */
const originalCards = new Map<CollectionFormat, Map<number, CollectionCard>>();
/** Cards the admin hid, kept so they can be shown again. */
const hiddenCards = new Map<CollectionFormat, Map<number, CollectionCard>>();
/** Ids of cards the admin created. */
const createdCards = new Map<CollectionFormat, Set<number>>();

function formatMap<T>(store: Map<CollectionFormat, T>, format: CollectionFormat, empty: () => T): T {
  let value = store.get(format);
  if (!value) {
    value = empty();
    store.set(format, value);
  }
  return value;
}

async function loadCardOverrides(format: CollectionFormat): Promise<CardOverrideRow[]> {
  const { data, error } = await supabase
    .from('card_overrides')
    .select('card_id, data, is_new, hidden')
    .eq('format', format);
  if (error) throw error;
  return (data ?? []) as unknown as CardOverrideRow[];
}

function applyCardOverrides(format: CollectionFormat, catalog: CollectionCatalog, rows: CardOverrideRow[]) {
  const cards = catalog.data.CardCatalog.cards;
  const byId = new Map(cards.map((card) => [card.id, card]));
  const originals = formatMap(originalCards, format, () => new Map());
  const hidden = formatMap(hiddenCards, format, () => new Map());
  const created = formatMap(createdCards, format, () => new Set());
  const added: CollectionCard[] = [];

  for (const row of rows) {
    let card = byId.get(row.card_id);
    if (row.is_new) {
      if (card) continue; // the catalog got that id meanwhile: keep the catalog's card
      card = buildNewCard(row.card_id, row.data, cards[0]);
      created.add(card.id);
      added.push(card);
      byId.set(card.id, card);
    } else if (card) {
      if (!originals.has(card.id)) originals.set(card.id, structuredClone(card));
      Object.assign(card, row.data);
      if (row.data.name) card.slug = cardSlug(row.data.name);
    }
    if (card && row.hidden) hidden.set(card.id, card);
  }

  if (added.length > 0) cards.unshift(...added);
  if (hidden.size > 0) catalog.data.CardCatalog.cards = cards.filter((card) => !hidden.has(card.id));
}

async function loadCatalog(format: CollectionFormat): Promise<CollectionCatalog> {
  const [catalog, cardRows, reworks] = await Promise.all([
    loadCatalogFile(format),
    loadCardOverrides(format).catch((error) => {
      console.warn('Could not load card edits, using the catalog as is:', error);
      return [] as CardOverrideRow[];
    }),
    loadReworkOverrides(format).catch((error) => {
      console.warn('Could not load rework overrides, using the catalog as is:', error);
      return new Map<number, boolean>();
    }),
  ]);
  if (cardRows.length > 0) applyCardOverrides(format, catalog, cardRows);
  if (reworks.size > 0) {
    for (const card of catalog.data.CardCatalog.cards) {
      const isRework = reworks.get(card.id);
      if (isRework !== undefined) applyReworkFlag(card, isRework);
    }
    for (const card of hiddenCards.get(format)?.values() ?? []) {
      const isRework = reworks.get(card.id);
      if (isRework !== undefined) applyReworkFlag(card, isRework);
    }
  }
  return catalog;
}

/** The catalog's own version of a card the admin edited, or null if it wasn't edited. */
export function getOriginalCard(format: CollectionFormat, cardId: number): CollectionCard | null {
  return originalCards.get(format)?.get(cardId) ?? null;
}

export function isCreatedCard(format: CollectionFormat, cardId: number): boolean {
  return createdCards.get(format)?.has(cardId) ?? false;
}

/** Cards the admin hid in this format. */
export function getHiddenCards(format: CollectionFormat): CollectionCard[] {
  return [...(hiddenCards.get(format)?.values() ?? [])];
}

async function loadedCatalog(format: CollectionFormat): Promise<CollectionCatalog> {
  return loadCollectionCards(format);
}

/** Saves the admin's changes to a card and applies them to the loaded catalog. */
export async function saveCardEdit(format: CollectionFormat, card: CollectionCard, fields: CardEditableFields): Promise<void> {
  const isNew = isCreatedCard(format, card.id);
  const { error } = await supabase
    .from('card_overrides')
    .upsert({ format, card_id: card.id, data: fields as unknown as Json, is_new: isNew, hidden: hiddenCards.get(format)?.has(card.id) ?? false, updated_at: new Date().toISOString() }, { onConflict: 'format,card_id' });
  if (error) throw error;
  const originals = formatMap(originalCards, format, () => new Map());
  if (!isNew && !originals.has(card.id)) originals.set(card.id, structuredClone(card));
  Object.assign(card, fields);
  card.slug = cardSlug(fields.name);
}

/** Creates a card that the catalog doesn't have. Returns the new card. */
export async function createCard(format: CollectionFormat, fields: CardEditableFields): Promise<CollectionCard> {
  const catalog = await loadedCatalog(format);
  const cards = catalog.data.CardCatalog.cards;
  const hidden = hiddenCards.get(format);
  // New cards get ids far above the catalog's so a later catalog update can't reuse them.
  const maxId = Math.max(900_000_000, ...cards.map((card) => card.id), ...(hidden ? [...hidden.keys()] : []));
  const id = maxId + 1;
  const { error } = await supabase
    .from('card_overrides')
    .insert({ format, card_id: id, data: fields as unknown as Json, is_new: true, hidden: false });
  if (error) throw error;
  const card = buildNewCard(id, fields, cards[0]);
  formatMap(createdCards, format, () => new Set()).add(id);
  cards.unshift(card);
  return card;
}

/** Hides a card from the catalog for everyone, or shows it again. */
export async function setCardHidden(format: CollectionFormat, card: CollectionCard, hide: boolean): Promise<void> {
  const isNew = isCreatedCard(format, card.id);
  const { data: existing } = await supabase
    .from('card_overrides')
    .select('data')
    .eq('format', format)
    .eq('card_id', card.id)
    .maybeSingle();
  const { error } = await supabase
    .from('card_overrides')
    .upsert({ format, card_id: card.id, data: (existing?.data ?? (isNew ? { ...card } : {})) as Json, is_new: isNew, hidden: hide, updated_at: new Date().toISOString() }, { onConflict: 'format,card_id' });
  if (error) throw error;
  const catalog = await loadedCatalog(format);
  const hidden = formatMap(hiddenCards, format, () => new Map());
  if (hide) {
    hidden.set(card.id, card);
    catalog.data.CardCatalog.cards = catalog.data.CardCatalog.cards.filter((item) => item.id !== card.id);
  } else {
    hidden.delete(card.id);
    if (!catalog.data.CardCatalog.cards.some((item) => item.id === card.id)) catalog.data.CardCatalog.cards.unshift(card);
  }
}

/** Drops the admin's changes to a catalog card and goes back to the catalog's data. */
export async function resetCardEdit(format: CollectionFormat, card: CollectionCard): Promise<void> {
  const original = getOriginalCard(format, card.id);
  const { error } = await supabase
    .from('card_overrides')
    .delete()
    .eq('format', format)
    .eq('card_id', card.id);
  if (error) throw error;
  if (original) {
    const isRework = card.isRework;
    Object.assign(card, structuredClone(original));
    card.isRework = isRework;
    originalCards.get(format)?.delete(card.id);
  }
  const hidden = hiddenCards.get(format);
  if (hidden?.has(card.id)) {
    hidden.delete(card.id);
    const catalog = await loadedCatalog(format);
    catalog.data.CardCatalog.cards.unshift(card);
  }
}

/**
 * Marks one card version as a rework (or not) for everyone, and updates the
 * catalog already loaded in this tab. Only the admin can save it (RLS).
 */
export async function saveReworkFlag(format: CollectionFormat, card: CollectionCard, isRework: boolean): Promise<void> {
  const { error } = await supabase
    .from('card_rework_overrides')
    .upsert({ format, card_id: card.id, is_rework: isRework, updated_at: new Date().toISOString() }, { onConflict: 'format,card_id' });
  if (error) throw error;
  applyReworkFlag(card, isRework);
}

export const loadCollectionCards = (format: CollectionFormat): Promise<CollectionCatalog> => {
  const existing = catalogRequests.get(format);
  if (existing) return existing;

  const request = loadCatalog(format);
  catalogRequests.set(format, request);
  request.catch(() => {
    catalogRequests.delete(format);
  });
  return request;
};

// --- Admin: write the web's edits into the catalog file ---------------------

export interface PendingCardEdits {
  /** Card edits and new cards waiting to be written into the catalog. */
  cards: number;
  reworks: number;
  /** Hidden cards: they stay in Supabase, where the web can show them again. */
  hidden: number;
}

export async function countPendingEdits(format: CollectionFormat): Promise<PendingCardEdits> {
  const [cardsResult, reworksResult] = await Promise.all([
    supabase.from('card_overrides').select('hidden').eq('format', format),
    supabase.from('card_rework_overrides').select('card_id', { count: 'exact', head: true }).eq('format', format),
  ]);
  if (cardsResult.error) throw cardsResult.error;
  if (reworksResult.error) throw reworksResult.error;
  const rows = cardsResult.data ?? [];
  return {
    cards: rows.filter((row) => !row.hidden).length,
    reworks: reworksResult.count ?? 0,
    hidden: rows.filter((row) => row.hidden).length,
  };
}

export interface ConsolidateResult {
  report: CardEditsReport;
  /** Path of the backup made before overwriting the catalog, in the card-catalogs bucket. */
  backup: string | null;
  /** Rows removed from Supabase because they are now in the catalog. */
  cleared: number;
  /** Rows edited again while saving; they stay pending. */
  keptNewer: number;
}

/**
 * Writes the pending edits of a format into its catalog file (cartas_<format>.json)
 * in the card-catalogs bucket, after backing it up, and clears them from Supabase.
 * Hidden cards stay in Supabase. Only the admin can do it (Storage and table RLS).
 */
export async function consolidateCatalog(format: CollectionFormat): Promise<ConsolidateResult> {
  const filename = formatToFile[format];
  const bucket = supabase.storage.from(BUCKET);

  // The catalog file as stored, without this tab's edits applied.
  const fileResponse = await fetch(`${bucket.getPublicUrl(filename).data.publicUrl}?fresh=${Date.now()}`, { cache: 'no-store' });
  if (!fileResponse.ok) throw new Error(`Could not download ${filename}: ${fileResponse.status}`);
  const catalog = (await fileResponse.json()) as CollectionCatalog;

  const [cardsResult, reworksResult] = await Promise.all([
    supabase.from('card_overrides').select('card_id, data, is_new, hidden, updated_at').eq('format', format),
    supabase.from('card_rework_overrides').select('card_id, is_rework, updated_at').eq('format', format),
  ]);
  if (cardsResult.error) throw cardsResult.error;
  if (reworksResult.error) throw reworksResult.error;
  const cardRows = (cardsResult.data ?? []) as unknown as CardEditRow[];
  const reworkRows = (reworksResult.data ?? []) as ReworkEditRow[];

  const { cards, consolidated, report } = applyCardEdits(catalog.data.CardCatalog.cards, cardRows, reworkRows);
  if (consolidated.cards.length === 0 && consolidated.reworks.length === 0) {
    return { report, backup: null, cleared: 0, keptNewer: 0 };
  }
  catalog.data.CardCatalog.cards = cards;
  catalog.data.CardCatalog.total = cards.length;

  const backup = `backups/${filename.replace(/\.json$/, '')}.${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const copied = await bucket.copy(filename, backup);
  if (copied.error) throw copied.error;

  const uploaded = await bucket.upload(filename, new Blob([JSON.stringify(catalog)], { type: 'application/json' }), {
    upsert: true,
    contentType: 'application/json',
    cacheControl: '3600',
  });
  if (uploaded.error) throw uploaded.error;

  // A row edited again while this ran (other updated_at) is left pending.
  let cleared = 0;
  let keptNewer = 0;
  for (const row of consolidated.cards) {
    const { data, error } = await supabase.from('card_overrides').delete()
      .eq('format', format).eq('card_id', row.card_id).eq('updated_at', row.updated_at).select('card_id');
    if (error) throw error;
    if ((data ?? []).length > 0) cleared += 1; else keptNewer += 1;
  }
  for (const row of consolidated.reworks) {
    const { data, error } = await supabase.from('card_rework_overrides').delete()
      .eq('format', format).eq('card_id', row.card_id).eq('updated_at', row.updated_at).select('card_id');
    if (error) throw error;
    if ((data ?? []).length > 0) cleared += 1; else keptNewer += 1;
  }

  // Next load reads the new file (new eTag) and the edits still pending.
  catalogRequests.delete(format);
  catalogVersionsRequest = null;
  originalCards.delete(format);
  hiddenCards.delete(format);
  createdCards.delete(format);

  return { report, backup, cleared, keptNewer };
}
