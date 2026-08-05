import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runDailyPipeline, type DailyPipelineDeps } from '../../src/pesquisas/runDailyPipeline';
import type { Pesquisa } from '../../src/pesquisas/pesquisa.entity';
import type { PesquisasStore, PendingPesquisa } from '../../src/pesquisas/pesquisasStore';
import type { QuesitosStore, QuesitoToInsert } from '../../src/pesquisas/quesitosStore';
import type { ExtractedQuesito, LlmExtractor } from '../../src/llm/llmExtractor';
import type { CandidatoMatcher } from '../../src/candidatos/candidatoMatcher';
import type { ResultSourceAdapter } from '../../src/resultSources/resultCandidate';
import type { TseCatalogEntry } from '../../src/tse/tseCatalogEntry';

const FIXTURE_PDF = readFileSync(join(__dirname, '../fixtures/pesquisa-estimulada.pdf'));
const AFTER = new Date('2026-08-01T00:00:00Z');
const CYCLE_YEAR = 2026;

function pesquisa(overrides: Partial<Pesquisa> = {}): Pesquisa {
  return {
    id: 1,
    protocolo: 'BR086022026',
    instituto: 'Instituto',
    contratante: null,
    pagante: null,
    cargo: 'Presidente',
    uf: 'BR',
    abrangencia: 'nacional',
    dataInicioCampo: '2026-01-01',
    dataFimCampo: '2026-01-05',
    dataRegistro: '2026-01-06',
    status: 'pending_extraction',
    fonteResultado: 'poder360',
    resultPdfUrl: 'https://static.poder360.com.br/x.pdf',
    failureReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

interface FakeStore extends PesquisasStore {
  upserted: TseCatalogEntry[];
  matched: Array<[string, string, string]>;
  markedExtracted: string[];
  markedFailed: Array<[string, string]>;
}

function fakeStore(
  retryable: PendingPesquisa[],
  byProtocolo: Record<string, Pesquisa>,
  overrides: Partial<PesquisasStore> = {},
): FakeStore {
  const upserted: TseCatalogEntry[] = [];
  const matched: Array<[string, string, string]> = [];
  const markedExtracted: string[] = [];
  const markedFailed: Array<[string, string]> = [];
  return {
    upserted,
    matched,
    markedExtracted,
    markedFailed,
    knownProtocolos: jest.fn().mockResolvedValue(new Set()),
    upsertRegistrations: jest.fn(async (entries) => {
      upserted.push(...entries);
    }),
    findPendingResult: jest.fn().mockResolvedValue([]),
    markMatched: jest.fn(async (protocolo, fonte, pdfUrl) => {
      matched.push([protocolo, fonte, pdfUrl]);
    }),
    findByProtocolo: jest.fn(async (protocolo: string) => byProtocolo[protocolo] ?? null),
    markExtracted: jest.fn(async (protocolo) => {
      markedExtracted.push(protocolo);
    }),
    findMany: jest.fn(),
    findRetryable: jest.fn().mockResolvedValue(retryable),
    markFailed: jest.fn(async (protocolo, reason) => {
      markedFailed.push([protocolo, reason]);
    }),
    findFailed: jest.fn(),
    retryFailed: jest.fn(),
    ...overrides,
  };
}

function fakeQuesitosStore(): QuesitosStore & { inserted: Array<{ pesquisaId: number; quesitos: readonly QuesitoToInsert[] }> } {
  const inserted: Array<{ pesquisaId: number; quesitos: readonly QuesitoToInsert[] }> = [];
  return {
    inserted,
    insertMany: jest.fn(async (pesquisaId, quesitos) => {
      inserted.push({ pesquisaId, quesitos });
    }),
    findByPesquisaId: jest.fn().mockResolvedValue([]),
    findUnresolvedCandidato: jest.fn().mockResolvedValue([]),
    setCandidatoId: jest.fn(),
    findNeedsReview: jest.fn().mockResolvedValue([]),
    applyCorrection: jest.fn(),
  };
}

function extractedQuesito(overrides: Partial<ExtractedQuesito> = {}): ExtractedQuesito {
  return {
    tipo: 'estimulada',
    candidatoNomeExtraido: 'Fulano',
    partido: 'PT',
    percentual: 42.5,
    confidenceScore: 0.95,
    adversarioNomeExtraido: null,
    ...overrides,
  };
}

const noOpCandidatoMatcher: CandidatoMatcher = { findMatch: jest.fn().mockResolvedValue(null) };
const noOpAdapters: ResultSourceAdapter[] = [];

function baseDeps(overrides: Partial<DailyPipelineDeps> = {}): DailyPipelineDeps {
  return {
    pesquisasStore: fakeStore([], {}),
    quesitosStore: fakeQuesitosStore(),
    extractor: { extractQuesitos: jest.fn().mockResolvedValue([]) },
    candidatoMatcher: noOpCandidatoMatcher,
    adapters: noOpAdapters,
    fetchCatalog: jest.fn().mockResolvedValue([]),
    downloadPdf: jest.fn().mockResolvedValue(FIXTURE_PDF),
    ...overrides,
  };
}

describe('runDailyPipeline', () => {
  it('registers new TSE catalog entries, matches results, and extracts every retryable pesquisa', async () => {
    const p1 = pesquisa({ id: 1, protocolo: 'BR086022026' });
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }], { BR086022026: p1 });
    const quesitosStore = fakeQuesitosStore();
    const extractor: LlmExtractor = { extractQuesitos: jest.fn().mockResolvedValue([extractedQuesito()]) };
    const catalogEntry: TseCatalogEntry = {
      protocolo: 'SP012342026',
      instituto: 'Instituto',
      contratante: null,
      pagante: null,
      cargo: 'Governador',
      uf: 'SP',
      abrangencia: 'estadual',
      dataInicioCampo: '2026-02-01',
      dataFimCampo: '2026-02-05',
      dataRegistro: '2026-02-06',
    };

    const result = await runDailyPipeline(
      baseDeps({
        pesquisasStore: store,
        quesitosStore,
        extractor,
        fetchCatalog: jest.fn().mockResolvedValue([catalogEntry]),
      }),
      AFTER,
      CYCLE_YEAR,
    );

    expect(store.upserted.map((e) => e.protocolo)).toEqual(['SP012342026']);
    expect(store.markedExtracted).toEqual(['BR086022026']);
    expect(quesitosStore.inserted).toHaveLength(1);
    expect(result).toEqual({ registered: 1, matched: 0, extracted: ['BR086022026'], failed: [], errors: [] });
  });

  it('marks a pesquisa failed with a reason when extraction throws, and continues processing the rest', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const ok = pesquisa({ id: 1, protocolo: 'BR086022026' });
    const broken = pesquisa({ id: 2, protocolo: 'SP012342026', resultPdfUrl: 'https://static.poder360.com.br/broken.pdf' });
    const store = fakeStore(
      [
        { id: 1, protocolo: 'BR086022026' },
        { id: 2, protocolo: 'SP012342026' },
      ],
      { BR086022026: ok, SP012342026: broken },
    );
    const quesitosStore = fakeQuesitosStore();
    const extractor: LlmExtractor = {
      extractQuesitos: jest.fn(async (pdfBuffer: Buffer) => {
        if (pdfBuffer.equals(Buffer.from('broken-pdf'))) throw new Error('LLM extraction returned no text output');
        return [extractedQuesito()];
      }),
    };
    const downloadPdf = jest.fn(async (url: string) => (url.includes('broken') ? Buffer.from('broken-pdf') : FIXTURE_PDF));

    const result = await runDailyPipeline(
      baseDeps({ pesquisasStore: store, quesitosStore, extractor, downloadPdf }),
      AFTER,
      CYCLE_YEAR,
    );

    expect(store.markedExtracted).toEqual(['BR086022026']);
    expect(store.markedFailed).toEqual([['SP012342026', 'LLM extraction returned no text output']]);
    expect(result.extracted).toEqual(['BR086022026']);
    expect(result.failed).toEqual([{ protocolo: 'SP012342026', reason: 'LLM extraction returned no text output' }]);
    errorSpy.mockRestore();
  });

  it('leaves pesquisas still in pending_result untouched — not extracted, not failed', async () => {
    // findRetryable only returns pending_extraction/failed pesquisas, so a
    // pending_result one simply never reaches this loop.
    const store = fakeStore([], {});

    const result = await runDailyPipeline(baseDeps({ pesquisasStore: store }), AFTER, CYCLE_YEAR);

    expect(store.markFailed).not.toHaveBeenCalled();
    expect(store.markExtracted).not.toHaveBeenCalled();
    expect(result.extracted).toEqual([]);
    expect(result.failed).toEqual([]);
  });

  it('leaves a historical pesquisa with no matched result correctly pending_result, not failed — expected given unvalidated historical source coverage', async () => {
    // A historical (pre-2026) pesquisa still awaiting a result is exactly
    // the "pending_result" case discoverAndMatchAllResults already handles:
    // it stays in findPendingResult's pool, no adapter candidate matches
    // its protocolo, and it's discarded (logged) rather than persisted —
    // it never reaches pending_extraction, so it's never a markFailed
    // candidate either. Per issue #9: expected and common for pre-2026
    // cycles, not a bug.
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const historical = pesquisa({ id: 1, protocolo: 'SP012342014', status: 'pending_result', fonteResultado: null, resultPdfUrl: null });
    const store = fakeStore(
      [],
      { SP012342014: historical },
      { findPendingResult: jest.fn().mockResolvedValue([{ id: 1, protocolo: 'SP012342014' }]) },
    );
    const adapter: ResultSourceAdapter = {
      sourceName: 'atlasintel',
      discoverCandidates: jest.fn().mockResolvedValue([
        { protocolo: 'BR-08602/2026', pdfUrl: 'https://cdn.atlasintel.org/unrelated.pdf', sourceName: 'atlasintel', publishedAt: AFTER },
      ]),
    };

    const result = await runDailyPipeline(baseDeps({ pesquisasStore: store, adapters: [adapter] }), AFTER, CYCLE_YEAR);

    expect(store.markMatched).not.toHaveBeenCalled();
    expect(store.markFailed).not.toHaveBeenCalled();
    expect(result.matched).toBe(0);
    expect(result.failed).toEqual([]);
    warnSpy.mockRestore();
  });

  it('matches results across every given adapter before extracting', async () => {
    const p1 = pesquisa({ id: 1, protocolo: 'BR086022026' });
    const store = fakeStore([], { BR086022026: p1 }, { findPendingResult: jest.fn().mockResolvedValue([{ id: 1, protocolo: 'BR086022026' }]) });
    const adapter: ResultSourceAdapter = {
      sourceName: 'atlasintel',
      discoverCandidates: jest.fn().mockResolvedValue([
        { protocolo: 'BR-08602/2026', pdfUrl: 'https://cdn.atlasintel.org/x.pdf', sourceName: 'atlasintel', publishedAt: AFTER },
      ]),
    };

    const result = await runDailyPipeline(baseDeps({ pesquisasStore: store, adapters: [adapter] }), AFTER, CYCLE_YEAR);

    expect(store.matched).toEqual([['BR086022026', 'atlasintel', 'https://cdn.atlasintel.org/x.pdf']]);
    expect(result.matched).toBe(1);
  });

  it('logs and records a failure to list retryable pesquisas without throwing, still returning registered/matched counts', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const store = fakeStore([], {}, { findRetryable: jest.fn().mockRejectedValue(new Error('connection lost')) });
    const fetchCatalog = jest.fn().mockResolvedValue([]);

    const result = await runDailyPipeline(baseDeps({ pesquisasStore: store, fetchCatalog }), AFTER, CYCLE_YEAR);

    expect(result.errors).toEqual(['Fetching retryable pesquisas failed: connection lost']);
    expect(result.extracted).toEqual([]);
    expect(result.failed).toEqual([]);
    errorSpy.mockRestore();
  });

  it('extracts every current-cycle pesquisa before any historical one, uncapped', async () => {
    const currentCycle1 = pesquisa({ id: 1, protocolo: 'BR086012026' });
    const currentCycle2 = pesquisa({ id: 2, protocolo: 'BR086022026' });
    const historical = pesquisa({ id: 3, protocolo: 'SP012342014' });
    const store = fakeStore(
      [
        { id: 3, protocolo: 'SP012342014' },
        { id: 1, protocolo: 'BR086012026' },
        { id: 2, protocolo: 'BR086022026' },
      ],
      { BR086012026: currentCycle1, BR086022026: currentCycle2, SP012342014: historical },
    );

    const result = await runDailyPipeline(baseDeps({ pesquisasStore: store }), AFTER, CYCLE_YEAR);

    expect(result.extracted).toEqual(['BR086012026', 'BR086022026', 'SP012342014']);
  });

  it('caps historical extraction at backfillBatchSize per run, while never capping the current cycle', async () => {
    const currentCycle = pesquisa({ id: 1, protocolo: 'BR086022026' });
    const h1 = pesquisa({ id: 2, protocolo: 'SP012342014' });
    const h2 = pesquisa({ id: 3, protocolo: 'RJ099992016' });
    const h3 = pesquisa({ id: 4, protocolo: 'MG011112018' });
    const store = fakeStore(
      [
        { id: 2, protocolo: 'SP012342014' },
        { id: 3, protocolo: 'RJ099992016' },
        { id: 4, protocolo: 'MG011112018' },
        { id: 1, protocolo: 'BR086022026' },
      ],
      { BR086022026: currentCycle, SP012342014: h1, RJ099992016: h2, MG011112018: h3 },
    );

    const result = await runDailyPipeline(baseDeps({ pesquisasStore: store, backfillBatchSize: 2 }), AFTER, CYCLE_YEAR);

    expect(result.extracted).toEqual(['BR086022026', 'SP012342014', 'RJ099992016']);
  });

  it('logs and records a TSE catalog fetch failure but still runs discovery and extraction', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const p1 = pesquisa({ id: 1, protocolo: 'BR086022026' });
    const store = fakeStore([{ id: 1, protocolo: 'BR086022026' }], { BR086022026: p1 });
    const fetchCatalog = jest.fn().mockRejectedValue(new Error('TSE unreachable'));

    const result = await runDailyPipeline(baseDeps({ pesquisasStore: store, fetchCatalog }), AFTER, CYCLE_YEAR);

    expect(result.registered).toBe(0);
    expect(result.errors).toEqual(['TSE catalog discovery failed: TSE unreachable']);
    expect(result.extracted).toEqual(['BR086022026']);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('TSE catalog discovery failed'));
    errorSpy.mockRestore();
  });
});
