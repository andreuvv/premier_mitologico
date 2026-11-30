import { roundSlot, type SubformatOrder } from './roundPlan';
import type { RoundRobinMatch, RoundRobinRound } from './roundRobin';
import { swissOrder, swissRecords, type SwissRecord } from './swissStandings';

export interface SwissHistoryMatch {
  player1_id: number;
  player2_id: number | null;
  score1: number | null;
  score2: number | null;
  completed: boolean;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

export function standingPoints(playerId: number, matches: SwissHistoryMatch[]): number {
  return swissRecords([playerId], matches).get(playerId)?.points ?? 0;
}

const pairKey = (left: number, right: number) => (left < right ? `${left}-${right}` : `${right}-${left}`);

function playedPairs(matches: SwissHistoryMatch[]): Set<string> {
  const pairs = new Set<string>();
  matches.forEach((match) => {
    if (match.player2_id !== null) pairs.add(pairKey(match.player1_id, match.player2_id));
  });
  return pairs;
}

/** Whether two players already met in these matches (pending ones too). */
export function isRematch(left: number, right: number, matches: SwissHistoryMatch[]): boolean {
  return playedPairs(matches).has(pairKey(left, right));
}

export function previousRoundsReady(matches: SwissHistoryMatch[]): boolean {
  return matches.every((match) => match.player2_id === null || match.completed);
}

/**
 * Final round: 1st vs 2nd (the final) and 3rd vs 4th (third place), by the
 * Swiss standings. The winner of each match takes the higher of the two places.
 */
export function finalsPairs(playerIds: number[], history: SwissHistoryMatch[]): Array<[number, number]> {
  const ranked = swissOrder([...playerIds].sort((left, right) => left - right), history);
  const pairs: Array<[number, number]> = [];
  for (let index = 0; index + 1 < ranked.length && pairs.length < 2; index += 2) {
    pairs.push([ranked[index].id, ranked[index + 1].id]);
  }
  return pairs;
}

// Enough for any realistic table; past it the greedy pairing is used as is.
const SEARCH_LIMIT = 50_000;

/**
 * Top-down pairing like torneos.myl.cl: the highest player without an opponent
 * meets the next one in the standings he hasn't played. When that leaves
 * someone further down without a valid opponent, it backtracks and tries the
 * next candidate, so a rematch only happens when there is no other way.
 */
function pairWithoutRematches(order: number[], played: Set<string>): Array<[number, number]> | null {
  let steps = 0;
  const search = (waiting: number[]): Array<[number, number]> | null => {
    if (waiting.length === 0) return [];
    steps += 1;
    if (steps > SEARCH_LIMIT) return null;
    const [home, ...rest] = waiting;
    for (let index = 0; index < rest.length; index += 1) {
      const away = rest[index];
      if (played.has(pairKey(home, away))) continue;
      const others = search([...rest.slice(0, index), ...rest.slice(index + 1)]);
      if (others) return [[home, away], ...others];
      if (steps > SEARCH_LIMIT) return null;
    }
    return null;
  };
  return search(order);
}

/** torneos.myl.cl's own rule: next player not yet faced, or simply the next one. */
function pairGreedy(order: number[], played: Set<string>): Array<[number, number]> {
  const waiting = [...order];
  const pairs: Array<[number, number]> = [];
  while (waiting.length > 1) {
    const home = waiting.shift() as number;
    const index = waiting.findIndex((away) => !played.has(pairKey(home, away)));
    pairs.push([home, waiting.splice(index >= 0 ? index : 0, 1)[0]]);
  }
  return pairs;
}

/**
 * Who may sit out with an odd number of players, best choice first. Only the
 * bottom half of the standings is considered, so a leader never gets a free
 * win: its lowest-ranked players who haven't had a bye, or (only when all of
 * them have had one) the bottom half again, from the bottom up.
 */
function byeCandidates(ranked: SwissRecord[]): number[] {
  const bottomHalf = ranked.slice(Math.floor(ranked.length / 2)).reverse();
  const fresh = bottomHalf.filter((record) => record.byes === 0);
  return (fresh.length > 0 ? fresh : bottomHalf).map((record) => record.id);
}

export interface SwissPairing {
  pairs: Array<[number, number]>;
  bye: number | null;
  /** Pairs that repeat an earlier match (only when unavoidable). */
  rematches: number;
}

/** Pairs a round from the standings; see generateSwissRound. */
export function pairSwissRound(playerIds: number[], history: SwissHistoryMatch[]): SwissPairing {
  // Shuffled first, so players tied on every tiebreaker are ordered at random.
  const ranked = swissOrder(shuffle(playerIds), history);
  const order = ranked.map((record) => record.id);
  const played = playedPairs(history);
  const count = (pairs: Array<[number, number]>) => pairs.filter(([home, away]) => played.has(pairKey(home, away))).length;

  if (order.length % 2 === 0) {
    const pairs = pairWithoutRematches(order, played) ?? pairGreedy(order, played);
    return { pairs, bye: null, rematches: count(pairs) };
  }

  const candidates = byeCandidates(ranked);
  // Best candidate that still allows a round without rematches; if none does,
  // the lowest one sits out and a rematch is accepted (the bye never moves up
  // into the top half to avoid one).
  for (const bye of candidates) {
    const pairs = pairWithoutRematches(order.filter((id) => id !== bye), played);
    if (pairs) return { pairs, bye, rematches: 0 };
  }
  const bye = candidates[0];
  const pairs = pairGreedy(order.filter((id) => id !== bye), played);
  return { pairs, bye, rematches: count(pairs) };
}

/**
 * One Swiss round, as torneos.myl.cl and Magic tournaments pair it:
 *  - standings by points, then OMW, PGW and OGW (ties at random);
 *  - with an odd number of players, a bye (a 2-0 win) for the lowest-ranked
 *    player who hasn't had one, always from the bottom half (if all of it had
 *    one, it repeats there instead of going to a leader);
 *  - from the top, each player against the closest one below he hasn't played;
 *    a rematch only when no other pairing exists;
 *  - tables in standings order (table 1 = the leaders), the bye last.
 * The first round has no results yet, so it comes out at random.
 */
export function generateSwissRound(options: {
  playerIds: number[];
  history: SwissHistoryMatch[];
  roundNumber: number;
  format: 'PB' | 'FX' | 'PBFX';
  subformat1Id: number;
  subformat2Id: number | null;
  /** How the two subformats are spread over the rounds (default: alternating). */
  order?: SubformatOrder;
  firstBlockRounds?: number;
}): RoundRobinRound | null {
  const { playerIds, history, roundNumber, format, subformat1Id, subformat2Id, order, firstBlockRounds } = options;
  if (playerIds.length < 2 || roundNumber < 1) return null;

  const slot = roundSlot(roundNumber, { format, subformat1Id, subformat2Id }, order, firstBlockRounds);
  const { pairs, bye } = pairSwissRound(playerIds, history);
  const matches: RoundRobinMatch[] = pairs.map(([home, away]) => ({ player1_id: home, player2_id: away }));
  if (bye !== null) matches.push({ player1_id: bye, player2_id: null });

  return {
    round_number: roundNumber,
    format: slot.format,
    subformat_id: slot.subformat_id,
    is_extra_round: false,
    matches,
  };
}
