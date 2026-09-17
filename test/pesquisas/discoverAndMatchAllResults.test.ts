import { discoverAndMatchAllResults } from '../../src/pesquisas/discoverAndMatchAllResults';
import type { PesquisasStore, PendingPesquisa } from '../../src/pesquisas/pesquisasStore';
import type { FonteResultado } from '../../src/pesquisas/pesquisa.entity';
import type { ResultCandidate, ResultSourceAdapter } from '../../src/resultSources/resultCandidate';

function fakeStore(
  pending: PendingPesquisa[],
): PesquisasStore & { matched: Array<[string, string, string, Date | undefined]> } {
  const matched: Array<[string, string, string, Date | undefined]> = [];
  return {
    matched,
    knownProtocolos: jest.fn(),
    upsertRegistrations: jest.fn(),
    findPendingResult: jest.fn().mockResolvedValue(pending),
    markMatched: jest.fn(async (protocolo, fonte, pdfUrl, dataDivulgacao) => {
      matched.push([protocolo, fonte, pdfUrl, dataDivulgacao]);
    }),
    findByProtocolo: jest.fn(),
    findMany: jest.fn(),
    findMissingDataDivulgacao: jest.fn(),
    setDataDivulgacao: jest.fn(),
    findRetryable: jest.fn(),
    markFailed: jest.fn(),
    findFailed: jest.fn(),
    retryFailed: jest.fn(),
  };
}

function fakeAdapter(sourceName: FonteResultado, candidates: ResultCandidate[]): ResultSourceAdapter {
  return {
    sourceName,
    discoverCandidates: jest.fn().mockResolvedValue(candidates),
  };
}

describe('discoverAndMatchAllResults', () => {
  const after = new Date('2026-08-01T00:00:00Z');

  it('matches candidates from multiple adapters that each cover a different pesquisa', async () => {
    const store = fakeStore([
      { id: 1, protocolo: 'BR086022026' },
      { id: 2, protocolo: 'PR011662026' },
    ]);
    const atlasIntel = fakeAdapter('atlasintel', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://cdn.atlasintel.org/x.pdf', sourceName: 'atlasintel', publishedAt: after },
    ]);
    const parana = fakeAdapter('parana_pesquisas', [
      {
        protocolo: 'PR-01166/2026',
        pdfUrl: 'https://paranapesquisas.com.br/wp-content/uploads/PR.pdf',
        sourceName: 'parana_pesquisas',
        publishedAt: after,
      },
    ]);

    const matchedCount = await discoverAndMatchAllResults(store, [atlasIntel, parana], after);

    expect(matchedCount).toBe(2);
    expect(store.matched.sort()).toEqual(
      [
        ['BR086022026', 'atlasintel', 'https://cdn.atlasintel.org/x.pdf', after],
        ['PR011662026', 'parana_pesquisas', 'https://paranapesquisas.com.br/wp-content/uploads/PR.pdf', after],
      ].sort(),
    );
  });

  it('passes candidate.publishedAt through to markMatched as dataDivulgacao', async () => {
    const publishedAt = new Date('2026-07-15T12:00:00Z');
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }]);
    const adapter = fakeAdapter('atlasintel', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://cdn.atlasintel.org/x.pdf', sourceName: 'atlasintel', publishedAt },
    ]);

    await discoverAndMatchAllResults(store, [adapter], after);

    expect(store.markMatched).toHaveBeenCalledWith('BR086022026', 'atlasintel', 'https://cdn.atlasintel.org/x.pdf', publishedAt);
  });

  it('keeps the native source canonical when poder360 discovers the same protocolo first (native adapter listed after)', async () => {
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }]);
    const poder360 = fakeAdapter('poder360', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://static.poder360.com.br/mirror.pdf', sourceName: 'poder360', publishedAt: after },
    ]);
    const atlasIntel = fakeAdapter('atlasintel', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://cdn.atlasintel.org/native.pdf', sourceName: 'atlasintel', publishedAt: after },
    ]);

    const matchedCount = await discoverAndMatchAllResults(store, [poder360, atlasIntel], after);

    expect(matchedCount).toBe(1);
    expect(store.matched).toEqual([['BR086022026', 'atlasintel', 'https://cdn.atlasintel.org/native.pdf', after]]);
  });

  it('keeps the native source canonical when it discovers the same protocolo first (poder360 adapter listed after)', async () => {
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }]);
    const atlasIntel = fakeAdapter('atlasintel', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://cdn.atlasintel.org/native.pdf', sourceName: 'atlasintel', publishedAt: after },
    ]);
    const poder360 = fakeAdapter('poder360', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://static.poder360.com.br/mirror.pdf', sourceName: 'poder360', publishedAt: after },
    ]);

    const matchedCount = await discoverAndMatchAllResults(store, [atlasIntel, poder360], after);

    expect(matchedCount).toBe(1);
    expect(store.matched).toEqual([['BR086022026', 'atlasintel', 'https://cdn.atlasintel.org/native.pdf', after]]);
  });

  it('logs the losing candidate as a cross-check rather than silently dropping it', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }]);
    const poder360 = fakeAdapter('poder360', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://static.poder360.com.br/mirror.pdf', sourceName: 'poder360', publishedAt: after },
    ]);
    const atlasIntel = fakeAdapter('atlasintel', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://cdn.atlasintel.org/native.pdf', sourceName: 'atlasintel', publishedAt: after },
    ]);

    await discoverAndMatchAllResults(store, [atlasIntel, poder360], after);

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('also reported by poder360'));
    logSpy.mockRestore();
  });

  it('discards a candidate that matches no pending pesquisa, without persisting it', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }]);
    const adapter = fakeAdapter('ipsos_ipec', [
      { protocolo: 'SP-01234/2026', pdfUrl: 'https://www.ipsos.com/sites/default/files/x.pdf', sourceName: 'ipsos_ipec', publishedAt: after },
    ]);

    const matchedCount = await discoverAndMatchAllResults(store, [adapter], after);

    expect(matchedCount).toBe(0);
    expect(store.markMatched).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('SP-01234/2026'));
    warnSpy.mockRestore();
  });

  it('logs an unreachable adapter and still matches candidates from the others', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const store = fakeStore([{ id: 1, protocolo: 'PR011662026' }]);
    const broken: ResultSourceAdapter = {
      sourceName: 'ipsos_ipec',
      discoverCandidates: jest.fn().mockRejectedValue(new Error('HTTP 503')),
    };
    const parana = fakeAdapter('parana_pesquisas', [
      {
        protocolo: 'PR-01166/2026',
        pdfUrl: 'https://paranapesquisas.com.br/wp-content/uploads/PR.pdf',
        sourceName: 'parana_pesquisas',
        publishedAt: after,
      },
    ]);

    const matchedCount = await discoverAndMatchAllResults(store, [broken, parana], after);

    expect(matchedCount).toBe(1);
    expect(store.matched).toEqual([['PR011662026', 'parana_pesquisas', 'https://paranapesquisas.com.br/wp-content/uploads/PR.pdf', after]]);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('ipsos_ipec'), expect.any(Error));
    errorSpy.mockRestore();
  });

  it('passes the after timestamp through to every adapter', async () => {
    const store = fakeStore([]);
    const atlasIntel = fakeAdapter('atlasintel', []);
    const parana = fakeAdapter('parana_pesquisas', []);

    await discoverAndMatchAllResults(store, [atlasIntel, parana], after);

    expect(atlasIntel.discoverCandidates).toHaveBeenCalledWith(after);
    expect(parana.discoverCandidates).toHaveBeenCalledWith(after);
  });
});
