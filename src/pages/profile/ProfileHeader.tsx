import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight, FaCheck, FaPen, FaStar, FaTimes } from 'react-icons/fa';
import { useUserProfile, type UserProfile } from '../../hooks/useUserProfile';
import {
  FAVORITE_FORMATS,
  racesForFormat,
  isPbFavoriteFormat,
  type FavoriteFormatId,
  type FavoriteRacesMap,
} from '../../config/profileOptions';
import styles from './ProfileHeader.module.css';

interface ProfileHeaderProps {
  profile: UserProfile;
  setProfile: Dispatch<SetStateAction<UserProfile | null>>;
  isOwner: boolean;
  premierPlayerName: string | null;
  deckCount: number;
  cardCount: number | null;
  playerStats: { tournaments: number; titles: number } | null;
}

const FORMAT_KICKER: Record<string, { family: string; subformat: string }> = {
  pb_edicion: { family: 'PB', subformat: 'Racial Edición' },
  pb_libre: { family: 'PB', subformat: 'Racial Libre' },
  fx_libre: { family: 'FX', subformat: 'Racial Libre' },
  fx_ragnarok: { family: 'FX', subformat: 'Racial Ragnarok' },
};

/** Avatar, username, counts and favorite format/races; the owner edits them in a dialog. */
export default function ProfileHeader({ profile, setProfile, isOwner, premierPlayerName, deckCount, cardCount, playerStats }: ProfileHeaderProps) {
  const { updateProfile, uploadAvatar, loading: saving } = useUserProfile();
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [draftFormat, setDraftFormat] = useState<FavoriteFormatId | null>(null);
  const [draftRaces, setDraftRaces] = useState<FavoriteRacesMap>({});
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!prefsOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPrefsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prefsOpen]);

  const handleSaveUsername = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed || trimmed === profile.username) {
      setEditingName(false);
      return;
    }
    const { error } = await updateProfile({ username: trimmed });
    if (error) {
      setSaveMessage(error);
      return;
    }
    setProfile((prev) => (prev ? { ...prev, username: trimmed } : prev));
    setEditingName(false);
    setSaveMessage('Nombre actualizado');
    setTimeout(() => setSaveMessage(null), 2500);
  };

  const handleAvatarButtonClick = () => {
    const input = avatarInputRef.current;
    if (!input) return;
    input.value = '';
    input.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    const { url, error } = await uploadAvatar(file);
    setAvatarUploading(false);
    if (error) {
      setSaveMessage(error);
      return;
    }
    if (url) setProfile((prev) => (prev ? { ...prev, avatar_url: url } : prev));
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const openPrefs = () => {
    setDraftFormat((profile.favorite_format as FavoriteFormatId | null) ?? null);
    setDraftRaces({ ...profile.favorite_races });
    setPrefsOpen(true);
  };

  const savePrefs = async () => {
    if (!isOwner) return;
    const { error } = await updateProfile({ favorite_format: draftFormat, favorite_races: draftRaces });
    if (error) {
      setSaveMessage(error);
      return;
    }
    setProfile((prev) => (prev ? { ...prev, favorite_format: draftFormat, favorite_races: draftRaces } : prev));
    setPrefsOpen(false);
    setSaveMessage('Preferencias guardadas');
    setTimeout(() => setSaveMessage(null), 2500);
  };

  const ringClass = profile.favorite_format
    ? (isPbFavoriteFormat(profile.favorite_format) ? styles.ringPb : styles.ringFx)
    : '';

  return (
    <section className={styles.card} aria-labelledby="profile-name">
      <div className={styles.avatarColumn}>
        <div className={`${styles.avatar} ${ringClass}`}>
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt="" />
          ) : (
            <span aria-hidden="true">{profile.username.charAt(0).toUpperCase()}</span>
          )}
        </div>
        {isOwner && (
          <>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className={styles.hiddenInput}
              onChange={handleAvatarChange}
            />
            <button
              type="button"
              className={styles.ghostButton}
              disabled={avatarUploading || saving}
              onClick={handleAvatarButtonClick}
            >
              {avatarUploading ? 'Subiendo…' : 'Cambiar foto'}
            </button>
          </>
        )}
      </div>

      <div className={styles.info}>
        <div className={styles.topRow}>
          <div className={styles.nameRow}>
            {editingName && isOwner ? (
              <>
                <input
                  className={styles.nameInput}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={50}
                  aria-label="Nombre de usuario"
                  autoFocus
                />
                <button type="button" className={styles.smallButton} onClick={handleSaveUsername}>
                  <FaCheck aria-hidden="true" /> Guardar
                </button>
                <button type="button" className={styles.smallButton} onClick={() => setEditingName(false)} aria-label="Cancelar">
                  <FaTimes aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <h1 id="profile-name" className={styles.name}>{profile.username}</h1>
                {isOwner && (
                  <button
                    type="button"
                    className={styles.smallButton}
                    onClick={() => {
                      setNameDraft(profile.username);
                      setEditingName(true);
                    }}
                  >
                    <FaPen aria-hidden="true" /> Editar
                  </button>
                )}
              </>
            )}
          </div>
          {premierPlayerName && (
            <Link to={`/players/${encodeURIComponent(premierPlayerName)}`} className={styles.playerLink}>
              {isOwner ? 'Ver mi página de jugador' : 'Ver página de jugador'} <FaArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>

        <p className={styles.stats}>
          <span><b>{deckCount}</b> {deckCount === 1 ? 'mazo' : 'mazos'}</span>
          {cardCount !== null && (
            <span><b>{cardCount}</b> cartas<span className={styles.wideOnly}> en carpeta</span></span>
          )}
          {playerStats && (
            <span>
              <span className={styles.wideOnly}><b>{playerStats.tournaments}</b> torneos · </span>
              {playerStats.titles} {playerStats.titles === 1 ? 'título' : 'títulos'}
            </span>
          )}
        </p>

        {saveMessage && <p className={styles.message} role="status">{saveMessage}</p>}

        <div className={styles.favHead}>
          <span className={styles.favTitle}>Formato y razas favoritas</span>
          {isOwner && (
            <button type="button" className={styles.linkButton} onClick={openPrefs}>
              <FaPen aria-hidden="true" /> Cambiar preferencias
            </button>
          )}
        </div>
        <ul className={styles.favGrid}>
          {FAVORITE_FORMATS.map((formatOpt) => {
            const kicker = FORMAT_KICKER[formatOpt.id];
            const isPb = isPbFavoriteFormat(formatOpt.id);
            const isFavorite = profile.favorite_format === formatOpt.id;
            const race = profile.favorite_races[formatOpt.id];
            return (
              <li
                key={formatOpt.id}
                className={`${styles.favCard} ${isPb ? styles.favPb : styles.favFx} ${isFavorite ? styles.favOn : ''}`}
              >
                <span className={styles.favKicker}>
                  {kicker.family} · {kicker.subformat}
                  {isFavorite && <> <FaStar aria-hidden="true" className={styles.favStar} /> Favorito</>}
                </span>
                <span className={race ? styles.favRace : `${styles.favRace} ${styles.favEmpty}`}>{race ?? 'Sin elegir'}</span>
              </li>
            );
          })}
        </ul>
      </div>

      {prefsOpen && (
        <div className={styles.backdrop} onClick={() => setPrefsOpen(false)}>
          <div
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="prefs-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.dialogHead}>
              <h2 id="prefs-title">Tus preferencias</h2>
              <button type="button" className={styles.iconButton} onClick={() => setPrefsOpen(false)} aria-label="Cerrar">
                <FaTimes aria-hidden="true" />
              </button>
            </div>
            <span className={styles.dialogLabel}>Formato favorito</span>
            <div role="radiogroup" aria-label="Formato favorito" className={styles.formatOptions}>
              {FAVORITE_FORMATS.map((f) => {
                const kicker = FORMAT_KICKER[f.id];
                const on = draftFormat === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={on ? `${styles.formatOption} ${styles.formatOptionOn}` : styles.formatOption}
                    onClick={() => setDraftFormat(on ? null : f.id)}
                  >
                    {kicker.family} {kicker.subformat}
                  </button>
                );
              })}
            </div>
            {FAVORITE_FORMATS.map((formatOpt) => (
              <label key={formatOpt.id} className={styles.field}>
                <span className={isPbFavoriteFormat(formatOpt.id) ? styles.labelPb : styles.labelFx}>{formatOpt.label.replace(/ Racial /, ' · Racial ')}</span>
                <select
                  value={draftRaces[formatOpt.id] ?? ''}
                  onChange={(e) => {
                    const race = e.target.value;
                    setDraftRaces((prev) => {
                      const next = { ...prev };
                      if (race) next[formatOpt.id] = race;
                      else delete next[formatOpt.id];
                      return next;
                    });
                  }}
                >
                  <option value="">Sin preferencia</option>
                  {racesForFormat(formatOpt.id).map((race) => <option key={race} value={race}>{race}</option>)}
                </select>
              </label>
            ))}
            <div className={styles.dialogActions}>
              <button type="button" className={styles.ghostButton} onClick={() => setPrefsOpen(false)}>Cancelar</button>
              <button type="button" className={styles.primaryButton} onClick={savePrefs} disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
