import { describe, expect, it } from 'vitest';
import { countLines, parseDeckList } from './importDeckList';

describe('parseDeckList', () => {
  it('reads the usual count formats', () => {
    const list = parseDeckList('3 Amón\n2x Ellil\nMidir x3\nHadas (2)\nRa Dios Solar');
    expect(list.main).toEqual([
      { name: 'Amón', count: 3 },
      { name: 'Ellil', count: 2 },
      { name: 'Midir', count: 3 },
      { name: 'Hadas', count: 2 },
      { name: 'Ra Dios Solar', count: 1 },
    ]);
    expect(list.side).toEqual([]);
  });

  it('sends cards after a sidedeck header to the sidedeck and skips type headers', () => {
    const list = parseDeckList('Aliados (5)\n3 Amón\n2 Ellil\n\nSidedeck:\n2 Hadas\n# nota\nMazo\n1 Amón');
    expect(list.main).toEqual([{ name: 'Amón', count: 4 }, { name: 'Ellil', count: 2 }]);
    expect(list.side).toEqual([{ name: 'Hadas', count: 2 }]);
    expect(countLines(list.main)).toBe(6);
  });

  it('ignores bullets and collector codes', () => {
    expect(parseDeckList('- 3 Amón [AHD-240]').main).toEqual([{ name: 'Amón', count: 3 }]);
  });
});
