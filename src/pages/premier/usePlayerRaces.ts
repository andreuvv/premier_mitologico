import { useEffect, useState } from 'react';
import { supabase } from '../../config/supabase';

export interface PlayerRaces {
  format1: string | null;
  format2: string | null;
}

/**
 * Races each player registered for a tournament (the admin's «Razas» tab).
 * `refreshKey` reloads them, e.g. when the live data refreshes.
 */
export function usePlayerRaces(tournamentId: number | null | undefined, refreshKey?: unknown) {
  const [races, setRaces] = useState<Map<number, PlayerRaces>>(new Map());

  useEffect(() => {
    if (!tournamentId) return undefined;
    let cancelled = false;
    supabase
      .from('tournament_player_races')
      .select('player_id, race_format1, race_format2')
      .eq('tournament_id', tournamentId)
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        setRaces(new Map(data.map((row) => [row.player_id as number, {
          format1: (row.race_format1 as string | null) || null,
          format2: (row.race_format2 as string | null) || null,
        }])));
      });
    return () => {
      cancelled = true;
    };
  }, [tournamentId, refreshKey]);

  return races;
}
