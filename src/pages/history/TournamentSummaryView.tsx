import type { Tournament, TournamentRacesResponse } from '../../services/tournamentAPI';
import styles from '../TournamentHistoryPage.module.css';
import FormatDescription from './FormatDescription';
import RaceBars from './RaceBars';
import { formatFlags, secondSubformatName } from './historyUtils';

interface TournamentSummaryViewProps {
  tournament: Tournament | null;
  races: TournamentRacesResponse | null;
}

/** "Resumen" of a tournament: races used and their winrate for each format or subformat played. */
export default function TournamentSummaryView({ tournament, races }: TournamentSummaryViewProps) {
  const { shouldShowPB, shouldShowBF, isFormatSpecific } = formatFlags(tournament);
  const format = tournament?.format;
  const second = secondSubformatName(tournament);

  return (
    <div className={styles.resumenView}>
      <FormatDescription tournament={tournament} />
      <div className={styles.raceBarsList}>
        {shouldShowPB && !isFormatSpecific && (
          <RaceBars title="Razas en Primer Bloque" counts={races?.pb_races} winrates={races?.pb_race_winrates} />
        )}
        {shouldShowBF && !isFormatSpecific && (
          <RaceBars title="Razas en Furia Extendido" counts={races?.bf_races} winrates={races?.bf_race_winrates} />
        )}
        {isFormatSpecific && (
          <>
            <RaceBars title={`Razas en ${format} Libre`} counts={races?.libre_races} winrates={races?.libre_race_winrates} />
            <RaceBars title={`Razas en ${format} ${second}`} counts={races?.vcr_races} winrates={races?.vcr_race_winrates} />
          </>
        )}
      </div>
    </div>
  );
}
