-- Accounts that may report match results of the active tournament, besides the admin.
CREATE TABLE public.score_reporters (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.score_reporters ENABLE ROW LEVEL SECURITY;

-- Each user can see whether they are a reporter; the admin sees and manages the list.
CREATE POLICY score_reporters_select ON public.score_reporters FOR SELECT
  USING (profile_id = (select auth.uid()) OR (select public.is_tournament_admin()));
CREATE POLICY score_reporters_admin_insert ON public.score_reporters FOR INSERT
  WITH CHECK ((select public.is_tournament_admin()));
CREATE POLICY score_reporters_admin_delete ON public.score_reporters FOR DELETE
  USING ((select public.is_tournament_admin()));

-- True for the admin and for accounts in score_reporters.
CREATE OR REPLACE FUNCTION public.can_report_scores()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.is_tournament_admin()
    OR EXISTS (SELECT 1 FROM public.score_reporters WHERE profile_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.can_report_scores() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_report_scores() TO authenticated;

-- Reporters can save scores too. Scores must be 0..2 games (best of three).
-- SECURITY DEFINER: reporters have no write access to the match tables themselves.
CREATE OR REPLACE FUNCTION public.update_match_score(p_match_id bigint, p_score1 integer, p_score2 integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_tournament_id bigint; v_player1 bigint; v_player2 bigint; v_games integer;
BEGIN
  IF NOT public.can_report_scores() THEN RAISE EXCEPTION 'not authorized'; END IF;
  IF p_score1 IS NULL OR p_score1 NOT BETWEEN 0 AND 2 OR (p_score2 IS NOT NULL AND p_score2 NOT BETWEEN 0 AND 2) THEN
    RAISE EXCEPTION 'scores must be between 0 and 2';
  END IF;
  SELECT tournament_id, player1_id, player2_id INTO v_tournament_id, v_player1, v_player2
  FROM public.active_tournaments_matches WHERE id = p_match_id;
  IF v_tournament_id IS NULL THEN RAISE EXCEPTION 'match not found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tournaments WHERE id = v_tournament_id AND is_active) THEN
    RAISE EXCEPTION 'match is not in the active tournament';
  END IF;
  UPDATE public.active_tournaments_matches SET score1 = p_score1, score2 = p_score2, completed = true WHERE id = p_match_id;
  v_games := COALESCE(p_score1, 0) + COALESCE(p_score2, 0);
  INSERT INTO public.active_tournament_player_match_stats (tournament_id, player_id, match_id, games_played, games_won)
  VALUES (v_tournament_id, v_player1, p_match_id, v_games, COALESCE(p_score1, 0))
  ON CONFLICT (player_id, match_id) DO UPDATE SET games_played = EXCLUDED.games_played, games_won = EXCLUDED.games_won;
  IF v_player2 IS NOT NULL THEN
    INSERT INTO public.active_tournament_player_match_stats (tournament_id, player_id, match_id, games_played, games_won)
    VALUES (v_tournament_id, v_player2, p_match_id, v_games, COALESCE(p_score2, 0))
    ON CONFLICT (player_id, match_id) DO UPDATE SET games_played = EXCLUDED.games_played, games_won = EXCLUDED.games_won;
  END IF;
END; $function$;
REVOKE ALL ON FUNCTION public.update_match_score(bigint, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_match_score(bigint, integer, integer) TO authenticated;

INSERT INTO public.score_reporters (profile_id)
SELECT id FROM public.profiles WHERE username IN ('Troke', 'piterveas');

NOTIFY pgrst, 'reload schema';
