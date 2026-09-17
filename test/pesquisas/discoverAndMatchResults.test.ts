import { discoverAndMatchResults } from '../../src/pesquisas/discoverAndMatchResults';
import type { PesquisasStore, PendingPesquisa } from '../../src/pesquisas/pesquisasStore';
import type { ResultSourceAdapter } from '../../src/resultSources/resultCandidate';

function fakeStore(pending: PendingPesquisa[]): PesquisasStore & { matched: Array<[string, string, string]> } {
  const matched: Array<[string, string, string]> = [];
  return {
    matched,
    knownProtocolos: jest.fn(),
    upsertRegistrations: jest.fn(),
    findPendingResult: jest.fn().mockResolvedValue(pending),
    markMatched: jest.fn(async (protocolo, fonte, pdfUrl) => {
      matched.push([protocolo, fonte, pdfUrl]);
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

function fakeAdapter(
  candidates: Awaited<ReturnType<ResultSourceAdapter['discoverCandidates']>>,
): ResultSourceAdapter {
  return {
    sourceName: 'poder360',
    discoverCandidates: jest.fn().mockResolvedValue(candidates),
  };
}

describe('discoverAndMatchResults', () => {
  const after = new Date('2026-08-01T00:00:00Z');

  it('marks a pesquisa matched when a candidate protocolo matches, in any format', async () => {
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }]);
    const adapter = fakeAdapter([
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://static.poder360.com.br/x.pdf', sourceName: 'poder360', publishedAt: after },
    ]);

    const matchedCount = await discoverAndMatchResults(store, adapter, after);

    expect(matchedCount).toBe(1);
    expect(store.matched).toEqual([['BR086022026', 'poder360', 'https://static.poder360.com.br/x.pdf']]);
  });

  it('discards a candidate that matches no pending pesquisa, without persisting it, and logs it', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }]);
    const adapter = fakeAdapter([
      { protocolo: 'SP-01234/2026', pdfUrl: 'https://static.poder360.com.br/y.pdf', sourceName: 'poder360', publishedAt: after },
    ]);

    const matchedCount = await discoverAndMatchResults(store, adapter, after);

    expect(matchedCount).toBe(0);
    expect(store.markMatched).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('SP-01234/2026'));

    warnSpy.mockRestore();
  });

  it('passes the after timestamp through to the adapter', async () => {
    const store = fakeStore([]);
    const adapter = fakeAdapter([]);

    await discoverAndMatchResults(store, adapter, after);

    expect(adapter.discoverCandidates).toHaveBeenCalledWith(after);
  });
});
