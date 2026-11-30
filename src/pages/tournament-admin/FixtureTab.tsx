import { useState } from 'react';
import { FaPlus, FaTrashAlt } from 'react-icons/fa';
import { tournamentAdminAPI } from '../../services/tournamentAdminService';
import { fullCycleLength, generateRoundRobin } from '../../utils/roundRobin';
import {
  hasTwoSubformats, roundSlot, samePlan, usesFirstSubformat, type RoundPlan, type SubformatOrder,
} from '../../utils/roundPlan';
import { finalsPairs, generateSwissRound, previousRoundsReady, type SwissHistoryMatch } from '../../utils/swissPairing';
import PreviewRound from './PreviewRound';
import type { PairingMode, StepId } from './adminUtils';
import { ConfirmDialog, InfoTip, Progress, Segmented } from './ui';
import type { TournamentAdminState } from './useTournamentAdmin';
import styles from '../TournamentAdminPage.module.css';

interface FixtureTabProps {
  admin: TournamentAdminState;
  onGo: (step: StepId) => void;
}

type Pending = 'mode' | 'clearAll' | { deleteRound: number } | null;

/** "Rondas": first the round plan (saved), then generating and saving rounds. */
export default function FixtureTab({ admin, onGo }: FixtureTabProps) {
  const {
    savedForm, plan, savedPlan, planSaved, planReady, updatePlan, discardPlan, setPlanDraft, subformatName,
    preview, setPreview, extraPairs, setExtraPairs, fixture, regularRoundsSaved, hasFinalRound,
    busy, run, notify,
  } = admin;
  const [pending, setPending] = useState<Pending>(null);
  if (!savedForm || !plan || !savedPlan) return null;

  const { format, subformat1Id, subformat2Id, playerIds } = savedForm;
  const setup = { format, subformat1Id, subformat2Id };
  const { pairingMode, roundCount, hasFinal, order, firstBlockRounds } = savedPlan;
  const minimumRounds = fullCycleLength(playerIds.length);
  const twoSubformats = hasTwoSubformats(setup);
  const swissHistory: SwissHistoryMatch[] = fixture.rounds.flatMap((round) => round.matches.map((match) => ({
    player1_id: match.player1_id,
    player2_id: match.player2_id,
    score1: match.score1,
    score2: match.score2,
    completed: match.completed,
  })));
  const swissReady = previousRoundsReady(swissHistory);
  const hasRounds = fixture.rounds.length > 0;
  const needsFixture = pairingMode === 'fixed' && !hasRounds;
  const nextRegular = regularRoundsSaved + 1;
  const needsRegular = regularRoundsSaved < roundCount;
  const needsFinal = !needsRegular && hasFinal && !hasFinalRound;
  const finished = !needsRegular && !needsFinal;
  // Round by round needs every score; a fixed fixture only needs them to propose the final.
  const needsScores = (pairingMode === 'progressive' && needsRegular) || needsFinal;
  const scoredMatches = fixture.rounds.flatMap((round) => round.matches).filter((match) => match.completed).length;
  const roundToDelete = pending && typeof pending === 'object'
    ? fixture.rounds.find((round) => round.number === pending.deleteRound)
    : undefined;
  const name1 = subformatName(subformat1Id) ?? 'Subformato 1';
  const name2 = subformatName(subformat2Id) ?? 'Subformato 2';
  const blockLabel = (first: boolean) => (format === 'PBFX' ? `${first ? 'PB' : 'FX'} · ${first ? name1 : name2}` : first ? name1 : name2);

  const deleteRound = async (roundNumber: number) => {
    const label = fixture.rounds.find((round) => round.number === roundNumber)?.is_extra_round ? 'Final borrada' : `Ronda ${roundNumber} borrada`;
    const ok = await run(() => tournamentAdminAPI.deleteRound(roundNumber), label);
    setPending(null);
    if (ok) {
      setPreview([]);
      setExtraPairs([]);
    }
  };

  const clearAll = async () => {
    const ok = await run(() => tournamentAdminAPI.clear(false), 'Rondas y marcadores borrados');
    setPending(null);
    if (ok) {
      setPreview([]);
      setExtraPairs([]);
    }
  };

  // ── Plan ───────────────────────────────────────────────────────────────────
  const writePlan = async (next: RoundPlan, success: string) => {
    setPending(null);
    const ok = await run(() => tournamentAdminAPI.setRoundPlan(next), success);
    if (ok) {
      setPlanDraft(null);
      setPreview([]);
      setExtraPairs([]);
    }
  };

  const savePlan = () => {
    if (hasRounds && plan.pairingMode !== savedPlan.pairingMode && pending !== 'mode') {
      setPending('mode');
      return;
    }
    writePlan(plan, 'Configuración de rondas guardada');
  };

  const addRound = () => writePlan(
    { ...savedPlan, roundCount: roundCount + 1 },
    `Ronda ${roundCount + 1} agregada al plan`,
  );

  // ── Generate and save ──────────────────────────────────────────────────────
  const generate = () => {
    if (playerIds.length < 2) {
      notify('error', 'Se necesitan al menos 2 jugadores.');
      return;
    }
    if (needsScores && !swissReady) {
      notify('error', 'Faltan marcadores de la ronda anterior.');
      return;
    }
    if (needsFixture) {
      setPreview(generateRoundRobin({
        playerIds, roundCount, format, subformat1Id, subformat2Id, includeExtraRound: hasFinal, order, firstBlockRounds,
      }));
      setExtraPairs([]);
      return;
    }
    if (needsRegular) {
      const next = generateSwissRound({
        playerIds, history: swissHistory, roundNumber: nextRegular, format, subformat1Id, subformat2Id, order, firstBlockRounds,
      });
      setPreview(next ? [next] : []);
      setExtraPairs([]);
      return;
    }
    if (needsFinal) {
      // The final plays the subformat of the last regular round (it can be changed in the preview).
      setPreview([{ round_number: nextRegular, ...roundSlot(roundCount, setup, order, firstBlockRounds), is_extra_round: true, matches: [] }]);
      setExtraPairs(finalsPairs(playerIds, swissHistory));
    }
  };

  const roundsToSave = () => preview.map((round) => (
    round.is_extra_round && !needsFixture
      ? {
        ...round,
        matches: extraPairs
          .filter(([player1, player2]) => player1 && player2)
          .map(([player1, player2]) => ({ player1_id: player1, player2_id: player2 })),
      }
      : round
  ));

  const save = async () => {
    const rounds = roundsToSave();
    if (needsFixture) {
      const ok = await run(() => tournamentAdminAPI.replaceFixture(rounds), 'Fixture guardado');
      if (ok) setPreview([]);
      return;
    }
    const round = rounds[0];
    if (!round) return;
    if (round.is_extra_round) {
      const ids = round.matches.flatMap((match) => (match.player2_id === null ? [match.player1_id] : [match.player1_id, match.player2_id]));
      if (round.matches.length < 1) {
        notify('error', 'Elige los cruces de la final.');
        return;
      }
      if (new Set(ids).size !== ids.length) {
        notify('error', 'Un jugador no puede estar en los dos cruces de la final.');
        return;
      }
    }
    const ok = await run(() => tournamentAdminAPI.appendRound(round), round.is_extra_round ? 'Final guardada' : `Ronda ${round.round_number} guardada`);
    if (ok) setPreview([]);
  };

  const generateLabel = preview.length
    ? 'Volver a sortear'
    : needsFixture ? 'Generar fixture' : needsRegular ? `Generar ronda ${nextRegular}` : 'Proponer final';
  const blockedReason = needsScores && !swissReady
    ? (needsFinal ? 'Carga todos los marcadores para proponer la final.' : 'Carga los marcadores de la ronda anterior para generar la siguiente.')
    : null;

  // Plan preview: saved rounds show what they were played as, the rest what the plan gives.
  const regularSaved = fixture.rounds.filter((round) => !round.is_extra_round);
  const planChips = Array.from({ length: plan.roundCount }, (_, index) => {
    const number = index + 1;
    const saved = regularSaved[index];
    // A saved round is coloured by what it was actually played as.
    const first = saved
      ? (format === 'PBFX' ? saved.format === 'PB' : saved.subformat === name1)
      : usesFirstSubformat(number, plan.order, plan.firstBlockRounds);
    return { number, saved: Boolean(saved), label: saved ? (saved.subformat ?? saved.format) : blockLabel(first), first };
  });
  const planDirty = !planSaved || !samePlan(plan, savedPlan);

  return (
    <section className={styles.stack} aria-labelledby="rondas-title">
      <div className={styles.card}>
        <div className={styles.cardHead}>
          <h2 id="rondas-title" className={styles.cardTitle}>Configuración de rondas</h2>
          <span className={planDirty ? styles.tagPending : styles.tagOk}>{planDirty ? 'Sin guardar' : 'Guardada'}</span>
        </div>

        <Segmented<PairingMode>
          label="Tipo de rondas"
          value={plan.pairingMode}
          onChange={(mode) => updatePlan({ pairingMode: mode })}
          disabled={busy}
          options={[
            { value: 'fixed', label: 'Todas de una vez' },
            { value: 'progressive', label: 'Ronda a ronda' },
          ]}
        />
        <p className={styles.hint}>
          {plan.pairingMode === 'fixed'
            ? 'Se sortea el fixture completo (todos contra todos) y se guarda de una vez.'
            : 'La primera se sortea; las siguientes emparejan por la tabla (puntos, OMW, PGW, OGW) sin repetir rivales, como torneos.myl.cl.'}
        </p>

        <div className={styles.settingRow}>
          <div>
            <span className={styles.fieldLabel}>Rondas</span>
            <p className={styles.hintTight}>
              Todos contra todos: {minimumRounds}
              {regularRoundsSaved > 0 && ` · ${regularRoundsSaved} ya guardadas`}
            </p>
          </div>
          <div className={styles.stepper}>
            <button
              type="button"
              aria-label="Menos rondas"
              onClick={() => updatePlan({ roundCount: plan.roundCount - 1 })}
              disabled={busy || plan.roundCount <= Math.max(1, regularRoundsSaved)}
            >−</button>
            <output aria-live="polite">{plan.roundCount}</output>
            <button type="button" aria-label="Más rondas" onClick={() => updatePlan({ roundCount: plan.roundCount + 1 })} disabled={busy || plan.roundCount >= 40}>+</button>
          </div>
        </div>

        <label className={styles.switchRow}>
          <span>
            <span className={styles.fieldLabel}>Ronda final</span>
            <span className={styles.hintTight}>
              {hasFinalRound
                ? 'La final ya está guardada.'
                : plan.pairingMode === 'progressive' || hasRounds
                  ? 'Al terminar se propone 1º vs 2º (final) y 3º vs 4º (tercer lugar).'
                  : 'Se guarda vacía con el fixture, para armar los cruces a mano.'}
            </span>
          </span>
          <input
            type="checkbox"
            className={styles.switch}
            checked={plan.hasFinal}
            disabled={busy || hasFinalRound}
            onChange={(e) => updatePlan({ hasFinal: e.target.checked })}
          />
        </label>

        {twoSubformats && (
          <div className={styles.settingBlock}>
            <span className={styles.fieldLabel}>Orden de los subformatos</span>
            <Segmented<SubformatOrder>
              label="Orden de los subformatos"
              value={plan.order}
              onChange={(next) => updatePlan({ order: next })}
              disabled={busy || plan.roundCount < 2}
              options={[
                { value: 'alternate', label: 'Intercalados' },
                { value: 'blocks', label: 'Por bloques' },
              ]}
            />
            {plan.order === 'blocks' ? (
              <div className={styles.settingRow}>
                <div>
                  <span className={styles.fieldLabel}>Primero {blockLabel(true)}</span>
                  <p className={styles.hintTight}>
                    Luego {plan.roundCount - plan.firstBlockRounds} {plan.roundCount - plan.firstBlockRounds === 1 ? 'ronda' : 'rondas'} de {blockLabel(false)}
                  </p>
                </div>
                <div className={styles.stepper}>
                  <button
                    type="button"
                    aria-label="Menos rondas en el primer bloque"
                    onClick={() => updatePlan({ firstBlockRounds: plan.firstBlockRounds - 1 })}
                    disabled={busy || plan.firstBlockRounds <= 1}
                  >−</button>
                  <output aria-live="polite">{plan.firstBlockRounds}</output>
                  <button
                    type="button"
                    aria-label="Más rondas en el primer bloque"
                    onClick={() => updatePlan({ firstBlockRounds: plan.firstBlockRounds + 1 })}
                    disabled={busy || plan.firstBlockRounds >= plan.roundCount - 1}
                  >+</button>
                </div>
              </div>
            ) : (
              <p className={styles.hint}>Una ronda de {blockLabel(true)}, la siguiente de {blockLabel(false)}, y así.</p>
            )}
          </div>
        )}

        <ol className={styles.planStrip} aria-label="Plan de rondas">
          {planChips.map((chip) => (
            <li
              key={chip.number}
              className={`${styles.planChip} ${twoSubformats ? (chip.first ? styles.planChipA : styles.planChipB) : ''} ${chip.saved ? styles.planChipSaved : ''}`}
              title={chip.saved ? 'Ya guardada' : undefined}
            >
              <strong>{chip.number}</strong>
              <span>{chip.label}</span>
            </li>
          ))}
          {plan.hasFinal && (
            <li className={`${styles.planChip} ${styles.planChipFinal} ${hasFinalRound ? styles.planChipSaved : ''}`}>
              <strong>F</strong>
              <span>Final</span>
            </li>
          )}
        </ol>
        {regularRoundsSaved > 0 && plan.order !== savedPlan.order && (
          <p className={styles.hintTight}>Las rondas ya guardadas no cambian de subformato.</p>
        )}

        {planDirty && (
          <div className={styles.actions}>
            {planSaved && (
              <button type="button" className={styles.ghost} onClick={discardPlan} disabled={busy}>Descartar</button>
            )}
            <button type="button" className={styles.primary} onClick={savePlan} disabled={busy}>
              {busy ? 'Guardando…' : 'Guardar configuración'}
            </button>
          </div>
        )}
      </div>

      <div className={styles.card}>
        {!planReady ? (
          <div className={styles.callout}>
            <span>{planSaved ? 'Guarda o descarta los cambios de la configuración para seguir.' : 'Guarda la configuración para generar las rondas.'}</span>
          </div>
        ) : (
          <>
            <Progress
              value={regularRoundsSaved + (hasFinalRound ? 1 : 0)}
              total={roundCount + (hasFinal ? 1 : 0)}
              label="Rondas guardadas"
            />
            {finished ? (
              <div className={styles.callout}>
                <span>Todas las rondas del plan están guardadas.</span>
                <button type="button" className={styles.secondary} onClick={addRound} disabled={busy}>
                  <FaPlus aria-hidden /> Agregar otra ronda
                </button>
              </div>
            ) : blockedReason ? (
              <div className={styles.callout}>
                <span>{blockedReason}</span>
                <button type="button" className={styles.secondary} onClick={() => onGo('marcadores')}>Ir a marcadores</button>
              </div>
            ) : null}
            {!finished && (
              <>
                {pairingMode === 'fixed' && !needsFixture && needsRegular && !preview.length && (
                  <p className={styles.hint}>La ronda nueva empareja por la tabla (puntos, OMW, PGW, OGW), sin repetir cruces.</p>
                )}
                <div className={styles.actions}>
                  <button type="button" className={preview.length ? styles.secondary : styles.primary} onClick={generate} disabled={busy || Boolean(blockedReason)}>
                    {generateLabel}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {preview.length > 0 && (
        <div className={styles.stack}>
          <h3 className={styles.sectionTitle}>Vista previa</h3>
          {preview.map((round) => (
            <PreviewRound key={round.round_number} admin={admin} round={round} swissHistory={swissHistory} />
          ))}
          <div className={styles.saveBar}>
            <span className={styles.saveBarText}>
              {preview.length > 1 ? `${preview.length} rondas sin guardar` : preview[0]?.is_extra_round ? 'Final sin guardar' : 'Ronda sin guardar'}
            </span>
            <div className={styles.saveBarActions}>
              <button type="button" className={styles.ghost} onClick={() => { setPreview([]); setExtraPairs([]); }} disabled={busy}>Descartar</button>
              <button type="button" className={styles.primary} onClick={save} disabled={busy}>
                {busy ? 'Guardando…' : needsFixture ? 'Guardar fixture' : preview[0]?.is_extra_round ? 'Guardar final' : 'Guardar ronda'}
              </button>
            </div>
          </div>
        </div>
      )}

      {hasRounds && (
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <h3 className={styles.cardTitle}>Rondas guardadas</h3>
            <div className={styles.withTip}>
              <button type="button" className={styles.dangerLink} onClick={() => setPending('clearAll')} disabled={busy}>
                <FaTrashAlt aria-hidden /> Borrar todas
              </button>
              <InfoTip label="Qué hace Borrar todas" align="end">
                <strong>Borra:</strong> todas las rondas guardadas, con sus cruces y marcadores.
                <br /><strong>Mantiene:</strong> el torneo, los jugadores inscritos y sus razas.
                <br />Para borrar solo una, usa el basurero de esa ronda. No se puede deshacer.
              </InfoTip>
            </div>
          </div>
          <ul className={styles.roundList}>
            {fixture.rounds.map((round) => {
              const done = round.matches.filter((match) => match.completed).length;
              const name = round.is_extra_round ? 'Final' : `Ronda ${round.number}`;
              return (
                <li key={round.number} className={styles.roundItem}>
                  <button type="button" className={styles.roundRow} onClick={() => onGo('marcadores')}>
                    <strong>{name}</strong>
                    <span className={round.format === 'FX' ? styles.chipFx : styles.chipPb}>{round.format}</span>
                    {round.subformat && <span className={styles.muted}>{round.subformat}</span>}
                    <span className={done === round.matches.length && round.matches.length > 0 ? styles.tagOk : styles.tagPending}>
                      {done}/{round.matches.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={styles.iconDanger}
                    onClick={() => setPending({ deleteRound: round.number })}
                    disabled={busy}
                    aria-label={`Borrar ${name}`}
                    title={`Borrar ${name}`}
                  >
                    <FaTrashAlt aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className={styles.hint}>Toca una ronda para cargar sus marcadores.</p>
        </div>
      )}

      {pending === 'mode' && (
        <ConfirmDialog
          title="¿Cambiar el tipo de rondas?"
          confirmLabel="Cambiar"
          busy={busy}
          onCancel={() => setPending(null)}
          onConfirm={savePlan}
        >
          Ya hay {fixture.rounds.length} rondas guardadas. Cambiar el tipo no las borra, pero las próximas se armarán
          {plan.pairingMode === 'fixed' ? ' sin repetir cruces, de a una.' : ' ronda a ronda.'}
        </ConfirmDialog>
      )}
      {roundToDelete && (
        <ConfirmDialog
          title={`¿Borrar ${roundToDelete.is_extra_round ? 'la final' : `la ronda ${roundToDelete.number}`}?`}
          confirmLabel="Borrar ronda"
          tone="danger"
          busy={busy}
          onCancel={() => setPending(null)}
          onConfirm={() => deleteRound(roundToDelete.number)}
        >
          <p>
            Se borrarán sus {roundToDelete.matches.length} cruces
            {roundToDelete.matches.some((match) => match.completed)
              ? ` y ${roundToDelete.matches.filter((match) => match.completed).length} marcadores ya cargados`
              : ''}.
          </p>
          {roundToDelete.number < fixture.rounds.length && (
            <p className={styles.warnText}>
              Las rondas siguientes suben un número (la {roundToDelete.number + 1} pasa a ser la {roundToDelete.number}).
              {pairingMode === 'progressive' && ' Ojo: en ronda a ronda, esos cruces se armaron con los resultados de esta ronda.'}
            </p>
          )}
        </ConfirmDialog>
      )}
      {pending === 'clearAll' && (
        <ConfirmDialog
          title="¿Borrar todas las rondas?"
          confirmLabel="Borrar todas"
          tone="danger"
          busy={busy}
          onCancel={() => setPending(null)}
          onConfirm={clearAll}
        >
          Se borrarán las {fixture.rounds.length} rondas
          {scoredMatches > 0 ? ` y ${scoredMatches} marcadores cargados` : ''}. Los jugadores y sus razas se mantienen.
        </ConfirmDialog>
      )}
    </section>
  );
}
