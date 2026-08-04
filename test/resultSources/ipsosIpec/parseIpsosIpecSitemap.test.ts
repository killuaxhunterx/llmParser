import { parseIpsosIpecSitemap } from '../../../src/resultSources/ipsosIpec/parseIpsosIpecSitemap';

describe('parseIpsosIpecSitemap', () => {
  it('extracts url/lastmod pairs from a urlset page', () => {
    // Modeled on the real sitemap page 1, docs/research/ipec-distribution.md §3
    // — lastmod for disputa-pelo-governo-do-ceara-2026 confirmed 2026-07-29T00:59Z.
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      '<url><loc>https://www.ipsos.com/pt-br/disputa-pelo-governo-do-ceara-2026</loc><lastmod>2026-07-29T00:59Z</lastmod></url>' +
      '<url><loc>https://www.ipsos.com/pt-br/lula-lidera-hoje-todos-os-cenarios-testados-para-eleicoes-de-2026</loc><lastmod>2025-12-10T14:22Z</lastmod></url>' +
      '</urlset>';

    expect(parseIpsosIpecSitemap(xml)).toEqual([
      { url: 'https://www.ipsos.com/pt-br/disputa-pelo-governo-do-ceara-2026', lastmod: new Date('2026-07-29T00:59Z') },
      {
        url: 'https://www.ipsos.com/pt-br/lula-lidera-hoje-todos-os-cenarios-testados-para-eleicoes-de-2026',
        lastmod: new Date('2025-12-10T14:22Z'),
      },
    ]);
  });

  it('skips a <url> entry missing loc or lastmod', () => {
    const xml = '<urlset><url><loc>https://www.ipsos.com/pt-br/no-lastmod</loc></url></urlset>';
    expect(parseIpsosIpecSitemap(xml)).toEqual([]);
  });

  it('returns nothing for an empty urlset', () => {
    expect(parseIpsosIpecSitemap('<urlset></urlset>')).toEqual([]);
  });
});
