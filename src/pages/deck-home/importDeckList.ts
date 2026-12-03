/** One card line of an imported list. */
export interface ImportedLine {
  name: string;
  count: number;
}

export interface ImportedList {
  main: ImportedLine[];
  side: ImportedLine[];
}

export const IMPORT_STORAGE_KEY = 'myl_deck_import';

const SIDE_HEADER = /^(side\s*deck|sidedeck|side|mazo de cambio|banca)\s*:?\s*(\(\d+\))?$/i;
const MAIN_HEADER = /^(mazo|main|mazo principal|principal|deck)\s*:?\s*(\(\d+\))?$/i;
const TYPE_HEADER = /^(aliados?|talism[aá]n(es)?|t[oó]tems?|armas?|oros?)\s*:?\s*(\(\d+\))?$/i;

function parseLine(raw: string): ImportedLine | null {
  // Drop bullets and collector codes in brackets: "- 3 Amón [AHD-240]"
  const line = raw.replace(/^[-*•·]\s*/, '').replace(/\s*\[[^\]]*\]\s*$/, '').trim();
  if (!line) return null;
  let match = line.match(/^(\d{1,2})\s*[xX×]?\s+(.+)$/);
  if (match) return { count: Number(match[1]), name: match[2].trim() };
  match = line.match(/^[xX×](\d{1,2})\s+(.+)$/);
  if (match) return { count: Number(match[1]), name: match[2].trim() };
  match = line.match(/^(.+?)\s*[xX×]\s*(\d{1,2})$/);
  if (match) return { count: Number(match[2]), name: match[1].trim() };
  match = line.match(/^(.+?)\s*\((\d{1,2})\)$/);
  if (match) return { count: Number(match[2]), name: match[1].trim() };
  return { count: 1, name: line };
}

/**
 * Reads a pasted deck list. Accepts "3 Amón", "3x Amón", "Amón x3" or "Amón (3)",
 * one card per line; a "Sidedeck" line sends the following cards to the sidedeck.
 * Headers like "Aliados (17)" and comments starting with # or // are ignored.
 */
export function parseDeckList(text: string): ImportedList {
  const main = new Map<string, ImportedLine>();
  const side = new Map<string, ImportedLine>();
  let target = main;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    if (SIDE_HEADER.test(line)) { target = side; continue; }
    if (MAIN_HEADER.test(line)) { target = main; continue; }
    if (TYPE_HEADER.test(line)) continue;
    const parsed = parseLine(line);
    if (!parsed || parsed.count <= 0) continue;
    const key = parsed.name.toLowerCase();
    const existing = target.get(key);
    if (existing) existing.count += parsed.count;
    else target.set(key, { ...parsed });
  }

  return { main: [...main.values()], side: [...side.values()] };
}

export const countLines = (lines: ImportedLine[]) => lines.reduce((sum, line) => sum + line.count, 0);
