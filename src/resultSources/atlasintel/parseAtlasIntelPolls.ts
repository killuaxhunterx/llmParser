export interface AtlasIntelPoll {
  id: number;
  pdfUrl: string;
  publishedAt: Date;
}

// Matches one poll object inside the window.__NUXT__ payload embedded in
// every /polls/* listing page. Fields are flat scalars (no nested braces),
// so a non-greedy [^{}]* between id/date/file is enough — no JS evaluation
// needed. See docs/research/atlasintel-distribution.md §3.
const POLL_OBJECT_PATTERN = /\{id:(\d+),[^{}]*?date:"([^"]+)",[^{}]*?file:"([^"]+)"[^{}]*?\}/g;

/**
 * Extracts poll stubs (id, PDF URL, publish date) from an AtlasIntel
 * /polls/* listing page's embedded window.__NUXT__ JSON payload. Pure: no
 * I/O. The TSE registro is not present in this payload — it only lives
 * inside the poll's own PDF (see extractAtlasIntelRegistros) — so this
 * function alone cannot produce a full ResultCandidate.
 */
export function parseAtlasIntelPolls(html: string): AtlasIntelPoll[] {
  const polls: AtlasIntelPoll[] = [];

  for (const match of html.matchAll(POLL_OBJECT_PATTERN)) {
    const [, id, date, file] = match;
    polls.push({
      id: Number(id),
      pdfUrl: `https://cdn.atlasintel.org/${file}`,
      publishedAt: new Date(date as string),
    });
  }

  return polls;
}
