import type { ComponentPropsWithoutRef } from 'react';

export interface RulebookChild {
  id: string;
  title: string;
}

export interface RulebookGroup {
  id: string;
  title: string;
  icon?: string;
  children: RulebookChild[];
}

export interface RulebookEntry {
  groupId: string;
  childId: string | null;
  title: string;
}

/** Every section in reading order: a group, then its subsections. */
export function flattenRulebook(groups: RulebookGroup[]): RulebookEntry[] {
  return groups.flatMap((group) => [
    { groupId: group.id, childId: null, title: group.title },
    ...group.children.map((child) => ({ groupId: group.id, childId: child.id, title: child.title })),
  ]);
}

/** Markdown heading text without emoji, links or inline marks. */
function plainHeading(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/:\s*$/, '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .trim();
}

export function headingSlug(text: string): string {
  return plainHeading(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export interface RulebookHeading {
  id: string;
  title: string;
}

/** The document's main headings, for "En esta página": the top levels until there are at least two. */
export function extractHeadings(markdown: string): RulebookHeading[] {
  const all = [...markdown.replace(/```[\s\S]*?```/g, '').matchAll(/^(#{1,3})\s+(.+)$/gm)]
    .map((match) => ({ level: match[1].length, text: match[2] }));
  if (all.length === 0) return [];
  let depth = Math.min(...all.map((heading) => heading.level));
  while (depth < 3 && all.filter((heading) => heading.level <= depth).length < 2) depth += 1;
  return all
    .filter((heading) => heading.level <= depth)
    .map((heading) => ({ id: headingSlug(heading.text), title: plainHeading(heading.text) }))
    .filter((heading) => heading.id);
}

function childText(children: unknown): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(childText).join('');
  if (children && typeof children === 'object' && 'props' in children) {
    return childText((children as { props: { children?: unknown } }).props.children);
  }
  return '';
}

/** ReactMarkdown heading renderers that give each heading an id for the page's index. */
export const rulebookHeadingComponents = {
  h1: ({ children, ...props }: ComponentPropsWithoutRef<'h1'>) => <h1 id={headingSlug(childText(children))} {...props}>{children}</h1>,
  h2: ({ children, ...props }: ComponentPropsWithoutRef<'h2'>) => <h2 id={headingSlug(childText(children))} {...props}>{children}</h2>,
  h3: ({ children, ...props }: ComponentPropsWithoutRef<'h3'>) => <h3 id={headingSlug(childText(children))} {...props}>{children}</h3>,
};

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

export function updatedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `Actualizado el ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}
