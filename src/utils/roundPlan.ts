export type PairingMode = 'fixed' | 'progressive';
export type SubformatOrder = 'alternate' | 'blocks';

/** How the active tournament's rounds are laid out, saved before generating them. */
export interface RoundPlan {
  pairingMode: PairingMode;
  /** Regular rounds (the final is extra). */
  roundCount: number;
  hasFinal: boolean;
  /** Alternate the two subformats, or play a block of the first and then the second. */
  order: SubformatOrder;
  /** With `blocks`: rounds played with the first subformat before switching. */
  firstBlockRounds: number;
}

export interface FormatSetup {
  format: 'PB' | 'FX' | 'PBFX';
  subformat1Id: number;
  subformat2Id: number | null;
}

export interface RoundSlot {
  format: 'PB' | 'FX';
  subformat_id: number | null;
}

/** Whether a round (1-based) is played with the first subformat (PB in PB+FX). */
export function usesFirstSubformat(roundNumber: number, order: SubformatOrder = 'alternate', firstBlockRounds = 0): boolean {
  const index = roundNumber - 1;
  return order === 'blocks' ? index < firstBlockRounds : index % 2 === 0;
}

/** Format and subformat of a regular round under the plan. */
export function roundSlot(
  roundNumber: number,
  setup: FormatSetup,
  order: SubformatOrder = 'alternate',
  firstBlockRounds = 0,
): RoundSlot {
  const first = usesFirstSubformat(roundNumber, order, firstBlockRounds);
  if (setup.format === 'PBFX') {
    return first ? { format: 'PB', subformat_id: setup.subformat1Id } : { format: 'FX', subformat_id: setup.subformat2Id };
  }
  return { format: setup.format, subformat_id: first ? setup.subformat1Id : (setup.subformat2Id ?? setup.subformat1Id) };
}

/** Whether the tournament has two different subformats to order. */
export function hasTwoSubformats(setup: FormatSetup): boolean {
  return setup.format === 'PBFX' || (setup.subformat2Id !== null && setup.subformat2Id !== setup.subformat1Id);
}

/** Keeps a plan valid: at least the rounds already saved, and a block that leaves rounds for the second subformat. */
export function normalizePlan(plan: RoundPlan, savedRegularRounds = 0): RoundPlan {
  const roundCount = Math.min(40, Math.max(1, savedRegularRounds, Math.round(plan.roundCount)));
  const order: SubformatOrder = plan.order === 'blocks' && roundCount >= 2 ? 'blocks' : 'alternate';
  const firstBlockRounds = order === 'blocks'
    ? Math.min(roundCount - 1, Math.max(1, Math.round(plan.firstBlockRounds)))
    : Math.max(1, Math.ceil(roundCount / 2));
  return { ...plan, roundCount, order, firstBlockRounds };
}

export function samePlan(a: RoundPlan, b: RoundPlan): boolean {
  return a.pairingMode === b.pairingMode && a.roundCount === b.roundCount && a.hasFinal === b.hasFinal
    && a.order === b.order && (a.order !== 'blocks' || a.firstBlockRounds === b.firstBlockRounds);
}

type SavedRound = { is_extra_round: boolean; format: string; subformat_id?: number | null };

/**
 * Suggested plan for a tournament that has none saved yet: a full round robin
 * (or the rounds already played, if more), and the subformat order the saved
 * rounds follow (a run of the first subformat then the second = blocks).
 */
export function suggestPlan(input: {
  pairingMode: PairingMode;
  playerCount: number;
  rounds: SavedRound[];
  setup: FormatSetup;
}): RoundPlan {
  const { pairingMode, playerCount, rounds, setup } = input;
  const regular = rounds.filter((round) => !round.is_extra_round);
  // A full round robin: n - 1 rounds (n with an odd player count, one sits out each round).
  const fullCycle = playerCount < 2 ? 1 : playerCount % 2 === 0 ? playerCount - 1 : playerCount;
  const roundCount = Math.max(fullCycle, regular.length);
  const isFirst = (round: SavedRound) => (
    setup.format === 'PBFX' ? round.format === 'PB' : round.subformat_id === setup.subformat1Id
  );
  let firstRun = 0;
  while (firstRun < regular.length && isFirst(regular[firstRun])) firstRun += 1;
  const restIsSecond = regular.slice(firstRun).every((round) => !isFirst(round));
  const secondRun = regular.length - firstRun;
  const blocks = hasTwoSubformats(setup) && firstRun >= 1 && restIsSecond && (firstRun >= 2 || secondRun >= 2);
  return normalizePlan({
    pairingMode,
    roundCount,
    hasFinal: rounds.some((round) => round.is_extra_round),
    order: blocks ? 'blocks' : 'alternate',
    firstBlockRounds: blocks ? firstRun : Math.ceil(roundCount / 2),
  }, regular.length);
}
