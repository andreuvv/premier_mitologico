import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../config/supabase';
import { tournamentAdminAPI } from '../../services/tournamentAdminService';
import { InfoTip } from './ui';
import type { TournamentAdminState } from './useTournamentAdmin';
import styles from '../TournamentAdminPage.module.css';

type Account = { id: string; username: string; premierPlayerId: number | null; reporter: boolean };

/** Site accounts and whether each may report match results. */
async function loadAccounts(): Promise<Account[]> {
  const [profiles, reporters] = await Promise.all([
    supabase.from('profiles').select('id, username, premier_player_id').order('username'),
    supabase.from('score_reporters').select('profile_id'),
  ]);
  if (profiles.error) throw new Error(profiles.error.message);
  if (reporters.error) throw new Error(reporters.error.message);
  const allowed = new Set((reporters.data ?? []).map((row) => row.profile_id));
  return (profiles.data ?? []).map((profile) => ({
    id: profile.id,
    username: profile.username,
    premierPlayerId: profile.premier_player_id,
    reporter: allowed.has(profile.id),
  }));
}

/**
 * Who can report results from the tournament's pairings page and the round
 * timer. The admin always can; the rest are toggled here (score_reporters).
 */
export default function ReportersCard({ admin }: { admin: TournamentAdminState }) {
  const { notify } = admin;
  const accounts = useQuery({ queryKey: ['admin', 'score-reporters'], queryFn: loadAccounts });
  const [savingId, setSavingId] = useState<string | null>(null);

  const toggle = async (account: Account) => {
    setSavingId(account.id);
    try {
      if (account.reporter) await tournamentAdminAPI.removeScoreReporter(account.id);
      else await tournamentAdminAPI.addScoreReporter(account.id);
      await accounts.refetch();
      notify('success', account.reporter
        ? `${account.username} ya no puede reportar resultados`
        : `${account.username} ahora puede reportar resultados`);
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'No se pudo cambiar el permiso');
    } finally {
      setSavingId(null);
    }
  };

  const list = accounts.data ?? [];
  const count = list.filter((account) => account.reporter || account.premierPlayerId === 1).length;

  return (
    <div className={styles.card}>
      <div className={styles.cardHead}>
        <h3 className={styles.cardTitle}>Pueden reportar resultados <span className={styles.count}>{count}</span></h3>
        <InfoTip label="Qué permite reportar resultados" align="end">
          Las cuentas marcadas ven el botón <strong>Reportar</strong> en Emparejamientos y en el timer de rondas,
          y pueden guardar el resultado (0 a 2) de las partidas del torneo activo.
          <br />No pueden crear rondas, cambiar razas ni archivar. Tú, como admin, siempre puedes.
        </InfoTip>
      </div>
      {accounts.isPending ? (
        <p className={styles.hint}>Cargando cuentas…</p>
      ) : accounts.isError ? (
        <p className={styles.hint}>No se pudieron cargar las cuentas.</p>
      ) : (
        <div className={styles.playerGrid}>
          {list.map((account) => {
            const isAdminAccount = account.premierPlayerId === 1;
            const on = isAdminAccount || account.reporter;
            return (
              <button
                key={account.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                className={on ? styles.playerOn : styles.player}
                onClick={() => toggle(account)}
                disabled={isAdminAccount || savingId !== null}
                title={isAdminAccount ? 'Admin: siempre puede reportar' : undefined}
              >
                <span className={styles.playerCheck} aria-hidden>{on ? '✓' : ''}</span>
                <span className={styles.accountName}>{account.username}</span>
                {isAdminAccount && <span className={styles.tagOk}>Admin</span>}
                {savingId === account.id && <span className={styles.muted}>…</span>}
              </button>
            );
          })}
        </div>
      )}
      <p className={styles.hint}>Solo aparecen quienes ya tienen cuenta en el sitio.</p>
    </div>
  );
}
