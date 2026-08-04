import type { ResultCandidate } from '../resultCandidate';

export interface ParanaWpPost {
  id: number;
  date: string;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
}

// Every 2026 title states the registro directly, e.g. "...Registro TSE n.º
// PR-01166/2026...". See docs/research/parana-pesquisas-distribution.md §3.
const TITLE_PROTOCOLO_PATTERN = /registro\s+tse\s+n\.?\s*[ºo]\s*([A-Z]{2}-\d{5}\/\d{4})/i;

// Each article embeds two PDFs: the results deck, and a saved printout of
// the TSE's own registration-lookup page (filename contains "RegistroTSE").
// Only the former is useful for quesito extraction. See §7.
const PDF_LINK_PATTERN = /href="(https:\/\/paranapesquisas\.com\.br\/wp-content\/uploads\/[^"]+?\.pdf)"/gi;

/**
 * Extracts result candidates from Paraná Pesquisas WP-JSON posts in the
 * `pesquisas` category. Pure: no I/O. The protocolo is read straight from
 * the post title rather than the body, the strongest join-key placement of
 * any result source researched — a title without the "Registro TSE n.º"
 * phrase (e.g. a non-electoral opinion poll sharing the same category)
 * yields no candidate.
 */
export function parseParanaPesquisasPosts(posts: readonly ParanaWpPost[]): ResultCandidate[] {
  const candidates: ResultCandidate[] = [];

  for (const post of posts) {
    const titleMatch = TITLE_PROTOCOLO_PATTERN.exec(post.title.rendered);
    if (!titleMatch) continue;

    const pdfLinks = [...post.content.rendered.matchAll(PDF_LINK_PATTERN)].map((m) => m[1] as string);
    const resultsPdfUrl = pdfLinks.find((url) => !/registrotse/i.test(url));
    if (!resultsPdfUrl) continue;

    candidates.push({
      protocolo: titleMatch[1] as string,
      pdfUrl: resultsPdfUrl,
      sourceName: 'parana_pesquisas',
      publishedAt: new Date(post.date),
    });
  }

  return candidates;
}
