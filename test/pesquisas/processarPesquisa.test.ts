import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { processarPesquisa } from '../../src/pesquisas/processarPesquisa';
import type { Pesquisa } from '../../src/pesquisas/pesquisa.entity';
import type { PesquisasStore } from '../../src/pesquisas/pesquisasStore';
import type { QuesitosStore, QuesitoToInsert } from '../../src/pesquisas/quesitosStore';
import type { ExtractedQuesito, LlmExtractor } from '../../src/llm/llmExtractor';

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
    status: 'pending_extraction',
    fonteResultado: 'poder360',
    resultPdfUrl: 'https://static.poder360.com.br/x.pdf',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function fakeStore(found: Pesquisa | null): PesquisasStore & { markedExtracted: string[] } {
  const markedExtracted: string[] = [];
  return {
    markedExtracted,
    knownProtocolos: jest.fn(),
    upsertRegistrations: jest.fn(),
    findPendingResult: jest.fn(),
    markMatched: jest.fn(),
    findByProtocolo: jest.fn().mockResolvedValue(found),
    markExtracted: jest.fn(async (protocolo) => {
      markedExtracted.push(protocolo);
    }),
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
  };
}

function fakeExtractor(quesitos: ExtractedQuesito[]): LlmExtractor {
  return { extractQuesitos: jest.fn().mockResolvedValue(quesitos) };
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
  it('fetches the matched PDF, persists the extracted quesitos, and marks the pesquisa extracted', async () => {
    const store = fakeStore(pesquisa());
    const quesitosStore = fakeQuesitosStore();
    const extractor = fakeExtractor([
      extractedQuesito({ candidatoNomeExtraido: 'Fulano', partido: 'PT', percentual: 42.5, confidenceScore: 0.95 }),
      extractedQuesito({ candidatoNomeExtraido: 'Ciclano', partido: null, percentual: 31.2, confidenceScore: 0.88 }),
    ]);
    const downloadPdf = jest.fn().mockResolvedValue(FIXTURE_PDF);

    await processarPesquisa('BR-08602/2026', store, quesitosStore, extractor, downloadPdf);

    expect(downloadPdf).toHaveBeenCalledWith('https://static.poder360.com.br/x.pdf');
    expect(extractor.extractQuesitos).toHaveBeenCalledWith(FIXTURE_PDF);
    expect(quesitosStore.inserted).toEqual([
      {
        pesquisaId: 7,
        quesitos: [
          insertedQuesito({ candidatoNomeExtraido: 'Fulano', partido: 'PT', percentual: 42.5, confidenceScore: 0.95 }),
          insertedQuesito({ candidatoNomeExtraido: 'Ciclano', partido: null, percentual: 31.2, confidenceScore: 0.88 }),
        ],
      },
    ]);
    expect(store.markedExtracted).toEqual(['BR-08602/2026']);
  });

  it('tags espontânea, rejeição, and 2º turno cenário quesitos with their tipo, recording the 2º turno pairing', async () => {
    const store = fakeStore(pesquisa());
    const quesitosStore = fakeQuesitosStore();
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

    await processarPesquisa('BR-08602/2026', store, quesitosStore, extractor, downloadPdf);

    expect(quesitosStore.inserted[0].quesitos).toEqual([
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

  it('throws when no pesquisa is registered for the protocolo', async () => {
    const store = fakeStore(null);
    const quesitosStore = fakeQuesitosStore();
    const extractor = fakeExtractor([]);

    await expect(processarPesquisa('BR-00000/2026', store, quesitosStore, extractor)).rejects.toThrow(
      /No pesquisa registered/,
    );
  });

  it('throws when the pesquisa has no matched result PDF yet', async () => {
    const store = fakeStore(pesquisa({ resultPdfUrl: null, status: 'pending_result' }));
    const quesitosStore = fakeQuesitosStore();
    const extractor = fakeExtractor([]);

    await expect(processarPesquisa('BR-08602/2026', store, quesitosStore, extractor)).rejects.toThrow(
      /no matched result PDF/,
    );
  });
});
