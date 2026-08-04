import { parsePoder360Posts, type WpPost } from './parsePoder360Posts';
import type { ResultSourceAdapter } from '../resultCandidate';

const CATEGORY_ID = 209648; // "poder-pesquisas" — see docs/research/poder360-discovery.md

/**
 * Thin I/O wrapper: polls Poder360's WordPress REST API for posts in the
 * poder-pesquisas category published after the given timestamp. All parsing
 * lives in the pure parsePoder360Posts.
 */
export function createPoder360Adapter(): ResultSourceAdapter {
  return {
    sourceName: 'poder360',
    async discoverCandidates(after) {
      const url = new URL('https://www.poder360.com.br/wp-json/wp/v2/posts');
      url.searchParams.set('categories', String(CATEGORY_ID));
      url.searchParams.set('after', after.toISOString());
      url.searchParams.set('per_page', '50');
      url.searchParams.set('orderby', 'date');
      url.searchParams.set('order', 'asc');
      url.searchParams.set('_fields', 'id,date,link,content');

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Poder360 adapter: HTTP ${response.status} fetching ${url.toString()}`);
      }

      const posts = (await response.json()) as WpPost[];
      return parsePoder360Posts(posts);
    },
  };
}
