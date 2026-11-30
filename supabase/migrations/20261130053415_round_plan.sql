-- Round plan of the active tournament, saved before generating rounds:
-- how many regular rounds, whether there is a final, and how the two
-- subformats are spread (alternating, or a block of the first then the second).
alter table public.tournaments
  add column if not exists round_count integer check (round_count between 1 and 40),
  add column if not exists has_final boolean not null default false,
  add column if not exists subformat_order text not null default 'alternate'
    check (subformat_order in ('alternate', 'blocks')),
  add column if not exists first_block_rounds integer check (first_block_rounds >= 1);

comment on column public.tournaments.round_count is 'Planned regular rounds; null = round plan not saved yet.';
comment on column public.tournaments.first_block_rounds is 'With subformat_order = blocks: rounds played with the first subformat before switching.';

create or replace function public.set_active_round_plan(
  p_pairing_mode text,
  p_round_count integer,
  p_has_final boolean,
  p_subformat_order text,
  p_first_block_rounds integer default null
) returns void
language plpgsql
set search_path to 'public'
as $function$
declare
  v_tournament_id bigint;
  v_saved integer;
  v_has_final boolean;
begin
  if not public.is_tournament_admin() then raise exception 'not authorized'; end if;
  if p_pairing_mode not in ('fixed', 'progressive') then raise exception 'invalid pairing mode'; end if;
  if p_subformat_order not in ('alternate', 'blocks') then raise exception 'invalid subformat order'; end if;
  if p_round_count is null or p_round_count < 1 or p_round_count > 40 then raise exception 'invalid round count'; end if;
  if p_subformat_order = 'blocks'
     and (p_first_block_rounds is null or p_first_block_rounds < 1 or p_first_block_rounds >= p_round_count) then
    raise exception 'invalid block size';
  end if;

  select id into v_tournament_id from public.tournaments where is_active limit 1;
  if v_tournament_id is null then raise exception 'no active tournament'; end if;

  select count(*) filter (where not is_extra_round), coalesce(bool_or(is_extra_round), false)
  into v_saved, v_has_final
  from public.active_tournaments_rounds
  where tournament_id = v_tournament_id;

  if p_round_count < v_saved then raise exception 'round count below saved rounds'; end if;
  if not coalesce(p_has_final, false) and v_has_final then raise exception 'final round already saved'; end if;

  update public.tournaments
  set pairing_mode = p_pairing_mode,
      round_count = p_round_count,
      has_final = coalesce(p_has_final, false),
      subformat_order = p_subformat_order,
      first_block_rounds = case when p_subformat_order = 'blocks' then p_first_block_rounds end
  where id = v_tournament_id;
end;
$function$;

revoke execute on function public.set_active_round_plan(text, integer, boolean, text, integer) from public, anon;
grant execute on function public.set_active_round_plan(text, integer, boolean, text, integer) to authenticated;

-- append_active_round:
--  * a regular round added once the final exists goes before the final;
--  * only one final;
--  * "previous round complete" applies to round-by-round tournaments only
--    (a fixed fixture can get one more round while matches are pending).
create or replace function public.append_active_round(p_round jsonb)
returns void
language plpgsql
set search_path to 'public'
as $function$
declare
  v_tournament_id bigint;
  v_format text;
  v_pairing_mode text;
  v_round_id bigint;
  v_round_format text;
  v_match jsonb;
  v_player1 bigint;
  v_player2 bigint;
  v_expected integer;
  v_is_extra boolean;
  v_final_id bigint;
  v_final_number integer;
begin
  if not public.is_tournament_admin() then
    raise exception 'not authorized';
  end if;

  select id, format, pairing_mode into v_tournament_id, v_format, v_pairing_mode
  from public.tournaments
  where is_active
  limit 1;

  if v_tournament_id is null then
    raise exception 'no active tournament';
  end if;

  v_is_extra := coalesce((p_round->>'is_extra_round')::boolean, false);

  if v_pairing_mode = 'progressive' and exists (
    select 1
    from public.active_tournaments_matches m
    join public.active_tournaments_rounds r on r.id = m.round_id
    where r.tournament_id = v_tournament_id
      and not r.is_extra_round
      and m.player2_id is not null
      and not m.completed
  ) then
    raise exception 'previous round is not complete';
  end if;

  select id, round_number into v_final_id, v_final_number
  from public.active_tournaments_rounds
  where tournament_id = v_tournament_id and is_extra_round
  order by round_number desc
  limit 1;

  if v_is_extra and v_final_id is not null then
    raise exception 'final round already saved';
  end if;

  if not v_is_extra and v_final_id is not null then
    v_expected := v_final_number;
  else
    select coalesce(max(round_number), 0) + 1 into v_expected
    from public.active_tournaments_rounds
    where tournament_id = v_tournament_id;
  end if;

  if (p_round->>'round_number')::integer is distinct from v_expected then
    raise exception 'round number is out of sequence';
  end if;

  v_round_format := p_round->>'format';
  if v_round_format not in ('PB', 'FX') then
    raise exception 'invalid round format';
  end if;
  if v_format = 'PB' and v_round_format <> 'PB' then
    raise exception 'round format does not match tournament';
  end if;
  if v_format = 'FX' and v_round_format <> 'FX' then
    raise exception 'round format does not match tournament';
  end if;

  if jsonb_array_length(coalesce(p_round->'matches', '[]'::jsonb)) < 1 then
    raise exception 'round has no matches';
  end if;

  -- Make room: the final (and anything after it) moves one number up,
  -- highest first so a unique (tournament, round_number) never clashes.
  if not v_is_extra and v_final_id is not null then
    for v_match in
      select to_jsonb(r.id) from public.active_tournaments_rounds r
      where r.tournament_id = v_tournament_id and r.round_number >= v_final_number
      order by r.round_number desc
    loop
      update public.active_tournaments_rounds set round_number = round_number + 1 where id = (v_match #>> '{}')::bigint;
    end loop;
  end if;

  insert into public.active_tournaments_rounds (
    tournament_id, round_number, format, subformat_id, is_extra_round
  ) values (
    v_tournament_id,
    v_expected,
    v_round_format,
    nullif(p_round->>'subformat_id', '')::bigint,
    v_is_extra
  )
  returning id into v_round_id;

  for v_match in select value from jsonb_array_elements(p_round->'matches') loop
    v_player1 := (v_match->>'player1_id')::bigint;
    v_player2 := nullif(v_match->>'player2_id', '')::bigint;

    if not exists (
      select 1 from public.active_tournament_player
      where tournament_id = v_tournament_id and player_id = v_player1
    ) then
      raise exception 'player % is not in the active roster', v_player1;
    end if;

    if v_player2 is not null and not exists (
      select 1 from public.active_tournament_player
      where tournament_id = v_tournament_id and player_id = v_player2
    ) then
      raise exception 'player % is not in the active roster', v_player2;
    end if;

    insert into public.active_tournaments_matches (
      tournament_id, round_id, player1_id, player2_id
    ) values (
      v_tournament_id, v_round_id, v_player1, v_player2
    );
  end loop;
end;
$function$;

notify pgrst, 'reload schema';
