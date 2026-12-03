import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fixtureAPI, type APIFixtureResponse, type APIPlayer } from '../../services/fixtureAPI';
import { fetchActiveTournament, fetchRaces, fetchSubformats, fetchVenues, type SubformatRow, type VenueRow } from '../../services/tournamentQueries';
import type { RoundRobinRound } from '../../utils/roundRobin';
import { normalizePlan, samePlan, suggestPlan, type RoundPlan } from '../../utils/roundPlan';
import {
  emptyForm,
  raceSides,
  raceValid,
  rosterRaces,
  sameForm,
  tournamentSteps,
  type RaceDraft,
  type ScoreDraft,
  type TournamentForm,
} from './adminUtils';

export type Toast = { id: number; kind: 'success' | 'error'; text: string };

/**
 * All state of the tournament admin. Server data (`savedForm`, `fixture`,
 * `savedRaces`) is kept apart from the admin's unsaved edits (`form`,
 * `scoreDrafts`, `raceDrafts`), so saving one thing and reloading never
 * throws away edits made somewhere else.
 */
export function useTournamentAdmin(allowed: boolean | null) {
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const [activeId, setActiveId] = useState<number | null>(null);
  const [players, setPlayers] = useState<APIPlayer[]>([]);
  const [subformats, setSubformats] = useState<SubformatRow[]>([]);
  const [venues, setVenues] = useState<VenueRow[]>([]);

  const [savedForm, setSavedForm] = useState<TournamentForm | null>(null);
  const [form, setForm] = useState<TournamentForm>(() => emptyForm());
  const formEdited = useRef(false);

  // Round plan: what the database has (or a suggestion while none is saved) and the admin's edits.
  const [savedPlan, setSavedPlan] = useState<RoundPlan | null>(null);
  const [planSaved, setPlanSaved] = useState(false);
  const [planDraft, setPlanDraft] = useState<RoundPlan | null>(null);
  const [preview, setPreview] = useState<RoundRobinRound[]>([]);
  const [extraPairs, setExtraPairs] = useState<Array<[number, number]>>([]);

  const [fixture, setFixture] = useState<APIFixtureResponse>({ rounds: [] });
  const [scoreDrafts, setScoreDrafts] = useState<Record<number, ScoreDraft>>({});
  const [savedRaces, setSavedRaces] = useState<Record<number, RaceDraft>>({});
  const [raceDrafts, setRaceDrafts] = useState<Record<number, RaceDraft>>({});

  const load = useCallback(async () => {
    const [roster, formats, liveFixture, livePlayers, active, savedVenues] = await Promise.all([
      fixtureAPI.getPremierPlayers(),
      fetchSubformats(),
      fixtureAPI.getFixture(),
      fixtureAPI.getPlayers(),
      fetchActiveTournament(),
      fetchVenues(),
    ]);
    setPlayers(roster);
    setSubformats(formats);
    setVenues(savedVenues);
    setFixture(liveFixture);
    if (active) {
      const next: TournamentForm = {
        name: active.name,
        month: active.month,
        year: active.year,
        startDate: active.start_date?.slice(0, 10) ?? '',
        endDate: active.end_date?.slice(0, 10) ?? '',
        locationName: active.location_name ?? '',
        locationAddress: active.location_address ?? '',
        format: active.format,
        subformat1Id: active.subformat1_id ?? 2,
        subformat2Id: active.subformat2_id ?? 4,
        tournamentType: active.tournament_type,
        playerIds: livePlayers.map((player) => player.id),
      };
      setActiveId(active.id);
      setSavedForm(next);
      if (!formEdited.current) setForm(next);
      const pairingMode = active.pairing_mode === 'progressive' ? 'progressive' as const : 'fixed' as const;
      const regularSaved = liveFixture.rounds.filter((round) => !round.is_extra_round).length;
      if (active.round_count !== null) {
        setSavedPlan(normalizePlan({
          pairingMode,
          roundCount: active.round_count,
          hasFinal: active.has_final,
          order: active.subformat_order === 'blocks' ? 'blocks' : 'alternate',
          firstBlockRounds: active.first_block_rounds ?? Math.ceil(active.round_count / 2),
        }, regularSaved));
        setPlanSaved(true);
      } else {
        setSavedPlan(suggestPlan({
          pairingMode,
          playerCount: livePlayers.length,
          setup: next,
          rounds: liveFixture.rounds.map((round) => ({
            is_extra_round: round.is_extra_round,
            format: round.format,
            subformat_id: formats.find((item) => item.subformat_name === round.subformat)?.subformat_id ?? null,
          })),
        }));
        setPlanSaved(false);
      }
      // Only this tournament's rows: each player also has rows from past tournaments.
      const raceRows = livePlayers.length > 0 ? await fetchRaces(active.id) : [];
      setSavedRaces(rosterRaces(raceRows, active.id, livePlayers.map((player) => player.id)));
    } else {
      setActiveId(null);
      setSavedForm(null);
      setSavedRaces({});
      setSavedPlan(null);
      setPlanSaved(false);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (allowed) {
      load().catch((loadError: Error) => setToast({ id: Date.now(), kind: 'error', text: loadError.message }));
    }
  }, [allowed, load]);

  const dismissToast = useCallback(() => setToast(null), []);

  const notify = useCallback((kind: Toast['kind'], text: string) => {
    setToast({ id: Date.now(), kind, text });
  }, []);

  /** Runs an admin write, shows the result and reloads everything. Returns whether it worked. */
  const run = useCallback(async (action: () => Promise<void>, success: string): Promise<boolean> => {
    setBusy(true);
    try {
      await action();
      notify('success', success);
      await load();
      return true;
    } catch (actionError) {
      notify('error', actionError instanceof Error ? actionError.message : 'No se pudo completar la acción');
      return false;
    } finally {
      setBusy(false);
    }
  }, [load, notify]);

  // ── Tournament form ────────────────────────────────────────────────────────
  const updateForm = (patch: Partial<TournamentForm>) => {
    formEdited.current = true;
    setForm((current) => ({ ...current, ...patch }));
  };
  const formDirty = savedForm ? !sameForm(form, savedForm) : false;
  const discardForm = () => {
    formEdited.current = false;
    setForm(savedForm ?? emptyForm());
  };
  /** Call before a save that should replace the form with what the server returns. */
  const acceptFormFromServer = () => {
    formEdited.current = false;
  };

  // ── Races ──────────────────────────────────────────────────────────────────
  const raceFor = (playerId: number): RaceDraft => raceDrafts[playerId] ?? savedRaces[playerId] ?? { race1: '', race2: '' };
  const setRace = (playerId: number, patch: Partial<RaceDraft>) => {
    setRaceDrafts((current) => {
      const next = { ...(current[playerId] ?? savedRaces[playerId] ?? { race1: '', race2: '' }), ...patch };
      const saved = savedRaces[playerId];
      const copy = { ...current };
      if (saved && saved.race1 === next.race1 && saved.race2 === next.race2) delete copy[playerId];
      else copy[playerId] = next;
      return copy;
    });
  };
  const changedRaceIds = Object.keys(raceDrafts).map(Number);
  const discardRaces = () => setRaceDrafts({});
  const rosterIds = savedForm?.playerIds ?? [];

  // ── Scores ─────────────────────────────────────────────────────────────────
  const matchById = useMemo(() => {
    const map = new Map<number, APIFixtureResponse['rounds'][number]['matches'][number]>();
    fixture.rounds.forEach((round) => round.matches.forEach((match) => map.set(match.id, match)));
    return map;
  }, [fixture]);
  const scoreFor = (matchId: number): ScoreDraft => {
    if (scoreDrafts[matchId]) return scoreDrafts[matchId];
    const match = matchById.get(matchId);
    return match?.completed ? { score1: match.score1 ?? 0, score2: match.score2 ?? 0 } : { score1: null, score2: null };
  };
  const setScore = (matchId: number, side: 'score1' | 'score2', value: number) => {
    setScoreDrafts((current) => {
      const next = { ...scoreFor(matchId), ...current[matchId], [side]: value };
      const match = matchById.get(matchId);
      const copy = { ...current };
      if (match?.completed && match.score1 === next.score1 && match.score2 === next.score2) delete copy[matchId];
      else copy[matchId] = next;
      return copy;
    });
  };
  /** A draft is ready to save when every player in the match has a score. */
  const draftReady = (matchId: number) => {
    const draft = scoreDrafts[matchId];
    const match = matchById.get(matchId);
    if (!draft || !match) return false;
    return draft.score1 !== null && (match.player2_id === null || draft.score2 !== null);
  };
  const discardScores = (matchIds?: number[]) => {
    if (!matchIds) {
      setScoreDrafts({});
      return;
    }
    setScoreDrafts((current) => {
      const copy = { ...current };
      matchIds.forEach((id) => delete copy[id]);
      return copy;
    });
  };

  // ── Progress ───────────────────────────────────────────────────────────────
  const regularRoundsSaved = fixture.rounds.filter((round) => !round.is_extra_round).length;
  const hasFinalRound = fixture.rounds.some((round) => round.is_extra_round);

  // ── Round plan ─────────────────────────────────────────────────────────────
  const plan = planDraft ?? savedPlan;
  const updatePlan = (patch: Partial<RoundPlan>) => {
    const base = planDraft ?? savedPlan;
    if (!base) return;
    const next = normalizePlan({ ...base, ...patch }, regularRoundsSaved);
    setPlanDraft(planSaved && savedPlan && samePlan(next, savedPlan) ? null : next);
  };
  const discardPlan = () => setPlanDraft(null);
  /** Rounds can only be generated once the plan is saved and has no pending edits. */
  const planReady = planSaved && planDraft === null;
  // What the rest of the page works with: the saved plan.
  const pairingMode = savedPlan?.pairingMode ?? 'fixed';
  const roundCount = savedPlan?.roundCount ?? 0;
  const includeExtra = savedPlan?.hasFinal ?? false;
  const allMatches = fixture.rounds.flatMap((round) => round.matches);
  const steps = tournamentSteps({
    hasTournament: activeId !== null,
    playerCount: rosterIds.length,
    racesComplete: rosterIds.filter((id) => raceValid(savedRaces[id], raceSides(savedForm?.format ?? 'PB'))).length,
    pairingMode,
    roundCount,
    includeExtra,
    planSaved,
    regularRoundsSaved,
    hasFinalRound,
    matchesDone: allMatches.filter((match) => match.completed).length,
    matchesTotal: allMatches.length,
  });

  const unsaved = {
    torneo: formDirty || (!activeId && formEdited.current),
    razas: changedRaceIds.length > 0,
    rondas: preview.length > 0 || planDraft !== null,
    marcadores: Object.keys(scoreDrafts).length > 0,
    cerrar: false,
  };

  // Warn before leaving the page with unsaved edits.
  const hasUnsaved = unsaved.torneo || unsaved.razas || unsaved.rondas || unsaved.marcadores;
  useEffect(() => {
    if (!hasUnsaved) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsaved]);

  const playerName = useMemo(() => {
    const names = new Map(players.map((player) => [player.id, player.name]));
    return (playerId: number | null) => (playerId === null ? 'BYE' : names.get(playerId) ?? String(playerId));
  }, [players]);

  const subformatName = (id: number | null | undefined) =>
    subformats.find((item) => item.subformat_id === id)?.subformat_name;

  return {
    loaded, busy, toast, dismissToast, notify, run,
    activeId, players, subformats, venues, subformatName, playerName,
    savedForm, form, updateForm, formDirty, discardForm, acceptFormFromServer,
    rosterIds, savedRaces, raceFor, setRace, changedRaceIds, raceDrafts, discardRaces,
    plan, savedPlan, planSaved, planReady, updatePlan, discardPlan, setPlanDraft,
    roundCount, pairingMode, includeExtra,
    preview, setPreview, extraPairs, setExtraPairs,
    fixture, regularRoundsSaved, hasFinalRound,
    scoreFor, setScore, scoreDrafts, draftReady, discardScores,
    steps, unsaved,
  };
}

export type TournamentAdminState = ReturnType<typeof useTournamentAdmin>;
