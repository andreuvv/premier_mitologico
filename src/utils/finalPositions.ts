import type { APIFixtureResponse, APIStanding } from '../services/fixtureAPI';
import { compareSwiss, swissRecords, type SwissMatch, type SwissRecord } from './swissStandings';

/** Matches of the regular (Swiss) rounds: the final round doesn't count for the standings. */
export function swissMatchesOf(fixture: APIFixtureResponse): SwissMatch[] {
  return fixture.rounds
    .filter((round) => !round.is_extra_round)
    .flatMap((round) => round.matches.map((match) => ({
      player1_id: match.player1_id,
      player2_id: match.player2_id,
      score1: match.score1,
      score2: match.score2,
      completed: match.completed,
    })));
}

/** MWP, OMW, PGW and OGW of every player, from the regular rounds. */
export function swissStatsOf(playerIds: number[], fixture: APIFixtureResponse): Map<number, SwissRecord> {
  return swissRecords(playerIds, swissMatchesOf(fixture));
}

/**
 * Final table: Swiss standings of the regular rounds (points, then OMW, PGW
 * and OGW, as in Magic tournaments and torneos.myl.cl; player id when tied on
 * everything), then the final round decides the places of the players in it.
 */
export function orderedStandings(standings: APIStanding[], fixture: APIFixtureResponse): APIStanding[] {
  const stats = swissStatsOf(standings.map((standing) => standing.id), fixture);
  const sorted = [...standings].sort((a, b) => {
    const left = stats.get(a.id);
    const right = stats.get(b.id);
    return (left && right ? compareSwiss(left, right) : 0) || a.id - b.id;
  });
  return applyPlayoffOrder(sorted, fixture);
}

/**
 * In each final-round match (1st vs 2nd, 3rd vs 4th) the winner takes the
 * higher of the two places the players were seeded in.
 */
function applyPlayoffOrder(seeded: APIStanding[], fixture: APIFixtureResponse): APIStanding[] {
  const extraMatches = fixture.rounds
    .filter((round) => round.is_extra_round)
    .flatMap((round) => round.matches)
    .filter((match) => match.completed && match.score1 !== null && match.score2 !== null && match.player2_id !== null);

  if (extraMatches.length === 0) return seeded;

  const seed = new Map(seeded.map((standing, index) => [standing.id, index + 1]));
  const overrides = new Map<number, number>();
  extraMatches.forEach((match) => {
    if (match.player2_id === null || match.score1 === null || match.score2 === null || match.score1 === match.score2) return;
    const firstSeed = seed.get(match.player1_id) ?? 999;
    const secondSeed = seed.get(match.player2_id) ?? 999;
    const higher = Math.min(firstSeed, secondSeed);
    const lower = Math.max(firstSeed, secondSeed);
    if (match.score1 > match.score2) {
      overrides.set(match.player1_id, higher);
      overrides.set(match.player2_id, lower);
    } else {
      overrides.set(match.player2_id, higher);
      overrides.set(match.player1_id, lower);
    }
  });

  if (overrides.size === 0) return seeded;

  const rest = seeded.filter((standing) => !overrides.has(standing.id));
  const result: Array<APIStanding | undefined> = new Array(seeded.length);
  overrides.forEach((position, playerId) => {
    const standing = seeded.find((row) => row.id === playerId);
    if (standing && position <= result.length) result[position - 1] = standing;
  });
  let restIndex = 0;
  for (let index = 0; index < result.length; index += 1) {
    if (!result[index]) result[index] = rest[restIndex++];
  }
  return result.filter((standing): standing is APIStanding => Boolean(standing));
}

/** Players who won a match of the final (extra) round, e.g. to highlight them in the table. */
export function playoffWinnerIds(fixture: APIFixtureResponse): Set<number> {
  const winners = new Set<number>();
  fixture.rounds
    .filter((round) => round.is_extra_round)
    .flatMap((round) => round.matches)
    .forEach((match) => {
      if (!match.completed || match.player2_id === null || match.score1 === null || match.score2 === null) return;
      if (match.score1 > match.score2) winners.add(match.player1_id);
      else if (match.score2 > match.score1) winners.add(match.player2_id);
    });
  return winners;
}
