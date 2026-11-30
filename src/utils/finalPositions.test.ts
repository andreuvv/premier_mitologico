import { describe, expect, it } from 'vitest';
import { orderedStandings, playoffWinnerIds } from './finalPositions';
import type { APIFixtureResponse, APIFixtureRound, APIMatchDetail, APIStanding } from '../services/fixtureAPI';

function standing(id: number, points: number, totalPointsScored: number, wins: number): APIStanding {
  return {
    id,
    name: `Jugador ${id}`,
    matches_played: 3,
    wins,
    ties: 0,
    losses: 3 - wins,
    points,
    total_points_scored: totalPointsScored,
    total_matches: 3,
  };
}

let matchId = 1;
function match(player1: number, player2: number | null, score1: number | null, score2: number | null): APIMatchDetail {
  return {
    id: matchId++,
    round_number: 1,
    format: 'PB',
    player1_id: player1,
    player2_id: player2,
    player1_name: `Jugador ${player1}`,
    player2_name: player2 === null ? 'BYE' : `Jugador ${player2}`,
    score1,
    score2,
    completed: score1 !== null && score2 !== null,
    updated_at: '',
  };
}

function round(number: number, matches: APIMatchDetail[], isExtra = false): APIFixtureRound {
  return { number, format: 'PB', is_extra_round: isExtra, matches };
}

const ids = (rows: APIStanding[]) => rows.map((row) => row.id);

describe('orderedStandings', () => {
  it('orders by points, then OMW, PGW and OGW of the regular rounds', () => {
    // 1 and 3 win (1 by 2-0, 3 by 2-1): same points and OMW, 1 has the better PGW.
    // 2 and 4 lose with the same PGW (33%); 2's opponent has the higher PGW, so OGW puts 2 first.
    const standings = [standing(4, 0, 1, 0), standing(3, 3, 2, 1), standing(2, 0, 0, 0), standing(1, 3, 2, 1)];
    const fixture: APIFixtureResponse = { rounds: [round(1, [match(1, 2, 2, 0), match(3, 4, 2, 1)])] };
    expect(ids(orderedStandings(standings, fixture))).toEqual([1, 3, 2, 4]);
  });

  it('uses the player id only when everything ties', () => {
    const standings = [standing(2, 0, 0, 0), standing(1, 0, 0, 0)];
    expect(ids(orderedStandings(standings, { rounds: [] }))).toEqual([1, 2]);
  });

  it('keeps the table sorted when the final round exists but has not been played', () => {
    // Regression: the public page used to return the rows unsorted in this case.
    const standings = [standing(3, 0, 1, 0), standing(1, 9, 12, 3), standing(2, 6, 8, 2)];
    const fixture: APIFixtureResponse = {
      rounds: [round(1, [match(1, 2, 2, 0), match(3, null, null, null)]), round(2, [match(1, 2, null, null)], true)],
    };
    // 1 won 2-0; 3 had a bye (also a 2-0 win, but its OMW is 0: no opponents); 2 lost.
    expect(ids(orderedStandings(standings, fixture))).toEqual([1, 3, 2]);
  });

  it('puts the winner of the final first, whatever the Swiss standings say', () => {
    // Seeds from round 1: 1 and 2 won (2-0), 3 and 4 lost. 2 wins the final against 1.
    const standings = [standing(1, 3, 2, 1), standing(2, 3, 2, 1), standing(3, 0, 0, 0), standing(4, 0, 0, 0)];
    const fixture: APIFixtureResponse = {
      rounds: [round(1, [match(1, 3, 2, 0), match(2, 4, 2, 0)]), round(2, [match(1, 2, 0, 2)], true)],
    };
    expect(ids(orderedStandings(standings, fixture))).toEqual([2, 1, 3, 4]);
  });

  it('also resolves a 3rd-place match played in the final round', () => {
    // Round 1: 1 beat 3 (2-0), 2 beat 4 (2-1). Both losers have PGW 33%;
    // OGW ranks 3 (its opponent has PGW 100) above 4 (66.67): seeds 1, 2, 3, 4.
    const standings = [standing(1, 3, 2, 1), standing(2, 3, 2, 1), standing(3, 0, 0, 0), standing(4, 0, 1, 0)];
    const fixture: APIFixtureResponse = {
      rounds: [
        round(1, [match(1, 3, 2, 0), match(2, 4, 2, 1)]),
        round(2, [match(1, 2, 2, 0), match(3, 4, 0, 2)], true),
      ],
    };
    // 4 won the 3rd-place match, so it takes 3rd.
    expect(ids(orderedStandings(standings, fixture))).toEqual([1, 2, 4, 3]);
  });
});

describe('playoffWinnerIds', () => {
  it('returns the winners of completed final-round matches only', () => {
    const fixture: APIFixtureResponse = {
      rounds: [
        round(1, [match(5, 6, 2, 0)]),
        round(2, [match(1, 2, 0, 2), match(3, 4, 2, 0), match(7, 8, null, null)], true),
      ],
    };
    expect([...playoffWinnerIds(fixture)].sort()).toEqual([2, 3]);
  });
});
