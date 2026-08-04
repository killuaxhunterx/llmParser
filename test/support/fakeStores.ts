import type { Queryable } from '../../src/db/queryable';
import type { PesquisasStore } from '../../src/pesquisas/pesquisasStore';
import type { QuesitosStore } from '../../src/pesquisas/quesitosStore';

export function fakeDb(query: Queryable['query']): Queryable {
  return { query };
}

export function fakePesquisasStore(overrides: Partial<PesquisasStore> = {}): PesquisasStore {
  return {
    knownProtocolos: jest.fn(),
    upsertRegistrations: jest.fn(),
    findPendingResult: jest.fn(),
    markMatched: jest.fn(),
    findByProtocolo: jest.fn().mockResolvedValue(null),
    markExtracted: jest.fn(),
    ...overrides,
  };
}

export function fakeQuesitosStore(overrides: Partial<QuesitosStore> = {}): QuesitosStore {
  return {
    insertMany: jest.fn(),
    findByPesquisaId: jest.fn().mockResolvedValue([]),
    findUnresolvedCandidato: jest.fn().mockResolvedValue([]),
    setCandidatoId: jest.fn().mockResolvedValue(true),
    findNeedsReview: jest.fn().mockResolvedValue([]),
    applyCorrection: jest.fn().mockResolvedValue(true),
    ...overrides,
  };
}
