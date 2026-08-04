import request from 'supertest';
import { createApp } from '../../src/app';
import { fakeDb, fakePesquisasStore, fakeQuesitosStore, TEST_API_KEY } from '../support/fakeStores';
import type { Quesito } from '../../src/pesquisas/quesito.entity';

function quesito(overrides: Partial<Quesito> = {}): Quesito {
  return {
    id: 1,
    pesquisaId: 7,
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

function app(overrides: { quesitosStore?: ReturnType<typeof fakeQuesitosStore> } = {}) {
  return createApp({
    db: fakeDb(jest.fn()),
    pesquisasStore: fakePesquisasStore(),
    quesitosStore: overrides.quesitosStore ?? fakeQuesitosStore(),
    apiKey: TEST_API_KEY,
  });
}

const auth = { Authorization: `Bearer ${TEST_API_KEY}` };

describe('GET /quesitos/unresolved-candidato', () => {
  it('lists quesitos with an unresolved candidato match', async () => {
    const quesitosStore = fakeQuesitosStore({
      findUnresolvedCandidato: jest.fn().mockResolvedValue([quesito(), quesito({ id: 2, candidatoNomeExtraido: 'Ciclano' })]),
    });

    const response = await request(app({ quesitosStore }))
      .get('/quesitos/unresolved-candidato')
      .set(auth);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: 1,
        pesquisaId: 7,
        tipo: 'estimulada',
        candidatoNomeExtraido: 'Fulano',
        partido: 'PT',
        percentual: 42.5,
        candidatoId: null,
        confidenceScore: 0.95,
        reviewStatus: 'auto_published',
        adversarioNomeExtraido: null,
      },
      {
        id: 2,
        pesquisaId: 7,
        tipo: 'estimulada',
        candidatoNomeExtraido: 'Ciclano',
        partido: 'PT',
        percentual: 42.5,
        candidatoId: null,
        confidenceScore: 0.95,
        reviewStatus: 'auto_published',
        adversarioNomeExtraido: null,
      },
    ]);
  });

  it('responds 401 without an Authorization header', async () => {
    const response = await request(app()).get('/quesitos/unresolved-candidato');

    expect(response.status).toBe(401);
  });
});

describe('PATCH /quesitos/:id/candidato', () => {
  it('applies a candidato correction and returns 204', async () => {
    const quesitosStore = fakeQuesitosStore();

    const response = await request(app({ quesitosStore }))
      .patch('/quesitos/1/candidato')
      .set(auth)
      .send({ candidatoId: 42 });

    expect(response.status).toBe(204);
    expect(quesitosStore.setCandidatoId).toHaveBeenCalledWith(1, 42);
  });

  it('responds 400 when candidatoId is missing or not a number', async () => {
    const quesitosStore = fakeQuesitosStore();

    const response = await request(app({ quesitosStore }))
      .patch('/quesitos/1/candidato')
      .set(auth)
      .send({ candidatoId: 'not-a-number' });

    expect(response.status).toBe(400);
    expect(quesitosStore.setCandidatoId).not.toHaveBeenCalled();
  });

  it('responds 400 when the quesito id in the URL is not a number', async () => {
    const quesitosStore = fakeQuesitosStore();

    const response = await request(app({ quesitosStore }))
      .patch('/quesitos/not-a-number/candidato')
      .set(auth)
      .send({ candidatoId: 42 });

    expect(response.status).toBe(400);
    expect(quesitosStore.setCandidatoId).not.toHaveBeenCalled();
  });

  it('responds 404 when no quesito matches the id', async () => {
    const quesitosStore = fakeQuesitosStore({ setCandidatoId: jest.fn().mockResolvedValue(false) });

    const response = await request(app({ quesitosStore }))
      .patch('/quesitos/999/candidato')
      .set(auth)
      .send({ candidatoId: 42 });

    expect(response.status).toBe(404);
  });

  it('responds 403 with an invalid Authorization header', async () => {
    const response = await request(app()).patch('/quesitos/1/candidato').set('Authorization', 'Bearer wrong').send({ candidatoId: 42 });

    expect(response.status).toBe(403);
  });
});
