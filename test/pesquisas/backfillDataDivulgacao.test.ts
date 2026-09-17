import { backfillDataDivulgacao } from '../../src/pesquisas/backfillDataDivulgacao';
import type { PendingPesquisa, PesquisasStore } from '../../src/pesquisas/pesquisasStore';
import type { FonteResultado } from '../../src/pesquisas/pesquisa.entity';
import type { ResultCandidate, ResultSourceAdapter } from '../../src/resultSources/resultCandidate';

function fakeStore(
  missingBySource: Partial<Record<FonteResultado, PendingPesquisa[]>>,
): PesquisasStore & { backfilled: Array<[string, Date]> } {
  const backfilled: Array<[string, Date]> = [];
  return {
    backfilled,
    knownProtocolos: jest.fn(),
    upsertRegistrations: jest.fn(),
    findPendingResult: jest.fn(),
    markMatched: jest.fn(),
    findByProtocolo: jest.fn(),
    findMany: jest.fn(),
    findMissingDataDivulgacao: jest.fn(async (fonteResultado: FonteResultado) => missingBySource[fonteResultado] ?? []),
    setDataDivulgacao: jest.fn(async (protocolo: string, dataDivulgacao: Date) => {
      backfilled.push([protocolo, dataDivulgacao]);
    }),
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

describe('backfillDataDivulgacao', () => {
  it('backfills data_divulgacao for a pesquisa whose protocolo is still discoverable at its source', async () => {
    const publishedAt = new Date('2026-06-01T00:00:00Z');
    const store = fakeStore({
      poder360: [{ id: 1, protocolo: 'BR086022026' }],
    });
    const poder360 = fakeAdapter('poder360', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://static.poder360.com.br/x.pdf', sourceName: 'poder360', publishedAt },
    ]);

    const result = await backfillDataDivulgacao(store, [poder360]);

    expect(store.backfilled).toEqual([['BR086022026', publishedAt]]);
    expect(result).toEqual({ backfilled: 1, unresolved: 0, errors: [] });
  });

  it('calls discoverCandidates from the epoch, to see every candidate still visible at the source', async () => {
    const store = fakeStore({ poder360: [{ id: 1, protocolo: 'BR086022026' }] });
    const poder360 = fakeAdapter('poder360', []);

    await backfillDataDivulgacao(store, [poder360]);

    expect(poder360.discoverCandidates).toHaveBeenCalledWith(new Date(0));
  });

  it('leaves a pesquisa unresolved and logs it when its source no longer surfaces the protocolo', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const store = fakeStore({
      poder360: [{ id: 1, protocolo: 'BR086022026' }],
    });
    const poder360 = fakeAdapter('poder360', []);

    const result = await backfillDataDivulgacao(store, [poder360]);

    expect(store.setDataDivulgacao).not.toHaveBeenCalled();
    expect(result).toEqual({ backfilled: 0, unresolved: 1, errors: [] });
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('BR086022026'));
    warnSpy.mockRestore();
  });

  it('leaves a pesquisa unresolved and logs it as ambiguous when its source reports more than one candidate for the protocolo', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const store = fakeStore({
      poder360: [{ id: 1, protocolo: 'BR086022026' }],
    });
    const poder360 = fakeAdapter('poder360', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://static.poder360.com.br/x.pdf', sourceName: 'poder360', publishedAt: new Date('2026-06-01T00:00:00Z') },
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://static.poder360.com.br/y.pdf', sourceName: 'poder360', publishedAt: new Date('2026-06-05T00:00:00Z') },
    ]);

    const result = await backfillDataDivulgacao(store, [poder360]);

    expect(store.setDataDivulgacao).not.toHaveBeenCalled();
    expect(result).toEqual({ backfilled: 0, unresolved: 1, errors: [] });
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('ambiguous'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('BR086022026'));
    warnSpy.mockRestore();
  });

  it('backfills independently per source, each against its own missing pool and adapter', async () => {
    const poder360PublishedAt = new Date('2026-06-01T00:00:00Z');
    const quaestPublishedAt = new Date('2026-06-02T00:00:00Z');
    const store = fakeStore({
      poder360: [{ id: 1, protocolo: 'BR086022026' }],
      quaest: [{ id: 2, protocolo: 'PR011662026' }],
    });
    const poder360 = fakeAdapter('poder360', [
      { protocolo: 'BR-08602/2026', pdfUrl: 'https://static.poder360.com.br/x.pdf', sourceName: 'poder360', publishedAt: poder360PublishedAt },
    ]);
    const quaest = fakeAdapter('quaest', [
      { protocolo: 'PR-01166/2026', pdfUrl: 'https://quaest.com.br/y.pdf', sourceName: 'quaest', publishedAt: quaestPublishedAt },
    ]);

    const result = await backfillDataDivulgacao(store, [poder360, quaest]);

    expect(store.backfilled.sort()).toEqual(
      [
        ['BR086022026', poder360PublishedAt],
        ['PR011662026', quaestPublishedAt],
      ].sort(),
    );
    expect(result).toEqual({ backfilled: 2, unresolved: 0, errors: [] });
  });

  it('isolates one source failing to discover candidates, and still backfills the others', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const publishedAt = new Date('2026-06-02T00:00:00Z');
    const store = fakeStore({
      poder360: [{ id: 1, protocolo: 'BR086022026' }],
      quaest: [{ id: 2, protocolo: 'PR011662026' }],
    });
    const broken: ResultSourceAdapter = {
      sourceName: 'poder360',
      discoverCandidates: jest.fn().mockRejectedValue(new Error('HTTP 503')),
    };
    const quaest = fakeAdapter('quaest', [
      { protocolo: 'PR-01166/2026', pdfUrl: 'https://quaest.com.br/y.pdf', sourceName: 'quaest', publishedAt },
    ]);

    const result = await backfillDataDivulgacao(store, [broken, quaest]);

    expect(store.backfilled).toEqual([['PR011662026', publishedAt]]);
    expect(result).toEqual({ backfilled: 1, unresolved: 0, errors: [expect.stringContaining('poder360')] });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('does not query or backfill a source with nothing missing', async () => {
    const store = fakeStore({});
    const poder360 = fakeAdapter('poder360', []);

    await backfillDataDivulgacao(store, [poder360]);

    expect(poder360.discoverCandidates).not.toHaveBeenCalled();
  });
});
