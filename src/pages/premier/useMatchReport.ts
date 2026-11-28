import { useState } from 'react';
import type { APIMatchDetail } from '../../services/fixtureAPI';
import { tournamentAdminAPI } from '../../services/tournamentAdminService';

const SAVE_ERRORS: Record<string, string> = {
  'not authorized': 'No tienes permiso para reportar resultados.',
  'scores must be between 0 and 2': 'Cada resultado va de 0 a 2.',
  'match is not in the active tournament': 'Esta partida ya no es del torneo activo.',
};

/**
 * "Report result" dialog state for the admin and score reporters. One match at a
 * time; the page renders a single dialog, also when the round timer is open.
 */
export function useMatchReport(onSaved: () => Promise<void>) {
  const [match, setMatch] = useState<APIMatchDetail | null>(null);
  const [score1, setScore1] = useState<number | null>(null);
  const [score2, setScore2] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const open = (next: APIMatchDetail) => {
    setMatch(next);
    setScore1(next.completed ? next.score1 : null);
    setScore2(next.completed ? next.score2 : null);
    setError('');
  };

  const close = () => {
    if (!saving) setMatch(null);
  };

  const save = async () => {
    if (!match) return;
    if (score1 === null || score2 === null) {
      setError('Elige el resultado de los dos jugadores.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await tournamentAdminAPI.updateScore(match.id, score1, score2);
      await onSaved();
      setMatch(null);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : '';
      setError(SAVE_ERRORS[message] ?? (message || 'No se pudo guardar el resultado.'));
    } finally {
      setSaving(false);
    }
  };

  return { match, matchId: match?.id ?? null, score1, score2, setScore1, setScore2, saving, error, open, close, save };
}

export type MatchReport = ReturnType<typeof useMatchReport>;
