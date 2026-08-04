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
    confidenceScore: 0.4,
    reviewStatus: 'needs_review',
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

describe('GET /quesitos/needs-review', () => {
  it('lists quesitos below the confidence threshold', async () => {
    const quesitosStore = fakeQuesitosStore({
      findNeedsReview: jest.fn().mockResolvedValue([quesito(), quesito({ id: 2, candidatoNomeExtraido: 'Ciclano' })]),
    });

    const response = await request(app({ quesitosStore })).get('/quesitos/needs-review').set(auth);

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
        confidenceScore: 0.4,
        reviewStatus: 'needs_review',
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
        confidenceScore: 0.4,
        reviewStatus: 'needs_review',
        adversarioNomeExtraido: null,
      },
    ]);
  });

  it('responds 401 without an Authorization header', async () => {
    const response = await request(app()).get('/quesitos/needs-review');

    expect(response.status).toBe(401);
  });
});

describe('PATCH /quesitos/:id/correction', () => {
  it('applies a correction and returns 204', async () => {
    const quesitosStore = fakeQuesitosStore();

    const response = await request(app({ quesitosStore }))
      .patch('/quesitos/1/correction')
      .set(auth)
      .send({ percentual: 45.1, partido: 'PSDB' });

    expect(response.status).toBe(204);
    expect(quesitosStore.applyCorrection).toHaveBeenCalledWith(1, { percentual: 45.1, partido: 'PSDB' });
  });

  it('accepts a candidatoId correction, including clearing it back to null', async () => {
    const quesitosStore = fakeQuesitosStore();

    const response = await request(app({ quesitosStore })).patch('/quesitos/1/correction').set(auth).send({ candidatoId: null });

    expect(response.status).toBe(204);
    expect(quesitosStore.applyCorrection).toHaveBeenCalledWith(1, { candidatoId: null });
  });

  it('responds 400 when the body has none of the correctable fields', async () => {
    const quesitosStore = fakeQuesitosStore();

    const response = await request(app({ quesitosStore })).patch('/quesitos/1/correction').set(auth).send({});

    expect(response.status).toBe(400);
    expect(quesitosStore.applyCorrection).not.toHaveBeenCalled();
  });

  it('responds 400 when percentual is not a number', async () => {
    const quesitosStore = fakeQuesitosStore();

    const response = await request(app({ quesitosStore }))
      .patch('/quesitos/1/correction')
      .set(auth)
      .send({ percentual: 'not-a-number' });

    expect(response.status).toBe(400);
    expect(quesitosStore.applyCorrection).not.toHaveBeenCalled();
  });

  it('responds 400 when the quesito id in the URL is not a number', async () => {
    const quesitosStore = fakeQuesitosStore();

    const response = await request(app({ quesitosStore }))
      .patch('/quesitos/not-a-number/correction')
      .set(auth)
      .send({ percentual: 45.1 });

    expect(response.status).toBe(400);
    expect(quesitosStore.applyCorrection).not.toHaveBeenCalled();
  });

  it('responds 404 when no quesito matches the id', async () => {
    const quesitosStore = fakeQuesitosStore({ applyCorrection: jest.fn().mockResolvedValue(false) });

    const response = await request(app({ quesitosStore })).patch('/quesitos/999/correction').set(auth).send({ percentual: 45.1 });

    expect(response.status).toBe(404);
  });

  it('responds 401 without an Authorization header', async () => {
    const response = await request(app()).patch('/quesitos/1/correction').send({ percentual: 45.1 });

    expect(response.status).toBe(401);
  });
});
