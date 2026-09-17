import type { Queryable } from '../../src/db/queryable';
import type { ExtractionWriter } from '../../src/pesquisas/extractionWriter';
import type { PesquisasStore } from '../../src/pesquisas/pesquisasStore';
import type { QuesitosStore } from '../../src/pesquisas/quesitosStore';

// Shared across every test that spins up createApp — pass as `apiKey` and
// set `Authorization: Bearer ${TEST_API_KEY}` on requests to routes behind
// createApiKeyAuth.
export const TEST_API_KEY = 'test-api-key';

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
    findMany: jest.fn().mockResolvedValue([]),
    findMissingDataDivulgacao: jest.fn().mockResolvedValue([]),
    setDataDivulgacao: jest.fn(),
    findRetryable: jest.fn().mockResolvedValue([]),
    markFailed: jest.fn(),
    findFailed: jest.fn().mockResolvedValue([]),
    retryFailed: jest.fn().mockResolvedValue(true),
    ...overrides,
  };
}

export function fakeQuesitosStore(overrides: Partial<QuesitosStore> = {}): QuesitosStore {
  return {
    findByPesquisaId: jest.fn().mockResolvedValue([]),
    findUnresolvedCandidato: jest.fn().mockResolvedValue([]),
    setCandidatoId: jest.fn().mockResolvedValue(true),
    findNeedsReview: jest.fn().mockResolvedValue([]),
    applyCorrection: jest.fn().mockResolvedValue(true),
    ...overrides,
  };
}

export function fakeExtractionWriter(overrides: Partial<ExtractionWriter> = {}): ExtractionWriter {
  return {
    saveExtraction: jest.fn(),
    ...overrides,
  };
}
