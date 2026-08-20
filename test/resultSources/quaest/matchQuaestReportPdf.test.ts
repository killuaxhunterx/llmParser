import { matchQuaestReportPdf, type QuaestPdfCandidate } from '../../../src/resultSources/quaest/matchQuaestReportPdf';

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
