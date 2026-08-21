import { joinQuaestRelatoriosToPdfCandidates, JOIN_WINDOW_MS, type QuaestMedia, type QuaestRelatorio } from './matchQuaestReportPdf';
import { parseQuaestPosts, type QuaestPost } from './parseQuaestPosts';
import type { ResultSourceAdapter } from '../resultCandidate';

const BASE_URL = 'https://quaest.com.br/wp-json/wp/v2';
const POST_CATEGORY_ID = 6; // "analises-de-pesquisas" — see docs/research/quaest-distribution.md §1

// A single WP collection page can't be assumed to cover a whole window — the
// Quaest categories/post types involved routinely exceed one page's worth of
// items (issue #8: 84 real relatorios exist since January against a
// per_page of 50). Pages through every endpoint via X-WP-TotalPages instead
// of trusting the first page alone.
async function fetchPaginatedJson<T>(buildUrl: (page: number) => URL, label: string): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const url = buildUrl(page);
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Quaest adapter: HTTP ${response.status} fetching ${label} ${url.toString()}`);
    }
    items.push(...((await response.json()) as T[]));

    totalPages = Number(response.headers.get('X-WP-TotalPages') ?? '1');
    page += 1;
  } while (page <= totalPages);

  return items;
}

function fetchPosts(after: Date): Promise<QuaestPost[]> {
  return fetchPaginatedJson<QuaestPost>((page) => {
    const url = new URL(`${BASE_URL}/posts`);
    url.searchParams.set('categories', String(POST_CATEGORY_ID));
    url.searchParams.set('after', after.toISOString());
    url.searchParams.set('per_page', '50');
    url.searchParams.set('page', String(page));
    url.searchParams.set('orderby', 'date');
    url.searchParams.set('order', 'asc');
    url.searchParams.set('_fields', 'id,date,link,title,content');
    return url;
  }, 'posts');
}

function fetchRelatorios(after: Date): Promise<QuaestRelatorio[]> {
  return fetchPaginatedJson<QuaestRelatorio>((page) => {
    const url = new URL(`${BASE_URL}/relatorios`);
    url.searchParams.set('after', after.toISOString());
    url.searchParams.set('per_page', '50');
    url.searchParams.set('page', String(page));
    url.searchParams.set('orderby', 'date');
    url.searchParams.set('order', 'asc');
    url.searchParams.set('_fields', 'id,date');
    return url;
  }, 'relatorios');
}

// The real report PDF is never the relatorio's featured_media (that's just
// its cover thumbnail) — it's a sibling attachment with the same post
// parent, only reachable via ?parent=, batched across all relatorio ids into
// as few requests as possible (issue #6). per_page is 100, not 50, since
// WP's REST API caps at 100 regardless — no point asking for less when a
// relatorio-heavy window can carry 2+ attachments per relatorio.
function fetchAttachments(relatorioIds: readonly number[]): Promise<QuaestMedia[]> {
  if (relatorioIds.length === 0) return Promise.resolve([]);

  return fetchPaginatedJson<QuaestMedia>((page) => {
    const url = new URL(`${BASE_URL}/media`);
    url.searchParams.set('parent', relatorioIds.join(','));
    url.searchParams.set('per_page', '100');
    url.searchParams.set('page', String(page));
    url.searchParams.set('_fields', 'id,post,source_url,mime_type');
    return url;
  }, 'media');
}

function warnSkipped<T>(items: readonly T[], format: (item: T) => string): void {
  for (const item of items) {
    console.warn(`Quaest adapter: ${format(item)} — skipped`);
  }
}

/**
 * Thin I/O wrapper: polls Quaest's own `analises-de-pesquisas` blog posts for
 * protocolos, and separately its `relatorios` custom post type + media
 * library for report PDFs — the two WordPress collections carry no shared id
 * (docs/research/quaest-distribution.md §2, issue #26). Relatorios are
 * fetched from a window that starts JOIN_WINDOW_DAYS before `after`, so a PDF
 * uploaded just before the incremental cursor is still visible as a join
 * candidate for a post right at the cursor's edge. All matching logic lives
 * in the pure parseQuaestPosts / matchQuaestReportPdf. A relatorio whose
 * attachments don't resolve to exactly one real PDF (issue #4 — some
 * attachments are images; issue #6 — the featured_media is only the cover,
 * never the report itself), and a post/state pairing that matchQuaestReportPdf
 * couldn't resolve to exactly one PDF (issue #5), are both dropped by their
 * respective pure functions and logged here.
 */
export function createQuaestAdapter(): ResultSourceAdapter {
  return {
    sourceName: 'quaest',
    async discoverCandidates(after) {
      const relatoriosAfter = new Date(after.getTime() - JOIN_WINDOW_MS);

      const [posts, relatorios] = await Promise.all([fetchPosts(after), fetchRelatorios(relatoriosAfter)]);
      const attachments = await fetchAttachments(relatorios.map((relatorio) => relatorio.id));

      const { candidates: pdfCandidates, rejected } = joinQuaestRelatoriosToPdfCandidates(relatorios, attachments);
      warnSkipped(rejected, (item) => `relatorio ${item.relatorioId} has ${item.pdfAttachmentCount} PDF attachments (expected exactly 1)`);

      const { candidates, unmatched } = parseQuaestPosts(posts, pdfCandidates);
      warnSkipped(unmatched, (item) => `post ${item.postId} state ${item.uf} has ${item.candidateCount} PDF candidates (expected exactly 1)`);

      return candidates;
    },
  };
}
