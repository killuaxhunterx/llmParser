import type { ResultCandidate } from '../resultCandidate';

export interface WpPost {
  id: number;
  date: string;
  link: string;
  content: { rendered: string };
}

const PDF_URL_PATTERN = /href="(https:\/\/static\.poder360\.com\.br\/[^"]+?\.pdf)"/i;
const PROTOCOLO_PATTERN = /\b([A-Z]{2}-\d{5}\/\d{4})\b/g;

/**
 * Extracts result candidates from Poder360 WP-JSON posts. Pure: no I/O. Both
 * the PDF link and the TSE registro live as plain text inside
 * `content.rendered`, confirmed against live posts (2026-08-03) — a post
 * with a registro but no PDF link is a real, observed pattern and yields no
 * candidate, since there's nothing to feed the extraction step.
 */
export function parsePoder360Posts(posts: readonly WpPost[]): ResultCandidate[] {
  const candidates: ResultCandidate[] = [];

  for (const post of posts) {
    const html = post.content.rendered;
    const pdfMatch = PDF_URL_PATTERN.exec(html);
    if (!pdfMatch) continue;

    const protocolos = new Set([...html.matchAll(PROTOCOLO_PATTERN)].map((m) => m[1] as string));
    for (const protocolo of protocolos) {
      candidates.push({
        protocolo,
        pdfUrl: pdfMatch[1] as string,
        sourceName: 'poder360',
        publishedAt: new Date(post.date),
      });
    }
  }

  return candidates;
}

/**
 * Poder360's `poder-pesquisas` and PoderData's own category are polled
 * separately (issue #27) but a post cross-filed under both would otherwise
 * yield duplicate candidates. Keeps the first occurrence by WordPress post id.
 */
export function dedupeWpPostsById(posts: readonly WpPost[]): WpPost[] {
  const seen = new Set<number>();
  const deduped: WpPost[] = [];
  for (const post of posts) {
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    deduped.push(post);
  }
  return deduped;
}
