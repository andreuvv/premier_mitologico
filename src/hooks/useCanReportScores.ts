import { useQuery } from '@tanstack/react-query';
import { supabase } from '../config/supabase';
import { useAuth } from './useAuth';

/**
 * Whether the signed-in user may report match results: the admin and the
 * accounts in score_reporters. The database enforces the same rule.
 */
export function useCanReportScores(): boolean {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const query = useQuery({
    queryKey: ['auth', 'can-report-scores', userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('can_report_scores');
      if (error) return false;
      return data === true;
    },
    enabled: userId !== null,
    staleTime: 5 * 60_000,
  });
  return userId !== null && query.data === true;
}
