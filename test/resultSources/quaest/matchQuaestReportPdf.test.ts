import {
  isPdfMimeType,
  joinQuaestRelatoriosToPdfCandidates,
  matchQuaestReportPdf,
  type QuaestMedia,
  type QuaestPdfCandidate,
  type QuaestRelatorio,
} from '../../../src/resultSources/quaest/matchQuaestReportPdf';

function pdf(overrides: Partial<QuaestPdfCandidate> & { url: string }): QuaestPdfCandidate {
  return {
    uf: 'CE',
    publishedAt: new Date('2026-07-30T00:00:00Z'),
    ...overrides,
  };
}

describe('matchQuaestReportPdf', () => {
  const mention = { uf: 'CE', postPublishedAt: new Date('2026-07-29T09:15:00Z') };

  it('accepts the PDF when exactly one candidate qualifies (same UF, within the join window)', () => {
    const candidate = pdf({ url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf' });

    expect(matchQuaestReportPdf(mention, [candidate])).toBe(candidate);
  });

  it('refuses to match when zero candidates qualify', () => {
    expect(matchQuaestReportPdf(mention, [])).toBeNull();

    const wrongUf = pdf({ uf: 'GO', url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTGOIASJUL26.pdf' });
    expect(matchQuaestReportPdf(mention, [wrongUf])).toBeNull();

    const outsideWindow = pdf({
      url: 'https://quaest.com.br/wp-content/uploads/2026/06/GENIALQUAESTCEARAJUN26.pdf',
      publishedAt: new Date('2026-06-01T00:00:00Z'),
    });
    expect(matchQuaestReportPdf(mention, [outsideWindow])).toBeNull();
  });

  it('refuses to match — never guesses — when more than one candidate qualifies ambiguously', () => {
    const first = pdf({ url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26-v1.pdf' });
    const second = pdf({
      url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26-v2.pdf',
      publishedAt: new Date('2026-07-31T00:00:00Z'),
    });

    expect(matchQuaestReportPdf(mention, [first, second])).toBeNull();
  });

  it('accepts a candidate published a few days before the post, within the join window', () => {
    const candidate = pdf({
      url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf',
      publishedAt: new Date('2026-07-27T00:00:00Z'),
    });

    expect(matchQuaestReportPdf(mention, [candidate])).toBe(candidate);
  });
});

describe('isPdfMimeType', () => {
  it('accepts application/pdf', () => {
    expect(isPdfMimeType('application/pdf')).toBe(true);
  });

  it('rejects image mime types (issue #4 — Quaest relatorios media is sometimes a PNG/JPG, not a PDF)', () => {
    expect(isPdfMimeType('image/png')).toBe(false);
    expect(isPdfMimeType('image/jpeg')).toBe(false);
  });
});

describe('joinQuaestRelatoriosToPdfCandidates', () => {
  function relatorio(overrides: Partial<QuaestRelatorio> & { id: number; featured_media: number }): QuaestRelatorio {
    return { date: '2026-07-30T00:00:00', ...overrides };
  }

  function media(overrides: Partial<QuaestMedia> & { id: number; source_url: string }): QuaestMedia {
    return { mime_type: 'application/pdf', ...overrides };
  }

  it('builds a candidate from a relatorio whose media is a real PDF', () => {
    const relatorios = [relatorio({ id: 1, featured_media: 100 })];
    const mediaList = [media({ id: 100, source_url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf' })];

    const result = joinQuaestRelatoriosToPdfCandidates(relatorios, mediaList);

    expect(result.candidates).toEqual([
      {
        uf: 'CE',
        url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf',
        publishedAt: new Date('2026-07-30T00:00:00'),
      },
    ]);
    expect(result.rejected).toEqual([]);
  });

  it('rejects a relatorio whose media is an image, not a PDF (issue #4)', () => {
    const relatorios = [relatorio({ id: 2, featured_media: 200 })];
    const mediaList = [
      media({
        id: 200,
        source_url: 'https://quaest.com.br/wp-content/uploads/2026/07/Pesquisa-Genial-Quaest-Ceara-julho-2026.png',
        mime_type: 'image/png',
      }),
    ];

    const result = joinQuaestRelatoriosToPdfCandidates(relatorios, mediaList);

    expect(result.candidates).toEqual([]);
    expect(result.rejected).toEqual([{ relatorioId: 2, mediaId: 200, mimeType: 'image/png' }]);
  });

  it('skips a relatorio whose featured_media has no matching media item', () => {
    const relatorios = [relatorio({ id: 3, featured_media: 300 })];

    const result = joinQuaestRelatoriosToPdfCandidates(relatorios, []);

    expect(result.candidates).toEqual([]);
    expect(result.rejected).toEqual([]);
  });
});
