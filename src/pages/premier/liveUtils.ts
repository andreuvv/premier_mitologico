import type { APIFixtureRound, APIStanding } from '../../services/fixtureAPI';
import type { SwissRecord } from '../../utils/swissStandings';
import { getSubformatDisplayName, isLibreRound } from './premierUtils';

/** Blue for Racial Libre rounds, orange for the other subformat. */
export const roundTone = (round: Pick<APIFixtureRound, 'subformat' | 'format'>): 'libre' | 'other' =>
  isLibreRound(round.subformat) ? 'libre' : 'other';

export const roundLabel = (round: Pick<APIFixtureRound, 'subformat' | 'format'>): string =>
  getSubformatDisplayName(round.subformat) || (round.format === 'PB' ? 'Primer Bloque' : 'Furia Extendido');

/**
 * One sentence explaining the first tie on points that the tiebreakers decided,
 * e.g. "Folz pasa a Piter por OMW: sus rivales ganaron más."
 */
export function tiebreakNote(standings: APIStanding[], stats: Map<number, SwissRecord>, playoffWinners: Set<number>): string | null {
  for (let i = 0; i < standings.length - 1; i += 1) {
    const a = standings[i];
    const b = standings[i + 1];
    if (a.points !== b.points || playoffWinners.has(a.id) || playoffWinners.has(b.id)) continue;
    const sa = stats.get(a.id);
    const sb = stats.get(b.id);
    if (!sa || !sb) continue;
    const omw = Math.round(sa.omw * 1000) - Math.round(sb.omw * 1000);
    if (omw > 0) return `${a.name} pasa a ${b.name} por OMW: sus rivales ganaron más.`;
    if (omw < 0) continue;
    const pgw = Math.round(sa.pgw * 1000) - Math.round(sb.pgw * 1000);
    if (pgw > 0) return `${a.name} pasa a ${b.name} por PGW: ganó más partidas.`;
    if (pgw < 0) continue;
    const ogw = Math.round(sa.ogw * 1000) - Math.round(sb.ogw * 1000);
    if (ogw > 0) return `${a.name} pasa a ${b.name} por OGW: sus rivales ganaron más partidas.`;
  }
  return null;
}
