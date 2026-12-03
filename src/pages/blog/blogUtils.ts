import type { BlogPost } from '../../types';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

/** "2026-02-27" → "27 feb 2026". */
export function shortBlogDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

/** Minutes to read the post at ~200 words a minute, never less than 1. */
export function readingMinutes(post: BlogPost): number {
  const words = post.content.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

const MONTH_NAMES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** True for tags that only date a post (a year or a month), which make poor filters. */
function isDateTag(tag: string): boolean {
  return /^\d{4}$/.test(tag) || MONTH_NAMES.includes(tag.toLowerCase());
}

/** The tags worth filtering by, most used first. */
export function blogTags(posts: BlogPost[]): string[] {
  const counts = new Map<string, number>();
  posts.forEach((post) => post.tags.filter((tag) => !isDateTag(tag)).forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([tag]) => tag);
}
