import { parseIpsosIpecArticle } from './parseIpsosIpecArticle';
import { parseIpsosIpecSitemap } from './parseIpsosIpecSitemap';
import { parseIpsosIpecTopicListing } from './parseIpsosIpecTopicListing';
import type { ResultCandidate, ResultSourceAdapter } from '../resultCandidate';

const TOPIC_LISTING_URL = 'https://www.ipsos.com/pt-br/topic/eleicoes';

// Both pages of the current pt-br sitemap — see docs/research/ipec-distribution.md §3.
const SITEMAP_URLS = ['https://www.ipsos.com/pt-br/sitemap.xml?page=1', 'https://www.ipsos.com/pt-br/sitemap.xml?page=2'];

async function fetchText(url: string, label: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Ipsos-Ipec adapter: HTTP ${response.status} fetching ${label} ${url}`);
  }
  return response.text();
}

async function fetchArticleCandidates(url: string, publishedAt: Date): Promise<ResultCandidate[]> {
  const html = await fetchText(url, 'article');
  const article = parseIpsosIpecArticle(html);
  if (!article) return [];

  return article.protocolos.map((protocolo) => ({
    protocolo,
    pdfUrl: article.pdfUrl,
    sourceName: 'ipsos_ipec' as const,
    publishedAt,
  }));
}

/**
 * Thin I/O wrapper: cross-references Ipsos-Ipec's paginated XML sitemap
 * (lastmod-based incremental polling) against its /pt-br/topic/eleicoes
 * listing (which URLs are election-relevant, since the sitemap alone covers
 * the whole site) to find new articles, then fetches each to extract its PDF
 * link and registro(s). All structural parsing lives in the pure
 * parseIpsosIpecSitemap, parseIpsosIpecTopicListing, and parseIpsosIpecArticle.
 */
export function createIpsosIpecAdapter(): ResultSourceAdapter {
  return {
    sourceName: 'ipsos_ipec',
    async discoverCandidates(after) {
      const [topicHtml, ...sitemapXmls] = await Promise.all([
        fetchText(TOPIC_LISTING_URL, 'topic listing'),
        ...SITEMAP_URLS.map((url) => fetchText(url, 'sitemap')),
      ]);

      const topicUrls = new Set(parseIpsosIpecTopicListing(topicHtml));
      const sitemapEntries = sitemapXmls.flatMap((xml) => parseIpsosIpecSitemap(xml));

      const newArticles = sitemapEntries.filter(
        (entry) => topicUrls.has(entry.url) && entry.lastmod.getTime() > after.getTime(),
      );

      const candidateLists = await Promise.all(newArticles.map((entry) => fetchArticleCandidates(entry.url, entry.lastmod)));
      return candidateLists.flat();
    },
  };
}
