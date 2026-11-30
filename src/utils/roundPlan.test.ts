import { describe, expect, it } from 'vitest';
import { normalizePlan, roundSlot, samePlan, suggestPlan, usesFirstSubformat, type RoundPlan } from './roundPlan';

const fx = { format: 'FX' as const, subformat1Id: 2, subformat2Id: 3 };
const pbfx = { format: 'PBFX' as const, subformat1Id: 2, subformat2Id: 4 };
const plan = (patch: Partial<RoundPlan> = {}): RoundPlan => ({
  pairingMode: 'progressive', roundCount: 8, hasFinal: false, order: 'alternate', firstBlockRounds: 4, ...patch,
});

describe('roundSlot', () => {
  it('alternates by default', () => {
    expect([1, 2, 3, 4].map((n) => roundSlot(n, fx).subformat_id)).toEqual([2, 3, 2, 3]);
  });

  it('plays a block of the first subformat, then the second', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => roundSlot(n, fx, 'blocks', 4).subformat_id)).toEqual([2, 2, 2, 2, 3, 3, 3, 3]);
    expect(roundSlot(9, fx, 'blocks', 4).subformat_id).toBe(3);
  });

  it('ties PB to the first subformat and FX to the second in PB+FX', () => {
    expect(roundSlot(1, pbfx, 'blocks', 2)).toEqual({ format: 'PB', subformat_id: 2 });
    expect(roundSlot(3, pbfx, 'blocks', 2)).toEqual({ format: 'FX', subformat_id: 4 });
    expect(roundSlot(2, pbfx)).toEqual({ format: 'FX', subformat_id: 4 });
  });

  it('uses the only subformat when there is one', () => {
    expect(roundSlot(2, { format: 'PB', subformat1Id: 1, subformat2Id: null })).toEqual({ format: 'PB', subformat_id: 1 });
  });

  it('knows which block a round is in', () => {
    expect(usesFirstSubformat(3, 'blocks', 3)).toBe(true);
    expect(usesFirstSubformat(4, 'blocks', 3)).toBe(false);
  });
});

describe('normalizePlan', () => {
  it('never plans fewer rounds than saved', () => {
    expect(normalizePlan(plan({ roundCount: 3 }), 6).roundCount).toBe(6);
  });

  it('leaves at least one round for the second subformat', () => {
    expect(normalizePlan(plan({ order: 'blocks', roundCount: 5, firstBlockRounds: 9 })).firstBlockRounds).toBe(4);
    expect(normalizePlan(plan({ order: 'blocks', roundCount: 1 })).order).toBe('alternate');
  });
});

describe('samePlan', () => {
  it('ignores the block size when alternating', () => {
    expect(samePlan(plan({ firstBlockRounds: 2 }), plan({ firstBlockRounds: 5 }))).toBe(true);
    expect(samePlan(plan({ order: 'blocks', firstBlockRounds: 2 }), plan({ order: 'blocks', firstBlockRounds: 5 }))).toBe(false);
  });
});

describe('suggestPlan', () => {
  const r = (subformat_id: number) => ({ is_extra_round: false, format: 'FX', subformat_id });

  it('defaults to a full round robin, alternating', () => {
    expect(suggestPlan({ pairingMode: 'fixed', playerCount: 10, rounds: [], setup: fx })).toMatchObject({ roundCount: 9, order: 'alternate', hasFinal: false });
  });

  it('recognises blocks in the rounds already played', () => {
    const rounds = [r(2), r(2), r(2), r(2), r(3), r(3)];
    expect(suggestPlan({ pairingMode: 'progressive', playerCount: 4, rounds, setup: fx })).toMatchObject({ roundCount: 6, order: 'blocks', firstBlockRounds: 4 });
  });

  it('keeps alternating rounds as alternate', () => {
    const rounds = [r(2), r(3), r(2), r(3)];
    expect(suggestPlan({ pairingMode: 'progressive', playerCount: 6, rounds, setup: fx }).order).toBe('alternate');
  });
});
