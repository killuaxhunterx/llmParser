import { JOIN_WINDOW_MS, type QuaestPdfCandidate } from './matchQuaestReportPdf';
import { parseQuaestPosts, type QuaestPost } from './parseQuaestPosts';
import { extractQuaestUfFromPdfUrl } from './quaestUfAliases';
import type { ResultSourceAdapter } from '../resultCandidate';

const BASE_URL = 'https://quaest.com.br/wp-json/wp/v2';
const POST_CATEGORY_ID = 6; // "analises-de-pesquisas" — see docs/research/quaest-distribution.md §1

interface QuaestRelatorio {
  id: number;
  date: string;
  featured_media: number;
}

interface QuaestMedia {
  id: number;
  source_url: string;
}

async function fetchJson<T>(url: URL, label: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Quaest adapter: HTTP ${response.status} fetching ${label} ${url.toString()}`);
  }
  return (await response.json()) as T;
}

async function fetchPosts(after: Date): Promise<QuaestPost[]> {
  const url = new URL(`${BASE_URL}/posts`);
  url.searchParams.set('categories', String(POST_CATEGORY_ID));
  url.searchParams.set('after', after.toISOString());
  url.searchParams.set('per_page', '50');
  url.searchParams.set('orderby', 'date');
  url.searchParams.set('order', 'asc');
  url.searchParams.set('_fields', 'id,date,link,title,content');
  return fetchJson<QuaestPost[]>(url, 'posts');
}

async function fetchRelatorios(after: Date): Promise<QuaestRelatorio[]> {
  const url = new URL(`${BASE_URL}/relatorios`);
  url.searchParams.set('after', after.toISOString());
  url.searchParams.set('per_page', '50');
  url.searchParams.set('orderby', 'date');
  url.searchParams.set('order', 'asc');
  url.searchParams.set('_fields', 'id,date,featured_media');
  return fetchJson<QuaestRelatorio[]>(url, 'relatorios');
}

async function fetchMedia(ids: readonly number[]): Promise<QuaestMedia[]> {
  if (ids.length === 0) return [];
  const url = new URL(`${BASE_URL}/media`);
  url.searchParams.set('include', ids.join(','));
  url.searchParams.set('per_page', String(ids.length));
  url.searchParams.set('_fields', 'id,source_url');
  return fetchJson<QuaestMedia[]>(url, 'media');
}

/**
 * Thin I/O wrapper: polls Quaest's own `analises-de-pesquisas` blog posts for
 * protocolos, and separately its `relatorios` custom post type + media
 * library for report PDFs — the two WordPress collections carry no shared id
 * (docs/research/quaest-distribution.md §2, issue #26). Relatorios are
 * fetched from a window that starts JOIN_WINDOW_DAYS before `after`, so a PDF
 * uploaded just before the incremental cursor is still visible as a join
 * candidate for a post right at the cursor's edge. All matching logic lives
 * in the pure parseQuaestPosts / matchQuaestReportPdf.
 */
export function createQuaestAdapter(): ResultSourceAdapter {
  return {
    sourceName: 'quaest',
    async discoverCandidates(after) {
      const relatoriosAfter = new Date(after.getTime() - JOIN_WINDOW_MS);

      const [posts, relatorios] = await Promise.all([fetchPosts(after), fetchRelatorios(relatoriosAfter)]);
      const media = await fetchMedia(relatorios.map((relatorio) => relatorio.featured_media));
      const mediaById = new Map(media.map((item) => [item.id, item]));

      const pdfCandidates: QuaestPdfCandidate[] = [];
      for (const relatorio of relatorios) {
        const mediaItem = mediaById.get(relatorio.featured_media);
        if (!mediaItem) continue;
        pdfCandidates.push({
          uf: extractQuaestUfFromPdfUrl(mediaItem.source_url),
          url: mediaItem.source_url,
          publishedAt: new Date(relatorio.date),
        });
      }

      return parseQuaestPosts(posts, pdfCandidates);
    },
  };
}
