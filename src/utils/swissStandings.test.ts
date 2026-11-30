import { describe, expect, it } from 'vitest';
import { compareSwiss, formatPercentage, swissOrder, swissRecords, type SwissMatch } from './swissStandings';

const m = (p1: number, p2: number | null, s1: number | null = null, s2: number | null = null, completed = true): SwissMatch => ({
  player1_id: p1, player2_id: p2, score1: s1, score2: s2, completed,
});
const pct = (value: number) => Math.round(value * 10000) / 100;

describe('swissRecords', () => {
  // Values checked against torneos.myl.cl (tournament 60996): 2-0, 2-1, 1-0 and 1-1 results.
  const round1 = [m(1, 2, 2, 0), m(3, 4, 2, 1), m(5, 6, 1, 0), m(7, 8, 1, 1)];
  const records = swissRecords([1, 2, 3, 4, 5, 6, 7, 8], round1);

  it('computes PGW as games won / games played, at least 33%', () => {
    expect(pct(records.get(1)!.pgw)).toBe(100);
    expect(pct(records.get(3)!.pgw)).toBe(66.67);
    expect(pct(records.get(5)!.pgw)).toBe(100); // 1-0: 1 game played, 1 won
    expect(pct(records.get(6)!.pgw)).toBe(33.33); // 0 of 1, floored
    expect(pct(records.get(7)!.pgw)).toBe(50); // 1-1 draw
    expect(pct(records.get(2)!.pgw)).toBe(33.33); // 0-2, floored at 33%
  });

  it('matches the OMW and OGW it shows', () => {
    expect(pct(records.get(1)!.omw)).toBe(33.33); // the opponent lost: 0% -> 33%
    expect(pct(records.get(2)!.omw)).toBe(100);
    expect(pct(records.get(7)!.omw)).toBe(33.33); // drew: 1/3
    expect(pct(records.get(7)!.ogw)).toBe(50);
    expect(pct(records.get(2)!.ogw)).toBe(100);
    expect(pct(records.get(4)!.ogw)).toBe(66.67);
  });

  it('gives 3 points for a win, 1 for a draw and 0 for a loss', () => {
    expect([1, 2, 7, 8].map((id) => records.get(id)!.points)).toEqual([3, 0, 1, 1]);
  });

  it('counts a bye as a 2-0 win that is not an opponent', () => {
    const withBye = swissRecords([1, 2, 3], [m(1, 2, 2, 0), m(3, null), m(1, 3, 0, 2), m(2, null)]);
    const three = withBye.get(3)!;
    expect(three).toMatchObject({ points: 6, wins: 2, byes: 1, gamesWon: 4, gamesPlayed: 4, opponents: [1] });
    expect(pct(three.mwp)).toBe(100);
    // Its OMW only looks at player 1 (1 win, 1 loss).
    expect(pct(three.omw)).toBe(50);
  });

  it('ignores pending matches but always counts byes', () => {
    const pending = swissRecords([1, 2], [m(1, 2, null, null, false), m(1, null, null, null, false)]);
    expect(pending.get(1)!.points).toBe(3);
    expect(pending.get(2)!.rounds).toBe(0);
  });
});

describe('swissOrder', () => {
  it('sorts by points, then OMW, then PGW, then OGW', () => {
    // 1 and 3 win: 1 won 2-0 (PGW 100), 3 won 2-1 (PGW 66.67).
    // 2 and 4 lose with PGW 33.33 each (0-2 and 1-2, floored); OGW breaks it:
    // 2's opponent has PGW 100, 4's has 66.67.
    const order = swissOrder([3, 1, 4, 2], [m(1, 2, 2, 0), m(3, 4, 2, 1)]).map((record) => record.id);
    expect(order).toEqual([1, 3, 2, 4]);
  });

  it('keeps the incoming order when everything ties', () => {
    const records = swissRecords([1, 2], []);
    expect(compareSwiss(records.get(1)!, records.get(2)!)).toBe(0);
    expect(swissOrder([2, 1], []).map((record) => record.id)).toEqual([2, 1]);
  });
});

describe('formatPercentage', () => {
  it('prints two decimals', () => {
    expect(formatPercentage(2 / 3)).toBe('66.67');
    expect(formatPercentage(null)).toBe('-');
  });
});
