// Nombres legibles para tipos y razas de cartas (los catálogos vienen en mayúsculas y sin tildes).

const TYPE_LABELS: Record<string, string> = {
  ALIADO: 'Aliado',
  ARMA: 'Arma',
  TOTEM: 'Tótem',
  TALISMAN: 'Talismán',
  ORO: 'Oro',
};

const RACE_LABELS: Record<string, string> = {
  DRAGON: 'Dragón',
  FARAON: 'Faraón',
  HEROE: 'Héroe',
  TITAN: 'Titán',
  OLIMPICO: 'Olímpico',
  BARBARO: 'Bárbaro',
};

const titleCase = (value: string) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : '';

export const cardTypeLabel = (type?: string | null): string =>
  TYPE_LABELS[(type ?? '').toUpperCase()] ?? titleCase(type ?? '');

export const cardRaceLabel = (race?: string | null): string =>
  RACE_LABELS[(race ?? '').toUpperCase()] ?? titleCase(race ?? '');

/** "Aliado · Héroe", "Talismán"… */
export const cardKindLabel = (type?: string | null, races?: string[] | null): string =>
  [cardTypeLabel(type), ...(races ?? []).filter(Boolean).map(cardRaceLabel)].filter(Boolean).join(' · ');
