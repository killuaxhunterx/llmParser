import { dedupeWpPostsById, parsePoder360Posts, type WpPost } from '../../../src/resultSources/poder360/parsePoder360Posts';

function post(overrides: Partial<WpPost> & { id: number; contentHtml: string }): WpPost {
  return {
    id: overrides.id,
    date: overrides.date ?? '2026-08-03T18:22:58',
    link: overrides.link ?? `https://www.poder360.com.br/poder-pesquisas/post-${overrides.id}/`,
    content: { rendered: overrides.contentHtml },
  };
}

describe('parsePoder360Posts', () => {
  it('extracts a candidate when the post has both a PDF link and a registro', () => {
    // Modeled on a real post (id 2516119, fetched 2026-08-03): PDF hosted on
    // static.poder360.com.br, registro stated in prose elsewhere in the body.
    const html =
      '<p>Levantamento divulgado nesta 2ª feira mostra...</p>' +
      '<p><a href="https://static.poder360.com.br/uploads/2026/08/PrefabEstadualImprensa2026.pdf" target="_blank" rel="noopener">baixe aqui</a></p>' +
      '<p>O estudo está registrado no Tribunal Superior Eleitoral (TSE) sob o número RJ-02770/2026. A pesquisa custou R$ 25.000.</p>';

    const candidates = parsePoder360Posts([post({ id: 2516119, contentHtml: html })]);

    expect(candidates).toEqual([
      {
        protocolo: 'RJ-02770/2026',
        pdfUrl: 'https://static.poder360.com.br/uploads/2026/08/PrefabEstadualImprensa2026.pdf',
        sourceName: 'poder360',
        publishedAt: new Date('2026-08-03T18:22:58'),
      },
    ]);
  });

  it('produces no candidate when the post has a registro but no PDF link (a documented real pattern)', () => {
    // Modeled on a real post (id 2516226, fetched 2026-08-03): registro
    // mentioned in prose, no PDF anywhere in the body.
    const html =
      '<p>Benedita da Silva lidera a disputa pelo Senado no Rio de Janeiro...</p>' +
      '<p>O estudo está registrado no Tribunal Superior Eleitoral (TSE) sob o número RJ-02770/2026.</p>';

    const candidates = parsePoder360Posts([post({ id: 2516226, contentHtml: html })]);

    expect(candidates).toEqual([]);
  });

  it('produces one candidate per distinct registro when a single article/PDF covers more than one', () => {
    const html =
      '<p><a href="https://static.poder360.com.br/uploads/2026/07/parana-pesquisas-SP-29jul2026.pdf">baixe aqui</a></p>' +
      '<p>registrado sob os números SP-04624/2026 e BR-06481/2026.</p>';

    const candidates = parsePoder360Posts([post({ id: 42, contentHtml: html })]);

    expect(candidates).toHaveLength(2);
    expect(candidates.map((c) => c.protocolo).sort()).toEqual(['BR-06481/2026', 'SP-04624/2026']);
    expect(candidates.every((c) => c.pdfUrl === 'https://static.poder360.com.br/uploads/2026/07/parana-pesquisas-SP-29jul2026.pdf')).toBe(
      true,
    );
  });

  it('returns nothing for an empty post list', () => {
    expect(parsePoder360Posts([])).toEqual([]);
  });
});

describe('dedupeWpPostsById', () => {
  it('keeps a single copy of a post present in both categories (issue #27)', () => {
    const shared = post({ id: 2516119, contentHtml: '<p>shared</p>' });
    const posts = [shared, post({ id: 2516226, contentHtml: '<p>only in one category</p>' }), shared];

    const deduped = dedupeWpPostsById(posts);

    expect(deduped).toHaveLength(2);
    expect(deduped.map((p) => p.id).sort()).toEqual([2516119, 2516226]);
  });

  it('returns nothing for an empty post list', () => {
    expect(dedupeWpPostsById([])).toEqual([]);
  });
});
