import { fetchPaginatedWpJson } from '../fetchPaginatedWpJson';
import { dedupeWpPostsById, parsePoder360Posts, type WpPost } from './parsePoder360Posts';
import type { ResultSourceAdapter } from '../resultCandidate';

const PODER_PESQUISAS_CATEGORY_ID = 209648; // "poder-pesquisas" — see docs/research/poder360-discovery.md
const PODERDATA_CATEGORY_ID = 48035; // PoderData's own category — safety net for the rare post not cross-filed under poder-pesquisas, see issue #27

// per_page hardcoded to 50 with no pagination used to silently truncate to
// the oldest 50 posts in a window (issue #9 — poder-pesquisas alone carried
// 151 posts across 4 pages in a 3-week span during the election crunch,
// same bug class already fixed for Quaest's own endpoints, see issue #8).
function fetchPosts(categoryId: number, after: Date): Promise<WpPost[]> {
  return fetchPaginatedWpJson<WpPost>((page) => {
    const url = new URL('https://www.poder360.com.br/wp-json/wp/v2/posts');
    url.searchParams.set('categories', String(categoryId));
    url.searchParams.set('after', after.toISOString());
    url.searchParams.set('per_page', '50');
    url.searchParams.set('page', String(page));
    url.searchParams.set('orderby', 'date');
    url.searchParams.set('order', 'asc');
    url.searchParams.set('_fields', 'id,date,link,content');
    return url;
  }, `Poder360 posts (category ${categoryId})`);
}

/**
 * Thin I/O wrapper: polls Poder360's WordPress REST API for posts in both the
 * poder-pesquisas and poderdata categories published after the given
 * timestamp. Posts cross-filed under both are deduplicated by WordPress post
 * id before parsing. All parsing lives in the pure parsePoder360Posts.
 */
export function createPoder360Adapter(): ResultSourceAdapter {
  return {
    sourceName: 'poder360',
    async discoverCandidates(after) {
      const [poderPesquisas, poderdata] = await Promise.all([
        fetchPosts(PODER_PESQUISAS_CATEGORY_ID, after),
        fetchPosts(PODERDATA_CATEGORY_ID, after),
      ]);

      const posts = dedupeWpPostsById([...poderPesquisas, ...poderdata]);
      return parsePoder360Posts(posts);
    },
  };
}
