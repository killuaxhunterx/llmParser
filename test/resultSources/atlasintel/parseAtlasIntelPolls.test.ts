import { parseAtlasIntelPolls } from '../../../src/resultSources/atlasintel/parseAtlasIntelPolls';

// Modeled on the real window.__NUXT__ shape confirmed live 2026-08-02/03
// (docs/research/atlasintel-distribution.md §3): a flat JS object per poll,
// no nested braces, fields id/title/slug/description/date/file/filename/
// thumbnail/country/country_code in that order.
function nuxtPayload(polls: string): string {
  return (
    '<html><body><script>window.__NUXT__=(function(a){return {data:{polls:[' +
    polls +
    ']}}})();</script></body></html>'
  );
}

describe('parseAtlasIntelPolls', () => {
  it('extracts id, PDF URL, and publish date from a listing page payload', () => {
    const html = nuxtPayload(
      '{id:589,title:"Brazil: National",slug:"brazil-national-2026-07-29",description:"...",' +
        'date:"2026-07-29",file:"498dd172-4381-4192-977c-c4af9787434f.pdf",filename:"orig.pdf",' +
        'thumbnail:"thumb.jpg",country:"Brazil",country_code:"BR"}',
    );

    expect(parseAtlasIntelPolls(html)).toEqual([
      {
        id: 589,
        pdfUrl: 'https://cdn.atlasintel.org/498dd172-4381-4192-977c-c4af9787434f.pdf',
        publishedAt: new Date('2026-07-29'),
      },
    ]);
  });

  it('extracts every poll in a multi-item payload', () => {
    const html = nuxtPayload(
      '{id:588,title:"A",slug:"a",description:"d",date:"2026-07-21",file:"aaa.pdf",filename:"f",' +
        'thumbnail:"t",country:"Brazil",country_code:"BR"},' +
        '{id:590,title:"B",slug:"b",description:"d",date:"2026-07-31",file:"bbb.pdf",filename:"f",' +
        'thumbnail:"t",country:"Brazil",country_code:"BR"}',
    );

    const polls = parseAtlasIntelPolls(html);

    expect(polls.map((p) => p.id)).toEqual([588, 590]);
    expect(polls.map((p) => p.pdfUrl)).toEqual([
      'https://cdn.atlasintel.org/aaa.pdf',
      'https://cdn.atlasintel.org/bbb.pdf',
    ]);
  });

  it('returns nothing for a payload with no polls', () => {
    expect(parseAtlasIntelPolls(nuxtPayload(''))).toEqual([]);
  });
});
