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

    expect(matchQuaestReportPdf(mention, [candidate])).toEqual({ matched: true, pdf: candidate });
  });

  it('refuses to match when zero candidates qualify (issue #5 — reports the candidate count for logging)', () => {
    expect(matchQuaestReportPdf(mention, [])).toEqual({ matched: false, candidateCount: 0 });

    const wrongUf = pdf({ uf: 'GO', url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTGOIASJUL26.pdf' });
    expect(matchQuaestReportPdf(mention, [wrongUf])).toEqual({ matched: false, candidateCount: 0 });

    const outsideWindow = pdf({
      url: 'https://quaest.com.br/wp-content/uploads/2026/06/GENIALQUAESTCEARAJUN26.pdf',
      publishedAt: new Date('2026-06-01T00:00:00Z'),
    });
    expect(matchQuaestReportPdf(mention, [outsideWindow])).toEqual({ matched: false, candidateCount: 0 });
  });

  it('refuses to match — never guesses — when more than one candidate qualifies ambiguously (issue #5 — reports the candidate count)', () => {
    const first = pdf({ url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26-v1.pdf' });
    const second = pdf({
      url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26-v2.pdf',
      publishedAt: new Date('2026-07-31T00:00:00Z'),
    });

    expect(matchQuaestReportPdf(mention, [first, second])).toEqual({ matched: false, candidateCount: 2 });
  });

  it('accepts a candidate published a few days before the post, within the join window', () => {
    const candidate = pdf({
      url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf',
      publishedAt: new Date('2026-07-27T00:00:00Z'),
    });

    expect(matchQuaestReportPdf(mention, [candidate])).toEqual({ matched: true, pdf: candidate });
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
  function relatorio(overrides: Partial<QuaestRelatorio> & { id: number }): QuaestRelatorio {
    return { date: '2026-07-30T00:00:00', ...overrides };
  }

  function media(overrides: Partial<QuaestMedia> & { id: number; post: number; source_url: string }): QuaestMedia {
    return { mime_type: 'application/pdf', ...overrides };
  }

  it('builds a candidate from a relatorio whose attachments include exactly one real PDF (issue #6 — alongside its cover image)', () => {
    const relatorios = [relatorio({ id: 4532 })];
    const mediaList = [
      media({ id: 4534, post: 4532, source_url: 'https://quaest.com.br/.../cover.png', mime_type: 'image/png' }),
      media({ id: 4533, post: 4532, source_url: 'https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf' }),
    ];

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

  it('rejects a relatorio whose attachments have no PDF at all', () => {
    const relatorios = [relatorio({ id: 2 })];
    const mediaList = [media({ id: 200, post: 2, source_url: 'https://quaest.com.br/.../cover.png', mime_type: 'image/png' })];

    const result = joinQuaestRelatoriosToPdfCandidates(relatorios, mediaList);

    expect(result.candidates).toEqual([]);
    expect(result.rejected).toEqual([{ relatorioId: 2, pdfAttachmentCount: 0 }]);
  });

  it('rejects a relatorio with more than one PDF attachment — never guesses which one is the real report', () => {
    const relatorios = [relatorio({ id: 3 })];
    const mediaList = [
      media({ id: 301, post: 3, source_url: 'https://quaest.com.br/.../v1.pdf' }),
      media({ id: 302, post: 3, source_url: 'https://quaest.com.br/.../v2.pdf' }),
    ];

    const result = joinQuaestRelatoriosToPdfCandidates(relatorios, mediaList);

    expect(result.candidates).toEqual([]);
    expect(result.rejected).toEqual([{ relatorioId: 3, pdfAttachmentCount: 2 }]);
  });

  it('rejects a relatorio with no attachments at all', () => {
    const relatorios = [relatorio({ id: 4 })];

    const result = joinQuaestRelatoriosToPdfCandidates(relatorios, []);

    expect(result.candidates).toEqual([]);
    expect(result.rejected).toEqual([{ relatorioId: 4, pdfAttachmentCount: 0 }]);
  });
});
