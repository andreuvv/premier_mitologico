import { TYPE_DISPLAY, type DeckGroups } from './deckViewerUtils';

/** The deck as plain text, in the format "Importar lista" reads back. */
export function deckListText(name: string, mainGroups: DeckGroups, mainKeys: string[], sideGroups: DeckGroups, sideKeys: string[]): string {
  const section = (groups: DeckGroups, keys: string[]) =>
    keys.flatMap((type) => [
      `# ${TYPE_DISPLAY[type] ?? type}`,
      ...groups[type].map(({ card, count }) => `${count} ${card.name}`),
    ]);
  const lines = [`// ${name}`, ...section(mainGroups, mainKeys)];
  if (sideKeys.length > 0) lines.push('', 'Sidedeck', ...section(sideGroups, sideKeys));
  return lines.join('\n');
}
