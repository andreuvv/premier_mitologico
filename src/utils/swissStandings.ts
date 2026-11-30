/**
 * Swiss standings as in Magic tournaments and torneos.myl.cl:
 * match points (3 win, 1 draw, 0 loss) and the tiebreakers OMW, PGW and OGW.
 *
 *  - MWP: match points / (3 x rounds played), at least 33%.
 *  - PGW: games won / games played, at least 33%.
 *  - OMW / OGW: average MWP / PGW of every opponent faced (each match counts once).
 *  - A bye is a 2-0 win (3 points, 2 of 2 games) and is not an opponent.
 *  - Games played = games won by both players (2-0 = 2, 2-1 = 3, 1-0 = 1, 1-1 = 2).
 *  - Only completed matches count, except byes, which always do.
 */

export interface SwissMatch {
  player1_id: number;
  player2_id: number | null;
  score1: number | null;
  score2: number | null;
  completed: boolean;
}

export interface SwissRecord {
  id: number;
  /** Rounds that count: completed matches plus byes. */
  rounds: number;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  points: number;
  gamesWon: number;
  gamesPlayed: number;
  /** Opponents faced in completed matches, once per match (byes excluded). */
  opponents: number[];
  /** Fractions from 0 to 1. */
  mwp: number;
  pgw: number;
  omw: number;
  ogw: number;
}

export const MIN_PERCENTAGE = 1 / 3;
const EPSILON = 1e-9;

const floorPercentage = (value: number) => Math.max(MIN_PERCENTAGE, value);

function emptyRecord(id: number): SwissRecord {
  return {
    id, rounds: 0, wins: 0, draws: 0, losses: 0, byes: 0, points: 0,
    gamesWon: 0, gamesPlayed: 0, opponents: [], mwp: 0, pgw: 0, omw: 0, ogw: 0,
  };
}

/** Records for the given players (and anyone else appearing in the matches). */
export function swissRecords(playerIds: number[], matches: SwissMatch[]): Map<number, SwissRecord> {
  const records = new Map<number, SwissRecord>();
  const recordOf = (id: number) => {
    let record = records.get(id);
    if (!record) {
      record = emptyRecord(id);
      records.set(id, record);
    }
    return record;
  };
  playerIds.forEach(recordOf);

  matches.forEach((match) => {
    if (match.player2_id === null) {
      const record = recordOf(match.player1_id);
      record.rounds += 1;
      record.byes += 1;
      record.wins += 1;
      record.points += 3;
      record.gamesWon += 2;
      record.gamesPlayed += 2;
      return;
    }
    if (!match.completed || match.score1 === null || match.score2 === null) return;
    const games = match.score1 + match.score2;
    const sides: Array<[number, number, number, number]> = [
      [match.player1_id, match.player2_id, match.score1, match.score2],
      [match.player2_id, match.player1_id, match.score2, match.score1],
    ];
    sides.forEach(([id, opponent, own, other]) => {
      const record = recordOf(id);
      record.rounds += 1;
      record.gamesWon += own;
      record.gamesPlayed += games;
      record.opponents.push(opponent);
      if (own > other) {
        record.wins += 1;
        record.points += 3;
      } else if (own === other) {
        record.draws += 1;
        record.points += 1;
      } else {
        record.losses += 1;
      }
    });
  });

  records.forEach((record) => {
    record.mwp = record.rounds > 0 ? floorPercentage(record.points / (3 * record.rounds)) : 0;
    record.pgw = record.gamesPlayed > 0 ? floorPercentage(record.gamesWon / record.gamesPlayed) : 0;
  });
  records.forEach((record) => {
    if (record.opponents.length === 0) return;
    const opponents = record.opponents.map((id) => records.get(id) ?? emptyRecord(id));
    record.omw = opponents.reduce((sum, opponent) => sum + opponent.mwp, 0) / opponents.length;
    record.ogw = opponents.reduce((sum, opponent) => sum + opponent.pgw, 0) / opponents.length;
  });
  return records;
}

/** Points, then OMW, PGW and OGW (higher first). 0 = tied on everything. */
export function compareSwiss(left: SwissRecord, right: SwissRecord): number {
  const keys: Array<keyof Pick<SwissRecord, 'points' | 'omw' | 'pgw' | 'ogw'>> = ['points', 'omw', 'pgw', 'ogw'];
  for (const key of keys) {
    const diff = right[key] - left[key];
    if (Math.abs(diff) > EPSILON) return diff;
  }
  return 0;
}

/**
 * Players in standings order. Players tied on everything keep the order they
 * came in (pass them shuffled for random ties, or sorted for a fixed order).
 */
export function swissOrder(playerIds: number[], matches: SwissMatch[]): SwissRecord[] {
  const records = swissRecords(playerIds, matches);
  return playerIds
    .map((id) => records.get(id) ?? emptyRecord(id))
    .sort(compareSwiss);
}

/** 0.6667 -> "66.67" (percentage with two decimals). */
export function formatPercentage(value: number | null | undefined): string {
  if (value === null || value === undefined) return '-';
  return (value * 100).toFixed(2);
}
