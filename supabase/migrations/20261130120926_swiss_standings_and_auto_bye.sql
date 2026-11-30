-- Swiss tiebreakers (Magic / torneos.myl.cl) stored with each archived standing.
-- Tournaments archived before this have them null: the history shows those
-- tables as they always were (legacy).
alter table public.archived_tournaments_standings
  add column if not exists mwp numeric(7, 6),
  add column if not exists omw numeric(7, 6),
  add column if not exists pgw numeric(7, 6),
  add column if not exists ogw numeric(7, 6);

comment on column public.archived_tournaments_standings.mwp is 'Match win %, 0-1 (min 1/3). Null = legacy tournament.';
comment on column public.archived_tournaments_standings.omw is 'Opponents match win %, 0-1. Null = legacy tournament.';
comment on column public.archived_tournaments_standings.pgw is 'Game win %, 0-1 (min 1/3). Null = legacy tournament.';
comment on column public.archived_tournaments_standings.ogw is 'Opponents game win %, 0-1. Null = legacy tournament.';

create or replace function public.archive_active_tournament(p_standings jsonb)
returns bigint
language plpgsql
set search_path to 'public'
as $function$
declare v_tournament_id bigint; v_round record; v_new_round_id bigint;
begin
  if not public.is_tournament_admin() then raise exception 'not authorized'; end if;
  select id into v_tournament_id from public.tournaments where is_active limit 1;
  if v_tournament_id is null then raise exception 'no active tournament'; end if;
  for v_round in select * from public.active_tournaments_rounds where tournament_id = v_tournament_id order by round_number loop
    insert into public.archived_tournaments_rounds (tournament_id, round_number, format, subformat_id, is_extra_round)
    values (v_tournament_id, v_round.round_number, v_round.format, v_round.subformat_id, v_round.is_extra_round)
    returning id into v_new_round_id;
    insert into public.archived_tournaments_matches (tournament_id, round_id, player1_id, player2_id, score1, score2, completed)
    select v_tournament_id, v_new_round_id, player1_id, player2_id, score1, score2, completed
    from public.active_tournaments_matches where round_id = v_round.id;
  end loop;
  insert into public.archived_tournaments_standings (
    tournament_id, player_id, matches_played, wins, ties, losses, points, total_points_scored, total_matches, final_position,
    mwp, omw, pgw, ogw
  )
  select v_tournament_id, s.player_id, s.matches_played, s.wins, s.ties, s.losses, s.points, s.total_points_scored, s.total_matches, s.final_position,
         s.mwp, s.omw, s.pgw, s.ogw
  from jsonb_to_recordset(p_standings) as s(
    player_id bigint, matches_played integer, wins integer, ties integer, losses integer,
    points integer, total_points_scored integer, total_matches integer, final_position integer,
    mwp numeric, omw numeric, pgw numeric, ogw numeric
  )
  where exists (select 1 from public.active_tournament_player p where p.tournament_id = v_tournament_id and p.player_id = s.player_id);
  update public.tournaments set is_active = false, archived_at = now() where id = v_tournament_id;
  delete from public.active_tournaments_rounds where tournament_id = v_tournament_id;
  delete from public.active_tournament_player where tournament_id = v_tournament_id;
  return v_tournament_id;
end; $function$;

-- A bye is a 2-0 win (Magic tournament rules): saved already completed, and
-- the games count for the tiebreakers. Archived byes are left as they are.
create or replace function public.complete_bye_match()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' and tg_when = 'BEFORE' then
    if new.player2_id is null then
      new.score1 := 2;
      new.score2 := 0;
      new.completed := true;
    end if;
    return new;
  end if;
  if new.player2_id is null then
    insert into public.active_tournament_player_match_stats (tournament_id, player_id, match_id, games_played, games_won)
    values (new.tournament_id, new.player1_id, new.id, 2, 2)
    on conflict (player_id, match_id) do update set games_played = 2, games_won = 2;
  end if;
  return null;
end;
$function$;

revoke execute on function public.complete_bye_match() from public, anon, authenticated;

drop trigger if exists active_matches_bye_before on public.active_tournaments_matches;
create trigger active_matches_bye_before
  before insert on public.active_tournaments_matches
  for each row execute function public.complete_bye_match();

drop trigger if exists active_matches_bye_after on public.active_tournaments_matches;
create trigger active_matches_bye_after
  after insert on public.active_tournaments_matches
  for each row execute function public.complete_bye_match();

-- Reporting a bye always stores 2-0.
create or replace function public.update_match_score(p_match_id bigint, p_score1 integer, p_score2 integer)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare v_tournament_id bigint; v_player1 bigint; v_player2 bigint; v_games integer;
begin
  if not public.can_report_scores() then raise exception 'not authorized'; end if;
  if p_score1 is null or p_score1 not between 0 and 2 or (p_score2 is not null and p_score2 not between 0 and 2) then
    raise exception 'scores must be between 0 and 2';
  end if;
  select tournament_id, player1_id, player2_id into v_tournament_id, v_player1, v_player2
  from public.active_tournaments_matches where id = p_match_id;
  if v_tournament_id is null then raise exception 'match not found'; end if;
  if not exists (select 1 from public.tournaments where id = v_tournament_id and is_active) then
    raise exception 'match is not in the active tournament';
  end if;
  if v_player2 is null then
    p_score1 := 2;
    p_score2 := 0;
  end if;
  update public.active_tournaments_matches set score1 = p_score1, score2 = p_score2, completed = true where id = p_match_id;
  v_games := coalesce(p_score1, 0) + coalesce(p_score2, 0);
  insert into public.active_tournament_player_match_stats (tournament_id, player_id, match_id, games_played, games_won)
  values (v_tournament_id, v_player1, p_match_id, v_games, coalesce(p_score1, 0))
  on conflict (player_id, match_id) do update set games_played = excluded.games_played, games_won = excluded.games_won;
  if v_player2 is not null then
    insert into public.active_tournament_player_match_stats (tournament_id, player_id, match_id, games_played, games_won)
    values (v_tournament_id, v_player2, p_match_id, v_games, coalesce(p_score2, 0))
    on conflict (player_id, match_id) do update set games_played = excluded.games_played, games_won = excluded.games_won;
  end if;
end; $function$;

revoke execute on function public.update_match_score(bigint, integer, integer) from public, anon;
grant execute on function public.update_match_score(bigint, integer, integer) to authenticated;

notify pgrst, 'reload schema';
