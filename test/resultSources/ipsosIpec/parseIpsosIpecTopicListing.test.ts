import { parseIpsosIpecTopicListing } from '../../../src/resultSources/ipsosIpec/parseIpsosIpecTopicListing';

describe('parseIpsosIpecTopicListing', () => {
  it('extracts article URLs linked from the /topic/eleicoes listing page', () => {
    const html =
      '<div class="card"><a href="/pt-br/disputa-pelo-governo-do-ceara-2026">Ceará</a></div>' +
      '<div class="card"><a href="/pt-br/lula-lidera-hoje-todos-os-cenarios-testados-para-eleicoes-de-2026">Nacional</a></div>' +
      '<nav><a href="/pt-br/topic/eleicoes">Eleições</a></nav>';

    expect(parseIpsosIpecTopicListing(html)).toEqual([
      'https://www.ipsos.com/pt-br/disputa-pelo-governo-do-ceara-2026',
      'https://www.ipsos.com/pt-br/lula-lidera-hoje-todos-os-cenarios-testados-para-eleicoes-de-2026',
    ]);
  });

  it('dedupes repeated links to the same article', () => {
    const html = '<a href="/pt-br/disputa-pelo-governo-do-ceara-2026">Card</a><a href="/pt-br/disputa-pelo-governo-do-ceara-2026">Read more</a>';
    expect(parseIpsosIpecTopicListing(html)).toEqual(['https://www.ipsos.com/pt-br/disputa-pelo-governo-do-ceara-2026']);
  });

  it('returns nothing when no article links are present', () => {
    expect(parseIpsosIpecTopicListing('<html><body>no polls here</body></html>')).toEqual([]);
  });
});
