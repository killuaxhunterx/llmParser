import { resolveCanonicalSource } from '../../src/resultSources/resolveCanonicalSource';
import type { ResultCandidate } from '../../src/resultSources/resultCandidate';

function candidate(overrides: Partial<ResultCandidate> & Pick<ResultCandidate, 'sourceName'>): ResultCandidate {
  return {
    protocolo: 'BR-08602/2026',
    pdfUrl: 'https://example.com/x.pdf',
    publishedAt: new Date('2026-07-29'),
    ...overrides,
  };
}

describe('resolveCanonicalSource', () => {
  it('picks the native source as canonical when it arrives first (native, then poder360)', () => {
    const native = candidate({ sourceName: 'atlasintel', pdfUrl: 'https://cdn.atlasintel.org/a.pdf' });
    const poder360 = candidate({ sourceName: 'poder360', pdfUrl: 'https://static.poder360.com.br/a.pdf' });

    expect(resolveCanonicalSource(native, poder360)).toEqual({ canonical: native, crossCheck: poder360 });
  });

  it('picks the native source as canonical when it arrives second (poder360, then native)', () => {
    const native = candidate({ sourceName: 'atlasintel', pdfUrl: 'https://cdn.atlasintel.org/a.pdf' });
    const poder360 = candidate({ sourceName: 'poder360', pdfUrl: 'https://static.poder360.com.br/a.pdf' });

    expect(resolveCanonicalSource(poder360, native)).toEqual({ canonical: native, crossCheck: poder360 });
  });

  it.each(['atlasintel', 'parana_pesquisas', 'ipsos_ipec', 'quaest'] as const)(
    '%s wins over poder360 regardless of arrival order',
    (sourceName) => {
      const native = candidate({ sourceName });
      const poder360 = candidate({ sourceName: 'poder360' });

      expect(resolveCanonicalSource(native, poder360).canonical.sourceName).toBe(sourceName);
      expect(resolveCanonicalSource(poder360, native).canonical.sourceName).toBe(sourceName);
    },
  );

  it('keeps the first candidate when both are the same tier (deterministic tie-break)', () => {
    const first = candidate({ sourceName: 'poder360', pdfUrl: 'https://static.poder360.com.br/first.pdf' });
    const second = candidate({ sourceName: 'poder360', pdfUrl: 'https://static.poder360.com.br/second.pdf' });

    expect(resolveCanonicalSource(first, second)).toEqual({ canonical: first, crossCheck: second });
  });
});
