import { runHistoricalBackfillDiscovery } from '../../src/pesquisas/runHistoricalBackfillDiscovery';
import type { PesquisasStore } from '../../src/pesquisas/pesquisasStore';
import type { TseCatalogEntry } from '../../src/tse/tseCatalogEntry';

function entry(protocolo: string): TseCatalogEntry {
  return {
    protocolo,
    instituto: 'Instituto',
    contratante: null,
    pagante: null,
    cargo: 'Presidente',
    uf: 'BR',
    abrangencia: 'nacional',
    dataInicioCampo: '2014-01-01',
    dataFimCampo: '2014-01-05',
    dataRegistro: '2014-01-06',
  };
}

function fakeStore(known: string[]): PesquisasStore & { upserted: TseCatalogEntry[] } {
  const upserted: TseCatalogEntry[] = [];
  return {
    upserted,
    knownProtocolos: jest.fn().mockResolvedValue(new Set(known)),
    upsertRegistrations: jest.fn(async (entries) => {
      upserted.push(...entries);
    }),
    findPendingResult: jest.fn(),
    markMatched: jest.fn(),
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

describe('runHistoricalBackfillDiscovery', () => {
  it('registers every catalog entry not already known, and returns how many', async () => {
    const store = fakeStore(['BR001']);
    const fetchHistoricalCatalog = jest.fn().mockResolvedValue([entry('BR001'), entry('BR002')]);

    const result = await runHistoricalBackfillDiscovery(store, fetchHistoricalCatalog);

    expect(store.upserted.map((e) => e.protocolo)).toEqual(['BR002']);
    expect(result).toEqual({ registered: 1, errors: [] });
  });

  it('is idempotent — re-running with the same catalog registers nothing new the second time', async () => {
    const store = fakeStore([]);
    const fetchHistoricalCatalog = jest.fn().mockResolvedValue([entry('BR001')]);

    await runHistoricalBackfillDiscovery(store, fetchHistoricalCatalog);
    store.knownProtocolos = jest.fn().mockResolvedValue(new Set(['BR001']));
    const second = await runHistoricalBackfillDiscovery(store, fetchHistoricalCatalog);

    expect(store.upserted).toHaveLength(1);
    expect(second).toEqual({ registered: 0, errors: [] });
  });

  it('logs and records a fetch failure instead of throwing', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const store = fakeStore([]);
    const fetchHistoricalCatalog = jest.fn().mockRejectedValue(new Error('TSE CDN unreachable'));

    const result = await runHistoricalBackfillDiscovery(store, fetchHistoricalCatalog);

    expect(result).toEqual({ registered: 0, errors: ['Historical TSE catalog discovery failed: TSE CDN unreachable'] });
    expect(store.upsertRegistrations).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
