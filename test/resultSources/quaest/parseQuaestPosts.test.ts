import { parseQuaestPosts, type QuaestPost } from '../../../src/resultSources/quaest/parseQuaestPosts';
import type { QuaestPdfCandidate } from '../../../src/resultSources/quaest/matchQuaestReportPdf';

function post(overrides: { id: number; title: string; contentHtml: string; date?: string; link?: string }): QuaestPost {
  return {
    id: overrides.id,
    date: overrides.date ?? '2026-07-29T09:15:00',
    link: overrides.link ?? `https://quaest.com.br/post-${overrides.id}/`,
    title: { rendered: overrides.title },
    content: { rendered: overrides.contentHtml },
  };
}

function pdf(overrides: Partial<QuaestPdfCandidate> & { uf: string; url: string }): QuaestPdfCandidate {
  return {
    publishedAt: new Date('2026-07-29T00:00:00'),
    ...overrides,
  };
}

describe('parseQuaestPosts', () => {
  it('attaches every protocolo (including a bundled BR one) to the single state named in a single-state post', () => {
    const posts = [
      post({
        id: 1,
        title: 'Pesquisa Genial/Quaest: eleições no Ceará',
        contentHtml: '<p>registrada sob os protocolos CE-09277/2026, BR-03238/2026.</p>',
      }),
    ];
    const pdfs = [pdf({ uf: 'CE', url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf' })];

    const { candidates, unmatched } = parseQuaestPosts(posts, pdfs);

    expect(candidates).toEqual(
      expect.arrayContaining([
        {
          protocolo: 'CE-09277/2026',
          pdfUrl: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf',
          sourceName: 'quaest',
          publishedAt: new Date('2026-07-29T09:15:00'),
        },
        {
          protocolo: 'BR-03238/2026',
          pdfUrl: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf',
          sourceName: 'quaest',
          publishedAt: new Date('2026-07-29T09:15:00'),
        },
      ]),
    );
    expect(candidates).toHaveLength(2);
    expect(unmatched).toEqual([]);
  });

  it('in a multi-state post, only attaches protocolos whose own UF prefix matches the joined state — drops ambiguous BR protocolos', () => {
    // Real fixture shape, docs/research/quaest-distribution.md §4.
    const posts = [
      post({
        id: 2,
        title: 'Pesquisa Genial/Quaest: eleições no Rio Grande do Sul, Goiás e Ceará',
        contentHtml:
          '<p>protocolos: GO-01701/2026, BR-08063/2026, CE-09277/2026, BR-03238/2026, RS-04790/2026, BR-01871/2026.</p>',
      }),
    ];
    const pdfs = [
      pdf({ uf: 'GO', url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTGOIASJUL26.pdf' }),
      pdf({ uf: 'CE', url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf' }),
      pdf({ uf: 'RS', url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTRSJUL26.pdf' }),
    ];

    const { candidates, unmatched } = parseQuaestPosts(posts, pdfs);

    expect(candidates.map((c) => c.protocolo).sort()).toEqual(['CE-09277/2026', 'GO-01701/2026', 'RS-04790/2026']);
    expect(candidates.find((c) => c.protocolo === 'GO-01701/2026')?.pdfUrl).toBe(
      'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTGOIASJUL26.pdf',
    );
    expect(unmatched).toEqual([]);
  });

  it('skips a state within a multi-state post when its PDF join is ambiguous, but still yields the others, and reports the ambiguity (issue #5)', () => {
    const posts = [
      post({
        id: 3,
        title: 'Pesquisa Genial/Quaest: eleições em São Paulo e Bahia',
        contentHtml: '<p>protocolos: SP-04846/2026, BA-02331/2026.</p>',
      }),
    ];
    const pdfs = [
      // São Paulo: two candidates, ambiguous — no match.
      pdf({ uf: 'SP', url: 'https://quaest.com.br/wp-content/uploads/2026/07/v1.pdf' }),
      pdf({ uf: 'SP', url: 'https://quaest.com.br/wp-content/uploads/2026/07/v2.pdf' }),
      pdf({ uf: 'BA', url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTBAHIAJUL26.pdf' }),
    ];

    const { candidates, unmatched } = parseQuaestPosts(posts, pdfs);

    expect(candidates).toEqual([
      {
        protocolo: 'BA-02331/2026',
        pdfUrl: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTBAHIAJUL26.pdf',
        sourceName: 'quaest',
        publishedAt: new Date('2026-07-29T09:15:00'),
      },
    ]);
    expect(unmatched).toEqual([{ postId: 3, uf: 'SP', candidateCount: 2 }]);
  });

  it('reports a state with zero qualifying PDF candidates as unmatched (issue #5)', () => {
    const posts = [
      post({
        id: 7,
        title: 'Pesquisa Genial/Quaest: eleições no Ceará',
        contentHtml: '<p>protocolos: CE-09277/2026.</p>',
      }),
    ];

    const { candidates, unmatched } = parseQuaestPosts(posts, []);

    expect(candidates).toEqual([]);
    expect(unmatched).toEqual([{ postId: 7, uf: 'CE', candidateCount: 0 }]);
  });

  it('drops a stray protocolo whose UF does not match the single state named in the title (title parsing may have missed a second state)', () => {
    const posts = [
      post({
        id: 6,
        title: 'Pesquisa Genial/Quaest: eleições no Ceará',
        contentHtml: '<p>protocolos: CE-09277/2026, BR-03238/2026, GO-01701/2026.</p>',
      }),
    ];
    const pdfs = [pdf({ uf: 'CE', url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf' })];

    const { candidates } = parseQuaestPosts(posts, pdfs);

    expect(candidates.map((c) => c.protocolo).sort()).toEqual(['BR-03238/2026', 'CE-09277/2026']);
  });

  it('produces nothing for a post with no protocolo', () => {
    const posts = [post({ id: 4, title: 'Pesquisa Genial/Quaest: cenário nacional', contentHtml: '<p>sem registro.</p>' })];

    expect(parseQuaestPosts(posts, [])).toEqual({ candidates: [], unmatched: [] });
  });

  it('produces nothing for a post whose title names no state', () => {
    const posts = [
      post({ id: 5, title: 'Pesquisa Genial/Quaest: cenário nacional', contentHtml: '<p>BR-01871/2026.</p>' }),
    ];

    expect(parseQuaestPosts(posts, [pdf({ uf: 'CE', url: 'https://quaest.com.br/x.pdf' })])).toEqual({ candidates: [], unmatched: [] });
  });

  it('returns nothing for an empty post list', () => {
    expect(parseQuaestPosts([], [])).toEqual({ candidates: [], unmatched: [] });
  });
});
