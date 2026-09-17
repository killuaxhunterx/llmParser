import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { processarPesquisa } from '../../src/pesquisas/processarPesquisa';
import type { Pesquisa } from '../../src/pesquisas/pesquisa.entity';
import type { PesquisasStore } from '../../src/pesquisas/pesquisasStore';
import type { ExtractionWriter } from '../../src/pesquisas/extractionWriter';
import type { QuesitoToInsert } from '../../src/pesquisas/quesitosStore';
import type { ExtractedQuesito, LlmExtractor } from '../../src/llm/llmExtractor';
import type { CandidatoMatcher } from '../../src/candidatos/candidatoMatcher';

function pesquisa(overrides: Partial<Pesquisa> = {}): Pesquisa {
  return {
    id: 7,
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
    dataDivulgacao: null,
    status: 'pending_extraction',
    fonteResultado: 'poder360',
    resultPdfUrl: 'https://static.poder360.com.br/x.pdf',
    failureReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function fakeStore(found: Pesquisa | null): PesquisasStore {
  return {
    knownProtocolos: jest.fn(),
    upsertRegistrations: jest.fn(),
    findPendingResult: jest.fn(),
    markMatched: jest.fn(),
    findByProtocolo: jest.fn().mockResolvedValue(found),
    findMany: jest.fn(),
    findMissingDataDivulgacao: jest.fn(),
    setDataDivulgacao: jest.fn(),
    findRetryable: jest.fn(),
    markFailed: jest.fn(),
    findFailed: jest.fn(),
    retryFailed: jest.fn(),
  };
}

// Models the real TypeOrmExtractionWriter's all-or-nothing transaction: a
// call either lands fully in `saved`, or (when told to fail) lands nowhere —
// there's no way for this fake to record a partial write, matching what the
// real DB transaction guarantees.
function fakeExtractionWriter(
  behavior: { failWith?: Error } = {},
): ExtractionWriter & { saved: Array<{ pesquisaId: number; protocolo: string; quesitos: readonly QuesitoToInsert[] }> } {
  const saved: Array<{ pesquisaId: number; protocolo: string; quesitos: readonly QuesitoToInsert[] }> = [];
  return {
    saved,
    saveExtraction: jest.fn(async (pesquisaRef, quesitos) => {
      if (behavior.failWith) throw behavior.failWith;
      saved.push({ pesquisaId: pesquisaRef.id, protocolo: pesquisaRef.protocolo, quesitos });
    }),
  };
}

function fakeExtractor(quesitos: ExtractedQuesito[]): LlmExtractor {
  return { extractQuesitos: jest.fn().mockResolvedValue(quesitos) };
}

// Always-unresolved by default — tests that care about a resolved match use
// seededCandidatoMatcher instead.
function fakeCandidatoMatcher(): CandidatoMatcher {
  return { findMatch: jest.fn().mockResolvedValue(null) };
}

interface SeededCandidato {
  candidatoId: number;
  nome: string;
  cargo: string;
  uf: string;
  ano: number;
}

/**
 * Stands in for PgCandidatoMatcher's cubo_fato_candidato query: an in-memory
 * registry seeded with known candidatos, matched by exact nome/cargo/uf/ano.
 */
function seededCandidatoMatcher(seed: readonly SeededCandidato[]): CandidatoMatcher {
  return {
    findMatch: jest.fn(async (nomeExtraido: string, scope: { cargos: string[]; uf: string; ano: number }) => {
      const found = seed.find(
        (c) => c.nome === nomeExtraido && scope.cargos.includes(c.cargo) && c.uf === scope.uf && c.ano === scope.ano,
      );
      return found ? { candidatoId: found.candidatoId, confidence: 0.9 } : null;
    }),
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

function insertedQuesito(overrides: Partial<QuesitoToInsert> = {}): QuesitoToInsert {
  return {
    tipo: 'estimulada',
    candidatoNomeExtraido: 'Fulano',
    partido: 'PT',
    percentual: 42.5,
    candidatoId: null,
    confidenceScore: 0.95,
    reviewStatus: 'auto_published',
    adversarioNomeExtraido: null,
    ...overrides,
  };
}

const FIXTURE_PDF = readFileSync(join(__dirname, '../fixtures/pesquisa-estimulada.pdf'));

describe('processarPesquisa', () => {
  it('fetches the matched PDF and atomically saves the extracted quesitos with the pesquisa marked extracted', async () => {
    const store = fakeStore(pesquisa());
    const extractionWriter = fakeExtractionWriter();
    const extractor = fakeExtractor([
      extractedQuesito({ candidatoNomeExtraido: 'Fulano', partido: 'PT', percentual: 42.5, confidenceScore: 0.95 }),
      extractedQuesito({ candidatoNomeExtraido: 'Ciclano', partido: null, percentual: 31.2, confidenceScore: 0.88 }),
    ]);
    const downloadPdf = jest.fn().mockResolvedValue(FIXTURE_PDF);

    await processarPesquisa('BR-08602/2026', store, extractionWriter, extractor, fakeCandidatoMatcher(), downloadPdf);

    expect(downloadPdf).toHaveBeenCalledWith('https://static.poder360.com.br/x.pdf');
    expect(extractor.extractQuesitos).toHaveBeenCalledWith(FIXTURE_PDF);
    expect(extractionWriter.saved).toEqual([
      {
        pesquisaId: 7,
        protocolo: 'BR086022026',
        quesitos: [
          insertedQuesito({ candidatoNomeExtraido: 'Fulano', partido: 'PT', percentual: 42.5, confidenceScore: 0.95 }),
          insertedQuesito({ candidatoNomeExtraido: 'Ciclano', partido: null, percentual: 31.2, confidenceScore: 0.88 }),
        ],
      },
    ]);
  });

  it('tags espontânea, rejeição, and 2º turno cenário quesitos with their tipo, recording the 2º turno pairing', async () => {
    const store = fakeStore(pesquisa());
    const extractionWriter = fakeExtractionWriter();
    const extractor = fakeExtractor([
      extractedQuesito({ tipo: 'espontanea', percentual: 20.1, confidenceScore: 0.8 }),
      extractedQuesito({ tipo: 'rejeicao', percentual: 35.0, confidenceScore: 0.9 }),
      extractedQuesito({
        tipo: 'segundo_turno_cenario',
        percentual: 48.0,
        confidenceScore: 0.92,
        adversarioNomeExtraido: 'Beltrano',
      }),
      extractedQuesito({
        tipo: 'segundo_turno_cenario',
        candidatoNomeExtraido: 'Beltrano',
        partido: 'PSDB',
        percentual: 40.0,
        confidenceScore: 0.91,
        adversarioNomeExtraido: 'Fulano',
      }),
    ]);
    const downloadPdf = jest.fn().mockResolvedValue(FIXTURE_PDF);

    await processarPesquisa('BR-08602/2026', store, extractionWriter, extractor, fakeCandidatoMatcher(), downloadPdf);

    expect(extractionWriter.saved[0].quesitos).toEqual([
      insertedQuesito({ tipo: 'espontanea', percentual: 20.1, confidenceScore: 0.8 }),
      insertedQuesito({ tipo: 'rejeicao', percentual: 35.0, confidenceScore: 0.9 }),
      insertedQuesito({
        tipo: 'segundo_turno_cenario',
        percentual: 48.0,
        confidenceScore: 0.92,
        adversarioNomeExtraido: 'Beltrano',
      }),
      insertedQuesito({
        tipo: 'segundo_turno_cenario',
        candidatoNomeExtraido: 'Beltrano',
        partido: 'PSDB',
        percentual: 40.0,
        confidenceScore: 0.91,
        adversarioNomeExtraido: 'Fulano',
      }),
    ]);
  });

  it('sets candidatoId when the extracted candidato resolves against the registry, and leaves it null otherwise', async () => {
    const store = fakeStore(pesquisa());
    const extractionWriter = fakeExtractionWriter();
    const extractor = fakeExtractor([
      extractedQuesito({ candidatoNomeExtraido: 'Fulano', percentual: 42.5 }),
      extractedQuesito({ candidatoNomeExtraido: 'Zero Conhecido', percentual: 5.0 }),
    ]);
    const candidatoMatcher = seededCandidatoMatcher([
      { candidatoId: 42, nome: 'Fulano', cargo: 'Presidente', uf: 'BR', ano: 2026 },
    ]);
    const downloadPdf = jest.fn().mockResolvedValue(FIXTURE_PDF);

    await processarPesquisa('BR-08602/2026', store, extractionWriter, extractor, candidatoMatcher, downloadPdf);

    expect(candidatoMatcher.findMatch).toHaveBeenCalledWith('Fulano', { cargos: ['Presidente'], uf: 'BR', ano: 2026 });
    expect(candidatoMatcher.findMatch).toHaveBeenCalledWith('Zero Conhecido', {
      cargos: ['Presidente'],
      uf: 'BR',
      ano: 2026,
    });
    expect(extractionWriter.saved[0].quesitos).toEqual([
      insertedQuesito({ candidatoNomeExtraido: 'Fulano', percentual: 42.5, candidatoId: 42 }),
      insertedQuesito({ candidatoNomeExtraido: 'Zero Conhecido', percentual: 5.0, candidatoId: null }),
    ]);
  });

  it('resolves a candidato against any of a joint-race pesquisa\'s comma-joined cargos', async () => {
    const store = fakeStore(pesquisa({ cargo: 'Governador, Senador' }));
    const extractionWriter = fakeExtractionWriter();
    const extractor = fakeExtractor([extractedQuesito({ candidatoNomeExtraido: 'Fulano', percentual: 42.5 })]);
    const candidatoMatcher = seededCandidatoMatcher([
      { candidatoId: 42, nome: 'Fulano', cargo: 'Senador', uf: 'BR', ano: 2026 },
    ]);
    const downloadPdf = jest.fn().mockResolvedValue(FIXTURE_PDF);

    await processarPesquisa('BR-08602/2026', store, extractionWriter, extractor, candidatoMatcher, downloadPdf);

    expect(candidatoMatcher.findMatch).toHaveBeenCalledWith('Fulano', {
      cargos: ['Governador', 'Senador'],
      uf: 'BR',
      ano: 2026,
    });
    expect(extractionWriter.saved[0].quesitos).toEqual([
      insertedQuesito({ candidatoNomeExtraido: 'Fulano', percentual: 42.5, candidatoId: 42 }),
    ]);
  });

  it('marks a quesito auto_published when its confidence is at or above the threshold, and needs_review when below it', async () => {
    const store = fakeStore(pesquisa());
    const extractionWriter = fakeExtractionWriter();
    const extractor = fakeExtractor([
      extractedQuesito({ candidatoNomeExtraido: 'Fulano', percentual: 42.5, confidenceScore: 0.7 }),
      extractedQuesito({ candidatoNomeExtraido: 'Ciclano', percentual: 31.2, confidenceScore: 0.69 }),
    ]);
    const downloadPdf = jest.fn().mockResolvedValue(FIXTURE_PDF);

    await processarPesquisa('BR-08602/2026', store, extractionWriter, extractor, fakeCandidatoMatcher(), downloadPdf);

    expect(extractionWriter.saved[0].quesitos).toEqual([
      insertedQuesito({ candidatoNomeExtraido: 'Fulano', percentual: 42.5, confidenceScore: 0.7, reviewStatus: 'auto_published' }),
      insertedQuesito({ candidatoNomeExtraido: 'Ciclano', percentual: 31.2, confidenceScore: 0.69, reviewStatus: 'needs_review' }),
    ]);
  });

  it('throws when no pesquisa is registered for the protocolo', async () => {
    const store = fakeStore(null);
    const extractionWriter = fakeExtractionWriter();
    const extractor = fakeExtractor([]);

    await expect(
      processarPesquisa('BR-00000/2026', store, extractionWriter, extractor, fakeCandidatoMatcher()),
    ).rejects.toThrow(/No pesquisa registered/);
  });

  it('throws when the pesquisa has no matched result PDF yet', async () => {
    const store = fakeStore(pesquisa({ resultPdfUrl: null, status: 'pending_result' }));
    const extractionWriter = fakeExtractionWriter();
    const extractor = fakeExtractor([]);

    await expect(
      processarPesquisa('BR-08602/2026', store, extractionWriter, extractor, fakeCandidatoMatcher()),
    ).rejects.toThrow(/no matched result PDF/);
  });

  it('leaves no trace when the atomic save fails, so a retry produces exactly one clean save with no duplicates', async () => {
    const store = fakeStore(pesquisa());
    const extractionWriter = fakeExtractionWriter({ failWith: new Error('connection reset') });
    const extractor = fakeExtractor([extractedQuesito()]);
    const downloadPdf = jest.fn().mockResolvedValue(FIXTURE_PDF);

    await expect(
      processarPesquisa('BR-08602/2026', store, extractionWriter, extractor, fakeCandidatoMatcher(), downloadPdf),
    ).rejects.toThrow('connection reset');
    expect(extractionWriter.saved).toEqual([]);

    // Retry: the writer now succeeds, and processarPesquisa re-derives the
    // full quesitos set from scratch — there's no partial state from the
    // failed attempt to accumulate onto, so the retry results in exactly one
    // saved batch, not two.
    extractionWriter.saveExtraction = jest.fn(async (pesquisaRef, quesitos) => {
      extractionWriter.saved.push({ pesquisaId: pesquisaRef.id, protocolo: pesquisaRef.protocolo, quesitos });
    });
    await processarPesquisa('BR-08602/2026', store, extractionWriter, extractor, fakeCandidatoMatcher(), downloadPdf);

    expect(extractionWriter.saved).toHaveLength(1);
    expect(extractionWriter.saved[0].quesitos).toEqual([insertedQuesito()]);
  });
});
