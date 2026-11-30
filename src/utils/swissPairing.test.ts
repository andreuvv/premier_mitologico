import { describe, expect, it } from 'vitest';
import {
  finalsPairs,
  generateSwissRound,
  isRematch,
  pairSwissRound,
  previousRoundsReady,
  standingPoints,
  type SwissHistoryMatch,
} from './swissPairing';

const played = (p1: number, p2: number | null, s1: number | null, s2: number | null, completed = true): SwissHistoryMatch => ({
  player1_id: p1,
  player2_id: p2,
  score1: s1,
  score2: s2,
  completed,
});

const base = { format: 'FX' as const, subformat1Id: 1, subformat2Id: null };

describe('standingPoints', () => {
  it('gives 3 for a win or a bye, 1 for a tie and 0 for pending matches', () => {
    const history = [
      played(1, 2, 2, 0), // 1 wins
      played(1, 3, 1, 1), // tie
      played(1, null, null, null), // bye
      played(1, 4, null, null, false), // pending
    ];
    expect(standingPoints(1, history)).toBe(7);
    expect(standingPoints(2, history)).toBe(0);
    expect(standingPoints(3, history)).toBe(1);
  });
});

describe('previousRoundsReady', () => {
  it('requires every real match to be completed (byes do not count)', () => {
    expect(previousRoundsReady([played(1, 2, 2, 0), played(3, null, null, null, false)])).toBe(true);
    expect(previousRoundsReady([played(1, 2, null, null, false)])).toBe(false);
  });
});

describe('generateSwissRound', () => {
  it('pairs every player exactly once in the first round', () => {
    const round = generateSwissRound({ ...base, playerIds: [1, 2, 3, 4], history: [], roundNumber: 1 });
    const seen = round!.matches.flatMap((m) => [m.player1_id, m.player2_id]);
    expect(round!.matches).toHaveLength(2);
    expect(new Set(seen)).toEqual(new Set([1, 2, 3, 4]));
  });

  it('pairs winners with winners and avoids rematches', () => {
    const history = [played(1, 2, 2, 0), played(3, 4, 2, 1)];
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const round = generateSwissRound({ ...base, playerIds: [1, 2, 3, 4], history, roundNumber: 2 });
      const pairs = round!.matches.map((m) => [m.player1_id, m.player2_id].sort().join('-')).sort();
      expect(pairs).toEqual(['1-3', '2-4']);
    }
  });

  it('gives the bye to the lowest-ranked player who has not had one yet', () => {
    // Ranking: 3 and 5 (3 pts), 1 and 2 (1 pt), 4 (0 pts). 5 already had a bye,
    // so the bye goes to 4, the lowest-ranked player without one.
    const history = [played(1, 2, 1, 1), played(3, 4, 2, 0), played(5, null, null, null)];
    const round = generateSwissRound({ ...base, playerIds: [1, 2, 3, 4, 5], history, roundNumber: 2 });
    const bye = round!.matches.find((m) => m.player2_id === null);
    expect(bye?.player1_id).toBe(4);
    expect(round!.matches).toHaveLength(3);
  });

  it('puts the leaders on table 1 and pairs each player with the closest one below', () => {
    // After round 1: 1, 3 won 2-0, 5 won 2-1; 6 lost 1-2; 2, 4 lost 0-2.
    const history = [played(1, 2, 2, 0), played(3, 4, 2, 0), played(5, 6, 2, 1)];
    const round = generateSwissRound({ ...base, playerIds: [1, 2, 3, 4, 5, 6], history, roundNumber: 2 });
    const tables = round!.matches.map((m) => [m.player1_id, m.player2_id].sort().join('-'));
    // 1 and 3 (2-0) lead, 5 (2-1) is third. Among the losers, 2 and 4 rank above 6:
    // same PGW (33% floor) but their opponents' PGW (OGW) is higher.
    expect(tables[0]).toBe('1-3');
    expect(tables[1]).toMatch(/^(2-5|4-5)$/);
    expect(tables[2]).toMatch(/-6$/);
  });

  it('backtracks instead of repeating a match at the bottom (torneos.myl.cl round 4 case)', () => {
    // Standings 1 (9 pts), 2 (6), 3 (3), 4 (0); 3 and 4 already met.
    // Top-down without backtracking gives 1-2 and then the rematch 3-4 (what the site did);
    // backtracking finds 1-3 and 2-4.
    const history = [
      played(1, 10, 2, 0), played(1, 11, 2, 0), played(1, 12, 2, 0),
      played(2, 10, 2, 0), played(2, 11, 2, 0),
      played(3, 4, 2, 0),
    ];
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const { pairs, rematches } = pairSwissRound([1, 2, 3, 4], history);
      expect(rematches).toBe(0);
      expect(pairs.map(([a, b]) => `${a}-${b}`)).toEqual(['1-3', '2-4']);
    }
  });

  it('repeats a match only when every pairing would', () => {
    // Four players after a full round robin: every pair has met.
    const history = [
      played(1, 2, 2, 0), played(3, 4, 2, 0),
      played(1, 3, 2, 0), played(2, 4, 2, 0),
      played(1, 4, 2, 0), played(2, 3, 2, 0),
    ];
    const { pairs, rematches } = pairSwissRound([1, 2, 3, 4], history);
    expect(pairs).toHaveLength(2);
    expect(rematches).toBe(2);
    pairs.forEach(([home, away]) => expect(isRematch(home, away, history)).toBe(true));
  });

  it('gives a second bye only when everyone has had one', () => {
    const history = [played(1, 2, 2, 0), played(3, null, null, null), played(1, 3, 2, 0), played(2, null, null, null), played(2, 3, 2, 0), played(1, null, null, null)];
    const { bye } = pairSwissRound([1, 2, 3], history);
    // Everybody had a bye and any pair would be a rematch: the lowest-ranked (3) sits out again.
    expect(bye).toBe(3);
  });

  it('moves the bye up when the lowest player could only get a rematch', () => {
    // 5 already had a bye, so it goes to 4 (lowest without one) and 1-5, 2-3 are new pairs.
    const history = [played(1, 2, 2, 0), played(3, 4, 2, 0), played(1, 3, 2, 0), played(2, 4, 2, 0), played(5, null, null, null)];
    const { bye, rematches } = pairSwissRound([1, 2, 3, 4, 5], history);
    expect(rematches).toBe(0);
    expect(bye).toBe(4);
  });

  it('never gives the bye to the top half, even if the leaders have not had one', () => {
    // 1 (9 pts) and 2 (6 pts) never had a bye; 3, 4 and 5 (3 pts) all did.
    const history = [
      played(3, null, null, null), played(4, null, null, null), played(5, null, null, null),
      played(1, 3, 2, 0), played(2, 4, 2, 0), played(1, 4, 2, 0), played(2, 5, 2, 0), played(1, 5, 2, 0),
    ];
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const { bye } = pairSwissRound([1, 2, 3, 4, 5], history);
      expect([3, 4, 5]).toContain(bye);
    }
  });

  it('accepts a rematch rather than moving the bye up', () => {
    // 3 players: 1 leads; 2 and 3 already played and 3 already had a bye.
    // Bottom half = 2 and 3: the bye goes to 2 (no bye yet), so 1 plays 3 again.
    const history = [played(1, 3, 2, 0), played(2, 3, 2, 0), played(3, null, null, null), played(1, 2, 2, 1), played(1, null, null, null)];
    const { bye } = pairSwissRound([1, 2, 3], history);
    expect(bye).not.toBe(1);
  });

  it('returns null with fewer than two players', () => {
    expect(generateSwissRound({ ...base, playerIds: [1], history: [], roundNumber: 1 })).toBeNull();
  });
});

describe('finalsPairs', () => {
  it('pairs 1st vs 2nd (final) and 3rd vs 4th (third place) by the Swiss standings', () => {
    const history = [
      played(1, 2, 2, 0),
      played(3, 4, 2, 0),
      played(1, 3, 2, 0),
      played(2, 4, 2, 0),
      played(5, 6, 1, 1),
    ];
    // points: 1→6, 2→3, 3→3 (tied on every tiebreaker: lower id first), 5→1, 6→1, 4→0
    expect(finalsPairs([1, 2, 3, 4, 5, 6], history)).toEqual([
      [1, 2],
      [3, 5],
    ]);
  });
});
