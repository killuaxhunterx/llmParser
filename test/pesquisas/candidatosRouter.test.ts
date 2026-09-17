import request from 'supertest';
import { createApp } from '../../src/app';
import { fakeDb, fakePesquisasStore, fakeQuesitosStore, TEST_API_KEY } from '../support/fakeStores';
import type { Pesquisa } from '../../src/pesquisas/pesquisa.entity';
import type { PesquisasStore } from '../../src/pesquisas/pesquisasStore';
import type { Quesito } from '../../src/pesquisas/quesito.entity';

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
    status: 'extracted',
    fonteResultado: 'poder360',
    resultPdfUrl: 'https://static.poder360.com.br/x.pdf',
    failureReason: null,
    createdAt: new Date('2026-01-06T00:00:00Z'),
    updatedAt: new Date('2026-01-07T00:00:00Z'),
    ...overrides,
  };
}

function quesito(overrides: Partial<Quesito> = {}): Quesito {
  return {
    id: 1,
    pesquisaId: 7,
    tipo: 'estimulada',
    candidatoNomeExtraido: 'Fulano',
    partido: 'PT',
    percentual: 42.5,
    candidatoId: 42,
    confidenceScore: 0.95,
    reviewStatus: 'auto_published',
    adversarioNomeExtraido: null,
    ...overrides,
  };
}

function app(overrides: { pesquisasStore?: PesquisasStore; quesitosStore?: ReturnType<typeof fakeQuesitosStore> } = {}) {
  return createApp({
    db: fakeDb(jest.fn()),
    pesquisasStore: overrides.pesquisasStore ?? fakePesquisasStore(),
    quesitosStore: overrides.quesitosStore ?? fakeQuesitosStore(),
    apiKey: TEST_API_KEY,
  });
}

const auth = { Authorization: `Bearer ${TEST_API_KEY}` };

describe('GET /candidatos/:candidatoId/pesquisas', () => {
  it('returns the polling history for a resolved candidato', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([pesquisa()]) });
    const quesitosStore = fakeQuesitosStore({ findByPesquisaId: jest.fn().mockResolvedValue([quesito()]) });

    const response = await request(app({ pesquisasStore, quesitosStore })).get('/candidatos/42/pesquisas').set(auth);

    expect(response.status).toBe(200);
    expect(pesquisasStore.findMany).toHaveBeenCalledWith({ candidatoId: 42 });
    expect(response.body).toHaveLength(1);
    expect(response.body[0].protocolo).toBe('BR086022026');
    expect(response.body[0].quesitos[0].candidatoId).toBe(42);
  });

  it("scopes quesitos to just that candidato's own rows, excluding other candidatos in the same pesquisa", async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([pesquisa()]) });
    const quesitosStore = fakeQuesitosStore({
      findByPesquisaId: jest.fn().mockResolvedValue([
        quesito({ id: 1, candidatoNomeExtraido: 'Fulano', candidatoId: 42 }),
        quesito({ id: 2, candidatoNomeExtraido: 'Ciclano', candidatoId: 99 }),
      ]),
    });

    const response = await request(app({ pesquisasStore, quesitosStore })).get('/candidatos/42/pesquisas').set(auth);

    expect(response.status).toBe(200);
    expect(response.body[0].quesitos).toHaveLength(1);
    expect(response.body[0].quesitos[0].candidatoNomeExtraido).toBe('Fulano');
  });

  it('returns an empty array when the candidato has no polling history', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore })).get('/candidatos/999/pesquisas').set(auth);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('responds 400 when the candidato id is not an integer', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore })).get('/candidatos/not-a-number/pesquisas').set(auth);

    expect(response.status).toBe(400);
    expect(pesquisasStore.findMany).not.toHaveBeenCalled();
  });

  it('responds 401 without an Authorization header', async () => {
    const response = await request(app()).get('/candidatos/42/pesquisas');

    expect(response.status).toBe(401);
  });
});
