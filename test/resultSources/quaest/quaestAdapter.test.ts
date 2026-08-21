import { createQuaestAdapter } from '../../../src/resultSources/quaest/quaestAdapter';

// This is the one adapter test in the repo — every other adapter (poder360,
// atlasintel, paranaPesquisas, ipsosIpec) is left untested and verified
// manually against the live API instead, since they're thin I/O wrappers
// with no logic of their own. This adapter is the exception: issue #4's
// acceptance criteria explicitly requires coverage of the console.warn it
// fires when discarding a relatorio with no reliable PDF, a behavior that
// lives only here, not in any of the pure functions it calls.
function jsonResponse(body: unknown, headers: Record<string, string> = {}): Response {
  return { ok: true, json: async () => body, headers: new Headers(headers) } as Response;
}

describe('createQuaestAdapter', () => {
  it('finds the PDF among a relatorio\'s attachments (issue #6), discards a relatorio with no or ambiguous PDF attachments, warns for each, and never surfaces them as candidates', async () => {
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
      { id: 601, date: '2026-07-29T00:00:00' },
      { id: 602, date: '2026-07-29T00:00:00' },
      { id: 603, date: '2026-07-29T00:00:00' },
    ];
    const media = [
      // relatorio 601: cover image + the real PDF attachment (issue #6)
      { id: 701, post: 601, source_url: 'https://quaest.com.br/.../cover-ceara.png', mime_type: 'image/png' },
      {
        id: 702,
        post: 601,
        source_url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf',
        mime_type: 'application/pdf',
      },
      // relatorio 602: only a cover image, no PDF attachment at all
      { id: 703, post: 602, source_url: 'https://quaest.com.br/.../cover-outro.png', mime_type: 'image/png' },
      // relatorio 603: two PDF attachments — ambiguous, never guess which is the real report
      { id: 704, post: 603, source_url: 'https://quaest.com.br/.../v1.pdf', mime_type: 'application/pdf' },
      { id: 705, post: 603, source_url: 'https://quaest.com.br/.../v2.pdf', mime_type: 'application/pdf' },
    ];

    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = input.toString();
      if (url.includes('/posts')) return jsonResponse(posts);
      if (url.includes('/relatorios')) return jsonResponse(relatorios);
      if (url.includes('/media')) return jsonResponse(media, { 'X-WP-TotalPages': '1' });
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
    expect(warnSpy).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('relatorio 602 has 0 PDF attachments (expected exactly 1)'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('relatorio 603 has 2 PDF attachments (expected exactly 1)'));

    fetchSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it('paginates through /media when a relatorio-heavy window has more attachments than fit on one page', async () => {
    const posts: unknown[] = [];
    const relatorios = [{ id: 801, date: '2026-07-29T00:00:00' }];
    const page1 = [{ id: 901, post: 801, source_url: 'https://quaest.com.br/.../cover.png', mime_type: 'image/png' }];
    const page2 = [
      { id: 902, post: 801, source_url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTJUL26.pdf', mime_type: 'application/pdf' },
    ];

    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = input.toString();
      if (url.includes('/posts')) return jsonResponse(posts);
      if (url.includes('/relatorios')) return jsonResponse(relatorios);
      if (url.includes('/media')) {
        const page = new URL(url).searchParams.get('page') ?? '1';
        return jsonResponse(page === '2' ? page2 : page1, { 'X-WP-TotalPages': '2' });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    await createQuaestAdapter().discoverCandidates(new Date('2026-07-28T00:00:00Z'));

    const mediaCalls = fetchSpy.mock.calls.map((call) => call[0]!.toString()).filter((url) => url.includes('/media'));
    expect(mediaCalls).toHaveLength(2);
    expect(mediaCalls[0]).toContain('page=1');
    expect(mediaCalls[1]).toContain('page=2');

    fetchSpy.mockRestore();
  });

  it('warns when a post names a state with no qualifying PDF join, without surfacing it as a candidate (issue #5)', async () => {
    const posts = [
      {
        id: 502,
        date: '2026-07-30T12:00:00',
        link: 'https://quaest.com.br/pesquisa-genial-quaest-pernambuco/',
        title: { rendered: 'Genial/Quaest: intenção de voto em Pernambuco' },
        content: { rendered: '<p>O estudo está registrado sob o número PE-05678/2026.</p>' },
      },
    ];
    // No relatorio at all for the window — Pernambuco has zero qualifying PDF candidates.
    const relatorios: unknown[] = [];
    const media: unknown[] = [];

    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = input.toString();
      if (url.includes('/posts')) return jsonResponse(posts);
      if (url.includes('/relatorios')) return jsonResponse(relatorios);
      if (url.includes('/media')) return jsonResponse(media, { 'X-WP-TotalPages': '1' });
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const candidates = await createQuaestAdapter().discoverCandidates(new Date('2026-07-28T00:00:00Z'));

    expect(candidates).toEqual([]);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('post 502'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('PE'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('0 PDF candidates (expected exactly 1)'));

    fetchSpy.mockRestore();
    warnSpy.mockRestore();
  });
});
