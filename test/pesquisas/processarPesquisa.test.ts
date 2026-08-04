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
  return { extractEstimulada: jest.fn().mockResolvedValue(quesitos) };
}

const FIXTURE_PDF = readFileSync(join(__dirname, '../fixtures/pesquisa-estimulada.pdf'));

describe('processarPesquisa', () => {
  it('fetches the matched PDF, persists the extracted quesitos, and marks the pesquisa extracted', async () => {
    const store = fakeStore(pesquisa());
    const quesitosStore = fakeQuesitosStore();
    const extractor = fakeExtractor([
      { candidatoNomeExtraido: 'Fulano', partido: 'PT', percentual: 42.5, confidenceScore: 0.95 },
      { candidatoNomeExtraido: 'Ciclano', partido: null, percentual: 31.2, confidenceScore: 0.88 },
    ]);
    const downloadPdf = jest.fn().mockResolvedValue(FIXTURE_PDF);

    await processarPesquisa('BR-08602/2026', store, quesitosStore, extractor, downloadPdf);

    expect(downloadPdf).toHaveBeenCalledWith('https://static.poder360.com.br/x.pdf');
    expect(extractor.extractEstimulada).toHaveBeenCalledWith(FIXTURE_PDF);
    expect(quesitosStore.inserted).toEqual([
      {
        pesquisaId: 7,
        quesitos: [
          {
            tipo: 'estimulada',
            candidatoNomeExtraido: 'Fulano',
            partido: 'PT',
            percentual: 42.5,
            candidatoId: null,
            confidenceScore: 0.95,
            reviewStatus: 'auto_published',
          },
          {
            tipo: 'estimulada',
            candidatoNomeExtraido: 'Ciclano',
            partido: null,
            percentual: 31.2,
            candidatoId: null,
            confidenceScore: 0.88,
            reviewStatus: 'auto_published',
          },
        ],
      },
    ]);
    expect(store.markedExtracted).toEqual(['BR-08602/2026']);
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
