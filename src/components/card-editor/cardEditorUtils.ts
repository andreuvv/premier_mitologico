export const CARD_TYPES: { value: string; label: string }[] = [
  { value: 'ALIADO', label: 'Aliado' },
  { value: 'TALISMAN', label: 'Talismán' },
  { value: 'TOTEM', label: 'Tótem' },
  { value: 'ARMA', label: 'Arma' },
  { value: 'ORO', label: 'Oro' },
];

export function stripHtml(value: string | undefined): string {
  if (!value) return '';
  return value
    .replace(/<\/p>\s*<p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Text from the form back to the catalog's HTML; untouched text keeps its original markup. */
export function textToHtml(text: string, original: string | undefined, italic = false): string | undefined {
  const clean = text.trim();
  if (!clean) return undefined;
  if (original && stripHtml(original) === clean) return original;
  return clean
    .split(/\n{2,}/)
    .map((paragraph) => {
      const body = escapeHtml(paragraph.trim()).replace(/\n/g, '<br>');
      return italic ? `<p><em>${body}</em></p>` : `<p>${body}</p>`;
    })
    .join('');
}

export function titleCase(value: string): string {
  const lower = value.toLowerCase().replace(/_/g, ' ');
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
