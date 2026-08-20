import { createQuaestAdapter } from '../../../src/resultSources/quaest/quaestAdapter';

// This is the one adapter test in the repo — every other adapter (poder360,
// atlasintel, paranaPesquisas, ipsosIpec) is left untested and verified
// manually against the live API instead, since they're thin I/O wrappers
// with no logic of their own. This adapter is the exception: issue #4's
// acceptance criteria explicitly requires coverage of the console.warn it
// fires when discarding non-PDF media, a behavior that lives only here, not
// in any of the pure functions it calls.
function jsonResponse(body: unknown): Response {
  return { ok: true, json: async () => body } as Response;
}

describe('createQuaestAdapter', () => {
  it('discards a non-PDF relatorio media item, warns about it, and never surfaces it as a candidate', async () => {
    const posts = [
      {
        id: 501,
        date: '2026-07-30T12:00:00',
        link: 'https://quaest.com.br/pesquisa-genial-quaest-ceara/',
        title: { rendered: 'Genial/Quaest: intenção de voto no Ceará' },
        content: { rendered: '<p>O estudo está registrado sob o número CE-01234/2026.</p>' },
      },
    ];
    const relatorios = [
      { id: 601, date: '2026-07-29T00:00:00', featured_media: 701 },
      { id: 602, date: '2026-07-29T00:00:00', featured_media: 702 },
    ];
    const media = [
      {
        id: 701,
        source_url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf',
        mime_type: 'application/pdf',
      },
      {
        id: 702,
        source_url: 'https://quaest.com.br/wp-content/uploads/2026/07/Pesquisa-Genial-Quaest-Ceara-julho-2026.png',
        mime_type: 'image/png',
      },
    ];

    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = input.toString();
      if (url.includes('/posts')) return jsonResponse(posts);
      if (url.includes('/relatorios')) return jsonResponse(relatorios);
      if (url.includes('/media')) return jsonResponse(media);
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const candidates = await createQuaestAdapter().discoverCandidates(new Date('2026-07-28T00:00:00Z'));

    expect(candidates).toEqual([
      {
        protocolo: 'CE-01234/2026',
        pdfUrl: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf',
        sourceName: 'quaest',
        publishedAt: new Date('2026-07-30T12:00:00'),
      },
    ]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('relatorio 602 media 702 is not a PDF (mime type image/png)'));

    fetchSpy.mockRestore();
    warnSpy.mockRestore();
  });
});
