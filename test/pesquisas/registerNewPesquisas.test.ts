import { registerNewPesquisas } from '../../src/pesquisas/registerNewPesquisas';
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
    dataInicioCampo: '2026-01-01',
    dataFimCampo: '2026-01-05',
    dataRegistro: '2026-01-06',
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

describe('registerNewPesquisas', () => {
  it('upserts only the entries not already known, and returns them', async () => {
    const store = fakeStore(['BR001']);
    const catalog = [entry('BR001'), entry('BR002')];

    const result = await registerNewPesquisas(store, catalog);

    expect(result.map((e) => e.protocolo)).toEqual(['BR002']);
    expect(store.upserted.map((e) => e.protocolo)).toEqual(['BR002']);
  });

  it('does not call upsertRegistrations when there is nothing new', async () => {
    const store = fakeStore(['BR001']);

    await registerNewPesquisas(store, [entry('BR001')]);

    expect(store.upsertRegistrations).not.toHaveBeenCalled();
  });
});
