export interface IpsosIpecSitemapEntry {
  url: string;
  lastmod: Date;
}

const URL_BLOCK_PATTERN = /<url>([\s\S]*?)<\/url>/g;
const LOC_PATTERN = /<loc>([^<]+)<\/loc>/;
const LASTMOD_PATTERN = /<lastmod>([^<]+)<\/lastmod>/;

/**
 * Extracts {url, lastmod} pairs from one page of ipsos.com/pt-br's paginated
 * XML sitemap. Pure: no I/O. lastmod is the incremental-polling watermark —
 * see docs/research/ipec-distribution.md §3, confirmed accurate against a
 * known real publication date.
 */
export function parseIpsosIpecSitemap(xml: string): IpsosIpecSitemapEntry[] {
  const entries: IpsosIpecSitemapEntry[] = [];

  for (const blockMatch of xml.matchAll(URL_BLOCK_PATTERN)) {
    const block = blockMatch[1] ?? '';
    const loc = LOC_PATTERN.exec(block)?.[1];
    const lastmod = LASTMOD_PATTERN.exec(block)?.[1];
    if (!loc || !lastmod) continue;

    entries.push({ url: loc.trim(), lastmod: new Date(lastmod.trim()) });
  }

  return entries;
}
