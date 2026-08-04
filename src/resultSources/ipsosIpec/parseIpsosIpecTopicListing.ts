const ARTICLE_LINK_PATTERN = /href="\/pt-br\/([a-z0-9-]+)"/g;

/**
 * Extracts the set of article URLs linked from ipsos.com/pt-br's
 * /topic/eleicoes listing page. Pure: no I/O. Used to narrow the site's
 * general sitemap down to election-relevant articles — see
 * docs/research/ipec-distribution.md §2/§3. Links to nested paths (e.g. the
 * listing page's own /pt-br/topic/eleicoes) don't match the flat-slug
 * pattern and are excluded.
 */
export function parseIpsosIpecTopicListing(html: string): string[] {
  const urls = new Set<string>();

  for (const match of html.matchAll(ARTICLE_LINK_PATTERN)) {
    urls.add(`https://www.ipsos.com/pt-br/${match[1]}`);
  }

  return [...urls];
}
