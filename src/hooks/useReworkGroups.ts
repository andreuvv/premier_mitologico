import { useMemo } from 'react';
import { CollectionCard } from '../types/collection';
import {
  groupKey,
  isOldVersionCard,
  isReworkVersionCard,
  normalizeName,
  sortReworkVersions,
  sortVersionsByIdDesc,
} from '../utils/cardGrouping';
import { changeKinds, type ChangeKind } from '../utils/textDiff';

export interface ReworkGroup {
  key: string;
  name: string;
  type: string;
  oldVersions: CollectionCard[];
  reworkVersions: CollectionCard[];
  /** What changed between the newest old version and the newest rework. */
  kinds: ChangeKind[];
  /** Editions where the rework was printed. */
  editions: string[];
}

export type ReworkSort = 'az' | 'za' | 'changes';

export interface ReworkFilterParams {
  q: string | null;
  type: string | null;
  edition: string | null;
  change: ChangeKind | null;
  sort: ReworkSort;
}

export const EMPTY_REWORK_FILTERS: ReworkFilterParams = { q: null, type: null, edition: null, change: null, sort: 'az' };

const editionOf = (card: CollectionCard): string | null =>
  card.edition?.name ?? card.product?.productName ?? null;

export function buildReworkGroups(allCards: CollectionCard[]): ReworkGroup[] {
  const byGroup = new Map<string, CollectionCard[]>();

  for (const card of allCards) {
    const key = groupKey(card.name, card.type);
    const list = byGroup.get(key) ?? [];
    list.push(card);
    byGroup.set(key, list);
  }

  const groups: ReworkGroup[] = [];

  for (const [key, cards] of byGroup.entries()) {
    const reworkVersions = sortReworkVersions(cards.filter((c) => isReworkVersionCard(c)));
    if (reworkVersions.length === 0) continue;

    const oldVersions = sortVersionsByIdDesc(cards.filter((c) => isOldVersionCard(c)));
    const sample = reworkVersions[0];
    const editions = Array.from(new Set(reworkVersions.map(editionOf).filter((name): name is string => Boolean(name))));

    groups.push({
      key,
      name: sample.name,
      type: sample.type,
      oldVersions,
      reworkVersions,
      kinds: oldVersions[0] ? changeKinds(oldVersions[0], sample) : [],
      editions,
    });
  }

  return groups.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

function filterReworkGroups(groups: ReworkGroup[], params: ReworkFilterParams): ReworkGroup[] {
  const normalizedSearch = params.q ? normalizeName(params.q.trim()) : '';
  const typeFilter = params.type ? normalizeName(params.type).toUpperCase() : '';

  const filtered = groups.filter((group) => {
    if (typeFilter && normalizeName(group.type).toUpperCase() !== typeFilter) return false;
    if (params.edition && !group.editions.includes(params.edition)) return false;
    if (params.change && !group.kinds.includes(params.change)) return false;
    if (!normalizedSearch) return true;

    const matchesName = normalizeName(group.name).includes(normalizedSearch);
    const matchesCode = group.oldVersions.some((c) =>
      c.collectorCode.toLowerCase().includes(normalizedSearch),
    ) || group.reworkVersions.some((c) =>
      c.collectorCode.toLowerCase().includes(normalizedSearch),
    );

    return matchesName || matchesCode;
  });

  if (params.sort === 'za') return [...filtered].reverse();
  if (params.sort === 'changes') {
    return [...filtered].sort((a, b) => b.kinds.length - a.kinds.length || a.name.localeCompare(b.name, 'es'));
  }
  return filtered;
}

export function useReworkGroups(allCards: CollectionCard[], filters: ReworkFilterParams) {
  const allGroups = useMemo(() => buildReworkGroups(allCards), [allCards]);
  const filteredGroups = useMemo(
    () => filterReworkGroups(allGroups, filters),
    [allGroups, filters],
  );
  const editions = useMemo(
    () => Array.from(new Set(allGroups.flatMap((group) => group.editions))).sort((a, b) => a.localeCompare(b, 'es')),
    [allGroups],
  );

  return { allGroups, filteredGroups, editions };
}
