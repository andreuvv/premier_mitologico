// Comparación de textos de cartas (versión antigua vs rework), palabra por palabra.

export type DiffPart = {
  type: 'same' | 'removed' | 'added';
  text: string;
};

export type ChangeKind = 'Coste' | 'Fuerza' | 'Habilidad' | 'Redacción';

/** Quita etiquetas HTML y entidades simples del texto de efecto de una carta. */
export const plainEffect = (html?: string | null): string => {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>\s*<p>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
};

const normalizeWord = (word: string) =>
  word.toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g, '');

const pushPart = (parts: DiffPart[], type: DiffPart['type'], word: string) => {
  const last = parts[parts.length - 1];
  if (last && last.type === type) {
    last.text = `${last.text} ${word}`;
  } else {
    parts.push({ type, text: word });
  }
};

/**
 * Diferencia palabra por palabra (subsecuencia común más larga).
 * Mayúsculas y tildes no cuentan como cambio, para que "Unica" y "Única" se vean iguales.
 */
export const diffWords = (before: string, after: string): DiffPart[] => {
  const a = before.split(' ').filter(Boolean);
  const b = after.split(' ').filter(Boolean);
  const na = a.map(normalizeWord);
  const nb = b.map(normalizeWord);
  const rows = a.length + 1;
  const cols = b.length + 1;
  const lcs = new Array<number>(rows * cols).fill(0);

  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lcs[i * cols + j] = na[i] === nb[j]
        ? lcs[(i + 1) * cols + j + 1] + 1
        : Math.max(lcs[(i + 1) * cols + j], lcs[i * cols + j + 1]);
    }
  }

  const parts: DiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (na[i] === nb[j]) {
      pushPart(parts, 'same', b[j]);
      i += 1;
      j += 1;
    } else if (lcs[(i + 1) * cols + j] >= lcs[i * cols + j + 1]) {
      pushPart(parts, 'removed', a[i]);
      i += 1;
    } else {
      pushPart(parts, 'added', b[j]);
      j += 1;
    }
  }
  while (i < a.length) { pushPart(parts, 'removed', a[i]); i += 1; }
  while (j < b.length) { pushPart(parts, 'added', b[j]); j += 1; }
  return parts;
};

/** Proporción de palabras que se mantienen (0 a 1). */
export const similarity = (before: string, after: string): number => {
  const parts = diffWords(before, after);
  const count = (type: DiffPart['type']) =>
    parts.filter((p) => p.type === type).reduce((n, p) => n + p.text.split(' ').length, 0);
  const same = count('same');
  const total = same + Math.max(count('removed'), count('added'));
  return total === 0 ? 1 : same / total;
};

type Comparable = {
  cost?: number | null;
  attack?: number | null;
  type?: string | null;
  effect?: string | null;
};

const hasForce = (card: Comparable) => (card.type ?? '').toUpperCase() === 'ALIADO';

/** Qué cambió entre la versión antigua y el rework. */
export const changeKinds = (before: Comparable, after: Comparable): ChangeKind[] => {
  const kinds: ChangeKind[] = [];
  if ((before.cost ?? null) !== (after.cost ?? null)) kinds.push('Coste');
  if (hasForce(before) && hasForce(after) && (before.attack ?? null) !== (after.attack ?? null)) {
    kinds.push('Fuerza');
  }
  const textBefore = plainEffect(before.effect);
  const textAfter = plainEffect(after.effect);
  if (normalizeWord(textBefore) !== normalizeWord(textAfter)) {
    kinds.push(similarity(textBefore, textAfter) >= 0.85 ? 'Redacción' : 'Habilidad');
  }
  return kinds;
};
