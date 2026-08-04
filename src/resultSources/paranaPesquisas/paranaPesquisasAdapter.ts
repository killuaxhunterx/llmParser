import { parseParanaPesquisasPosts, type ParanaWpPost } from './parseParanaPesquisasPosts';
import type { ResultSourceAdapter } from '../resultCandidate';

const CATEGORY_ID = 6; // "pesquisas" — see docs/research/parana-pesquisas-distribution.md

/**
 * Thin I/O wrapper: polls Paraná Pesquisas' WordPress REST API for posts in
 * the pesquisas category published after the given timestamp. All parsing
 * lives in the pure parseParanaPesquisasPosts.
 */
export function createParanaPesquisasAdapter(): ResultSourceAdapter {
  return {
    sourceName: 'parana_pesquisas',
    async discoverCandidates(after) {
      const url = new URL('https://paranapesquisas.com.br/wp-json/wp/v2/posts');
      url.searchParams.set('categories', String(CATEGORY_ID));
      url.searchParams.set('after', after.toISOString());
      url.searchParams.set('per_page', '50');
      url.searchParams.set('orderby', 'date');
      url.searchParams.set('order', 'asc');
      url.searchParams.set('_fields', 'id,date,link,title,content');

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Paraná Pesquisas adapter: HTTP ${response.status} fetching ${url.toString()}`);
      }

      const posts = (await response.json()) as ParanaWpPost[];
      return parseParanaPesquisasPosts(posts);
    },
  };
}
